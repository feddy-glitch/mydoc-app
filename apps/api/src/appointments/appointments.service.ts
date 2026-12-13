import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { AuthUser } from '../auth/auth.types.ts';
import { FollowsService } from '../catalog/follows.service.ts';
import { SlotsService } from '../catalog/slots.service.ts';
import { AccessService } from '../common/access.service.ts';
import { AuditService } from '../common/audit.service.ts';
import { NotificationsService } from '../common/notifications.service.ts';
import { PrismaService } from '../common/prisma.service.ts';
import { localDate } from '../common/time.ts';
import { EventsService } from '../events/events.service.ts';
import { SyncWorker } from '../integration/sync.worker.ts';

const include = {
  doctor: { include: { specialty: true } },
  branch: { include: { clinic: { select: { id: true, name: true, phone: true } } } },
  patient: { select: { id: true, fullName: true, birthDate: true, gender: true } },
} as const;

@Injectable()
export class AppointmentsService {
  constructor(
    private prisma: PrismaService,
    private slots: SlotsService,
    private access: AccessService,
    private audit: AuditService,
    private events: EventsService,
    private notify: NotificationsService,
    private sync: SyncWorker,
    private follows: FollowsService,
  ) {}

  private async notifyPatient(patientId: string, title: string, body: string, link?: string) {
    const users = await this.prisma.user.findMany({
      where: {
        OR: [
          { patientId },
          { delegationsReceived: { some: { patientId, status: 'active', permissions: { has: 'reminders' } } } },
        ],
      },
    });
    for (const u of users) await this.notify.send(u.id, title, body, link);
  }

  private broadcast(type: string, a: { id: string; doctorId: string; patientId: string; start: Date }) {
    this.events.emit(type, { appointmentId: a.id, doctorId: a.doctorId, patientId: a.patientId }, { doctorIds: [a.doctorId], patientIds: [a.patientId], roles: ['REGISTRAR', 'ADMIN'] });
    this.events.emit('slots.changed', { doctorId: a.doctorId, date: localDate(a.start) }, { all: true });
  }

  async book(u: AuthUser, input: { patientId?: string; doctorId: string; branchId: string; start: string; reason?: string }, source: 'mobile' | 'web' | 'registry') {
    const patientId = input.patientId ?? u.patientId;
    if (!patientId) throw new BadRequestException('Не указан пациент');
    await this.access.assert(u, patientId, 'book', 'appointment.book');
    const date = localDate(new Date(input.start));
    const free = await this.slots.freeSlots(input.doctorId, input.branchId, date);
    const slot = free.find((s) => s.start === new Date(input.start).toISOString());
    if (!slot) throw new ConflictException('Это время уже занято или недоступно. Выберите другое.');

    const appt = await this.prisma.$transaction(async (tx) => {
      // Повторная проверка внутри транзакции — защита от двойной записи
      const clash = await tx.appointment.findFirst({
        where: { doctorId: input.doctorId, status: { not: 'CANCELLED' }, start: { lt: new Date(slot.end) }, end: { gt: new Date(slot.start) } },
      });
      if (clash) throw new ConflictException('Это время только что заняли. Выберите другое.');
      return tx.appointment.create({
        data: {
          patientId, doctorId: input.doctorId, branchId: input.branchId,
          start: new Date(slot.start), end: new Date(slot.end), reason: input.reason, status: 'CONFIRMED', createdById: u.id, source,
        },
        include,
      });
    });
    await this.sync.enqueue('appointment.push', appt.id, { id: appt.id, doctorId: appt.doctorId, branchId: appt.branchId, start: appt.start });
    this.broadcast('appointment.created', appt);
    await this.notifyPatient(patientId, 'Запись подтверждена', `Приём ${fmt(appt.start)}. Подробности в приложении.`, `/appointment/${appt.id}`);
    return appt;
  }

  async get(u: AuthUser, id: string) {
    const a = await this.prisma.appointment.findUnique({ where: { id }, include });
    if (!a) throw new NotFoundException();
    if (!(u.doctorId === a.doctorId)) await this.access.assert(u, a.patientId, 'appointments', 'appointment.view');
    const queue = a.status === 'CHECKED_IN' ? await this.queuePosition(a) : null;
    return { ...a, queue };
  }

  private async queuePosition(a: { doctorId: string; start: Date; queueNumber: number | null }) {
    const ahead = await this.prisma.appointment.count({
      where: { doctorId: a.doctorId, status: { in: ['CHECKED_IN', 'IN_PROGRESS'] }, start: { lt: a.start, gte: new Date(a.start.getTime() - 12 * 3600e3) } },
    });
    return { number: a.queueNumber, ahead };
  }

  async listForPatient(u: AuthUser, patientId: string) {
    await this.access.assert(u, patientId, 'appointments', 'appointments.list');
    return this.prisma.appointment.findMany({ where: { patientId }, include, orderBy: { start: 'asc' } });
  }

  private async loadForChange(u: AuthUser, id: string, version?: number) {
    const a = await this.prisma.appointment.findUnique({ where: { id } });
    if (!a) throw new NotFoundException();
    const isDoctor = u.doctorId === a.doctorId;
    const isStaff = u.role === 'REGISTRAR' || u.role === 'ADMIN';
    if (!isDoctor && !isStaff) await this.access.assert(u, a.patientId, 'book', 'appointment.change');
    if (version !== undefined && version !== a.version) {
      throw new ConflictException({ message: 'Запись была изменена в другом месте. Обновите данные.', current: a });
    }
    return a;
  }

  private async setStatus(u: AuthUser, id: string, status: any, version?: number, extra: object = {}) {
    const a = await this.loadForChange(u, id, version);
    const r = await this.prisma.appointment.updateMany({ where: { id, version: a.version }, data: { status, version: { increment: 1 }, ...extra } });
    if (!r.count) throw new ConflictException('Конфликт версий, обновите данные');
    await this.audit.log(u, `appointment.${String(status).toLowerCase()}`, { entity: 'Appointment', entityId: id, patientId: a.patientId });
    const updated = await this.prisma.appointment.findUniqueOrThrow({ where: { id }, include });
    this.broadcast('appointment.updated', updated);
    if (status === 'CANCELLED' && a.status !== 'CANCELLED') await this.follows.slotFreed(a, u.id);
    return updated;
  }

  async cancel(u: AuthUser, id: string, version?: number) {
    const a = await this.setStatus(u, id, 'CANCELLED', version);
    await this.sync.enqueue('appointment.change', id, { id, status: 'CANCELLED' });
    if (u.patientId !== a.patientId) await this.notifyPatient(a.patientId, 'Изменение в записи', 'Запись на приём отменена клиникой. Откройте приложение.', `/appointment/${id}`);
    return a;
  }

  async reschedule(u: AuthUser, id: string, start: string, version?: number) {
    const a = await this.loadForChange(u, id, version);
    if (!['CONFIRMED', 'PENDING_CONFIRMATION'].includes(a.status)) throw new BadRequestException('Эту запись нельзя перенести');
    const free = await this.slots.freeSlots(a.doctorId, a.branchId, localDate(new Date(start)));
    const slot = free.find((s) => s.start === new Date(start).toISOString());
    if (!slot) throw new ConflictException('Это время недоступно');
    const r = await this.prisma.appointment.updateMany({
      where: { id, version: a.version },
      data: { start: new Date(slot.start), end: new Date(slot.end), version: { increment: 1 }, syncStatus: 'PENDING' },
    });
    if (!r.count) throw new ConflictException('Конфликт версий, обновите данные');
    await this.audit.log(u, 'appointment.reschedule', { entity: 'Appointment', entityId: id, patientId: a.patientId });
    await this.sync.enqueue('appointment.change', id, { id, start: slot.start });
    const updated = await this.prisma.appointment.findUniqueOrThrow({ where: { id }, include });
    this.events.emit('slots.changed', { doctorId: a.doctorId, date: localDate(a.start) }, { all: true });
    this.broadcast('appointment.updated', updated);
    await this.follows.slotFreed(a, u.id);
    if (u.patientId !== a.patientId) await this.notifyPatient(a.patientId, 'Изменение в записи', `Приём перенесён на ${fmt(updated.start)}.`, `/appointment/${id}`);
    return updated;
  }

  confirm = (u: AuthUser, id: string, v?: number) => this.setStatus(u, id, 'CONFIRMED', v);
  noShow = (u: AuthUser, id: string, v?: number) => this.setStatus(u, id, 'NO_SHOW', v);

  async start(u: AuthUser, id: string, v?: number) {
    const a = await this.prisma.appointment.findUnique({ where: { id } });
    if (!a || a.doctorId !== u.doctorId) throw new ForbiddenException();
    if (a.status === 'IN_PROGRESS') return this.get(u, id);
    return this.setStatus(u, id, 'IN_PROGRESS', v);
  }

  /** Регистрация в клинике по QR-коду записи → электронная очередь */
  async checkIn(u: AuthUser, code: string) {
    const a = await this.prisma.appointment.findUnique({ where: { checkInCode: code } });
    if (!a) throw new NotFoundException('QR-код не найден');
    if (a.status !== 'CONFIRMED') throw new BadRequestException('Запись не ожидает регистрации');
    const startOfDay = new Date(a.start.getTime() - 12 * 3600e3);
    const n = await this.prisma.appointment.count({ where: { doctorId: a.doctorId, queueNumber: { not: null }, start: { gte: startOfDay, lte: a.start } } });
    return this.setStatus(u, a.id, 'CHECKED_IN', undefined, { queueNumber: n + 1 });
  }

  /** Расписание врача: день / неделя / месяц */
  async doctorSchedule(u: AuthUser, from: string, to: string, branchId?: string, doctorId?: string, clinicId?: string) {
    const docId = u.role === 'DOCTOR' ? u.doctorId! : doctorId;
    if (!docId) throw new BadRequestException('doctorId обязателен');
    const where: any = { doctorId: docId, start: { gte: new Date(from), lt: new Date(to) } };
    if (branchId) where.branchId = branchId;
    if (clinicId) where.branch = { clinicId };
    if (u.role === 'REGISTRAR' || u.role === 'ADMIN') where.branch = { clinicId: u.clinicId ?? clinicId };
    const rows = await this.prisma.appointment.findMany({
      where,
      include: {
        ...include,
        patient: u.role === 'DOCTOR'
          ? { select: { id: true, fullName: true, birthDate: true, gender: true, allergies: true, chronic: true } }
          : { select: { id: true, fullName: true } }, // регистратура/админ видят только ФИО
      },
      orderBy: { start: 'asc' },
    });
    return rows;
  }
}

function fmt(d: Date) {
  return new Date(d.getTime() + 5 * 3600e3).toISOString().slice(0, 16).replace('T', ' ');
}
