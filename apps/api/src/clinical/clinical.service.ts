import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import type { AuthUser } from '../auth/auth.types.ts';
import { AccessService } from '../common/access.service.ts';
import { AuditService } from '../common/audit.service.ts';
import { NotificationsService } from '../common/notifications.service.ts';
import { PrismaService } from '../common/prisma.service.ts';
import type { Prisma } from '../generated/prisma/client.ts';
import { EventsService } from '../events/events.service.ts';
import { SyncWorker } from '../integration/sync.worker.ts';

export interface VisitInput {
  appointmentId: string;
  complaints: string;
  anamnesis: string;
  objective: string;
  diagnosisCode: string;
  diagnosisName: string;
  recommendations: string;
  protocolId?: string;
  prescriptions: { drug: string; dosage: string; schedule: string; durationDays: number; note?: string }[];
  labOrders: string[];
  version?: number;
}

const hash = (o: unknown) => createHash('sha256').update(JSON.stringify(o)).digest('hex');

@Injectable()
export class ClinicalService {
  constructor(
    private prisma: PrismaService,
    private access: AccessService,
    private audit: AuditService,
    private events: EventsService,
    private notify: NotificationsService,
    private sync: SyncWorker,
  ) {}

  /** Электронная медицинская карта — всё в одном ответе, чтобы врач не ходил по десяткам экранов */
  async ehr(u: AuthUser, patientId: string, clinicId?: string) {
    await this.access.assert(u, patientId, 'full', 'ehr.view');
    const ids = await this.access.visibleBranchIds(u, patientId, clinicId);
    if (ids && !ids.length) throw new ForbiddenException('В этой клинике вы не принимаете этого пациента');
    const inClinic = ids ? { branchId: { in: ids } } : {};
    const [patient, visits, labs, prescriptions, documents, appointments] = await Promise.all([
      this.prisma.patient.findUnique({ where: { id: patientId } }),
      this.prisma.visit.findMany({ where: { patientId, ...inClinic, status: { not: 'DRAFT' } }, orderBy: { date: 'desc' } }),
      this.prisma.labResult.findMany({ where: { patientId, ...inClinic }, orderBy: { date: 'desc' } }),
      this.prisma.prescription.findMany({ where: { patientId, ...(ids ? { visit: inClinic } : {}) }, orderBy: { startDate: 'desc' }, include: { visit: { select: { branchId: true } } } }),
      // Тело документа не передаём — загружается по запросу
      this.prisma.document.findMany({
        // Без филиала — документы, которые загрузил сам пациент
        where: { patientId, ...(ids ? { OR: [inClinic, { branchId: null }] } : {}) },
        orderBy: { date: 'desc' },
        select: { id: true, type: true, title: true, date: true, issuedBy: true, sizeKb: true, signed: true, shareWithRelatives: true, branchId: true },
      }),
      this.prisma.appointment.findMany({
        where: { patientId, ...inClinic },
        orderBy: { start: 'desc' },
        include: { doctor: { include: { specialty: true } }, branch: { include: { clinic: { select: { id: true, name: true } } } } },
        take: 50,
      }),
    ]);
    if (!patient) throw new NotFoundException();
    const doctorIds = [...new Set(visits.map((v) => v.doctorId))];
    const doctors = await this.prisma.doctor.findMany({ where: { id: { in: doctorIds } }, include: { specialty: true } });
    const used = [...visits, ...labs, ...documents, ...appointments].flatMap((x) => x.branchId ?? []);
    const branches = await this.prisma.branch.findMany({ where: { id: { in: used } }, select: { id: true, name: true, clinic: { select: { id: true, name: true } } } });
    return { patient, visits, labs, prescriptions, documents, appointments, doctors, branches };
  }

  async history(u: AuthUser, patientId: string) {
    await this.access.assert(u, patientId, 'full', 'ehr.history');
    const ids = await this.access.visibleBranchIds(u, patientId);
    const where: Prisma.ClinicalRevisionWhereInput = { patientId };
    if (ids) {
      const [visits, rx, docs] = await Promise.all([
        this.prisma.visit.findMany({ where: { patientId, branchId: { in: ids } }, select: { id: true } }),
        this.prisma.prescription.findMany({ where: { patientId, visit: { branchId: { in: ids } } }, select: { id: true } }),
        this.prisma.document.findMany({ where: { patientId, OR: [{ branchId: { in: ids } }, { branchId: null }] }, select: { id: true } }),
      ]);
      where.entityId = { in: [...visits, ...rx, ...docs].map((x) => x.id) };
    }
    const revs = await this.prisma.clinicalRevision.findMany({ where, orderBy: { createdAt: 'desc' }, take: 100 });
    const authors = await this.prisma.user.findMany({ where: { id: { in: revs.map((r) => r.authorId) } }, select: { id: true, fullName: true, role: true } });
    return revs.map((r) => ({ ...r, author: authors.find((a) => a.id === r.authorId) }));
  }

  async lab(u: AuthUser, id: string) {
    const l = await this.prisma.labResult.findUnique({ where: { id } });
    if (!l) throw new NotFoundException();
    await this.access.assert(u, l.patientId, 'full', 'lab.view');
    await this.access.assertBranch(u, l.patientId, l.branchId, 'lab.view');
    const ids = await this.access.visibleBranchIds(u, l.patientId);
    // Предыдущий результат того же анализа — для динамики
    const previous = await this.prisma.labResult.findFirst({
      where: { patientId: l.patientId, title: l.title, status: 'READY', date: { lt: l.date }, ...(ids ? { branchId: { in: ids } } : {}) },
      orderBy: { date: 'desc' },
    });
    return { ...l, previous };
  }

  async document(u: AuthUser, id: string) {
    const d = await this.prisma.document.findUnique({ where: { id } });
    if (!d) throw new NotFoundException();
    const full = await this.access.can(u, d.patientId, 'full');
    const shared = d.shareWithRelatives && (await this.access.can(u, d.patientId, 'shared_documents'));
    await this.audit.log(u, 'document.view', { entity: 'Document', entityId: id, patientId: d.patientId, result: full || shared ? 'ok' : 'denied' });
    if (!full && !shared) throw new ForbiddenException('Нет доступа к документу');
    await this.access.assertBranch(u, d.patientId, d.branchId, 'document.view');
    return d;
  }

  async sharedDocuments(u: AuthUser, patientId: string) {
    await this.access.assert(u, patientId, 'shared_documents', 'documents.shared');
    return this.prisma.document.findMany({
      where: { patientId, shareWithRelatives: true },
      select: { id: true, type: true, title: true, date: true, issuedBy: true, sizeKb: true },
      orderBy: { date: 'desc' },
    });
  }

  async setDocumentShare(u: AuthUser, id: string, share: boolean) {
    const d = await this.prisma.document.findUnique({ where: { id } });
    if (!d || u.patientId !== d.patientId) throw new ForbiddenException('Только сам пациент управляет доступом');
    await this.audit.log(u, 'document.share', { entity: 'Document', entityId: id, patientId: d.patientId, meta: { share } });
    return this.prisma.document.update({ where: { id }, data: { shareWithRelatives: share } });
  }

  /** Пациент загружает внешний документ — помечается как «загружено пациентом» */
  async uploadExternal(u: AuthUser, input: { title: string; body: string; sizeKb?: number }) {
    if (!u.patientId) throw new ForbiddenException();
    const doc = await this.prisma.document.create({
      data: { patientId: u.patientId, type: 'external', title: input.title, body: input.body, date: new Date(), issuedBy: 'Загружено пациентом', sizeKb: input.sizeKb ?? 50 },
    });
    await this.revision(u, 'Document', doc.id, u.patientId, 1, 'upload', { title: doc.title });
    return doc;
  }

  private revision(u: AuthUser, entity: string, entityId: string, patientId: string, version: number, action: string, snapshot: object, reason?: string) {
    return this.prisma.clinicalRevision.create({ data: { entity, entityId, patientId, version, authorId: u.id, action, snapshot: snapshot as any, reason } });
  }

  private async appointmentForDoctor(u: AuthUser, appointmentId: string) {
    const a = await this.prisma.appointment.findUnique({ where: { id: appointmentId } });
    if (!a) throw new NotFoundException('Запись не найдена');
    if (a.doctorId !== u.doctorId) throw new ForbiddenException('Это приём другого врача');
    return a;
  }

  /** Черновик приёма: автосохранение на сервере, не виден пациенту */
  async saveDraft(u: AuthUser, input: VisitInput) {
    const a = await this.appointmentForDoctor(u, input.appointmentId);
    const existing = await this.prisma.visit.findUnique({ where: { appointmentId: a.id } });
    if (existing && existing.status !== 'DRAFT') throw new ConflictException('Приём уже подписан. Используйте исправление.');
    if (existing && input.version !== undefined && existing.version !== input.version) {
      throw new ConflictException({ message: 'Черновик изменён в другом окне', current: existing });
    }
    const data = {
      complaints: input.complaints, anamnesis: input.anamnesis, objective: input.objective,
      diagnosisCode: input.diagnosisCode, diagnosisName: input.diagnosisName, recommendations: input.recommendations, protocolId: input.protocolId,
    };
    const v = existing
      ? await this.prisma.visit.update({ where: { id: existing.id }, data: { ...data, version: { increment: 1 } } })
      : await this.prisma.visit.create({ data: { ...data, appointmentId: a.id, patientId: a.patientId, doctorId: a.doctorId, branchId: a.branchId, date: a.start } });
    return v;
  }

  /**
   * Подписание приёма: атомарно создаёт запись о приёме, назначения,
   * направления на анализы и заключение. Пациент видит данные только после
   * успешного коммита транзакции.
   */
  async sign(u: AuthUser, input: VisitInput) {
    const a = await this.appointmentForDoctor(u, input.appointmentId);
    if (!input.diagnosisCode || !input.diagnosisName) throw new BadRequestException('Укажите диагноз');
    const doctor = await this.prisma.doctor.findUniqueOrThrow({ where: { id: a.doctorId } });
    const result = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.visit.findUnique({ where: { appointmentId: a.id } });
      if (existing && existing.status !== 'DRAFT') throw new ConflictException('Приём уже подписан');
      const content = {
        complaints: input.complaints, anamnesis: input.anamnesis, objective: input.objective,
        diagnosisCode: input.diagnosisCode, diagnosisName: input.diagnosisName, recommendations: input.recommendations, protocolId: input.protocolId,
      };
      const signed = { status: 'SIGNED' as const, signedAt: new Date(), signedById: u.id, contentHash: hash(content) };
      const visit = existing
        ? await tx.visit.update({ where: { id: existing.id }, data: { ...content, ...signed, version: { increment: 1 } } })
        : await tx.visit.create({ data: { ...content, ...signed, appointmentId: a.id, patientId: a.patientId, doctorId: a.doctorId, branchId: a.branchId, date: a.start } });
      const today = new Date();
      for (const p of input.prescriptions) {
        const rx = await tx.prescription.create({ data: { ...p, patientId: a.patientId, doctorId: a.doctorId, visitId: visit.id, startDate: today } });
        await tx.clinicalRevision.create({ data: { entity: 'Prescription', entityId: rx.id, patientId: a.patientId, version: 1, authorId: u.id, action: 'create', snapshot: rx as any } });
      }
      for (const title of input.labOrders) {
        await tx.labResult.create({
          data: { patientId: a.patientId, title, category: /ЭКГ|ФГДС|МРТ|УЗИ|Рентген/i.test(title) ? 'functional' : 'lab', orderedById: a.doctorId, branchId: a.branchId, date: today, status: 'ORDERED' },
        });
      }
      const body = `Диагноз: ${input.diagnosisCode} ${input.diagnosisName}\n\nЖалобы: ${input.complaints}\n\nОбъективно: ${input.objective}\n\nРекомендации: ${input.recommendations}` +
        (input.prescriptions.length ? `\n\nНазначения:\n${input.prescriptions.map((p) => `• ${p.drug} ${p.dosage} — ${p.schedule}, ${p.durationDays} дн.`).join('\n')}` : '');
      await tx.document.create({
        data: { patientId: a.patientId, type: 'conclusion', title: 'Консультативное заключение', date: today, issuedBy: doctor.fullName, branchId: a.branchId, body, signed: true, signedAt: today, contentHash: hash(body) },
      });
      await tx.clinicalRevision.create({ data: { entity: 'Visit', entityId: visit.id, patientId: a.patientId, version: visit.version, authorId: u.id, action: 'sign', snapshot: content as any } });
      await tx.appointment.update({ where: { id: a.id }, data: { status: 'COMPLETED', version: { increment: 1 } } });
      return visit;
    });
    await this.audit.log(u, 'visit.sign', { entity: 'Visit', entityId: result.id, patientId: a.patientId });
    await this.sync.enqueue('visit.push', result.id, { id: result.id, appointmentId: a.id, hash: result.contentHash });
    this.events.emit('visit.signed', { visitId: result.id, patientId: a.patientId, appointmentId: a.id }, { patientIds: [a.patientId], doctorIds: [a.doctorId] });
    this.events.emit('appointment.updated', { appointmentId: a.id, doctorId: a.doctorId, patientId: a.patientId }, { patientIds: [a.patientId], doctorIds: [a.doctorId], roles: ['REGISTRAR'] });
    if (input.prescriptions.length) this.events.emit('prescription.created', { patientId: a.patientId }, { patientIds: [a.patientId] });
    const pu = await this.prisma.user.findFirst({ where: { patientId: a.patientId } });
    if (pu) await this.notify.send(pu.id, 'Новые данные в медкарте', 'Врач добавил информацию по приёму. Откройте приложение.', '/records');
    return result;
  }

  /** Исправление подписанной записи: оригинал сохраняется в истории, указывается причина */
  async amend(u: AuthUser, visitId: string, input: Partial<VisitInput> & { reason: string; version: number }) {
    const v = await this.prisma.visit.findUnique({ where: { id: visitId } });
    if (!v) throw new NotFoundException();
    if (v.doctorId !== u.doctorId) throw new ForbiddenException('Исправлять может только автор записи');
    if (v.version !== input.version) throw new ConflictException({ message: 'Запись изменена, обновите данные', current: v });
    const patch = {
      complaints: input.complaints ?? v.complaints, anamnesis: input.anamnesis ?? v.anamnesis, objective: input.objective ?? v.objective,
      diagnosisCode: input.diagnosisCode ?? v.diagnosisCode, diagnosisName: input.diagnosisName ?? v.diagnosisName,
      recommendations: input.recommendations ?? v.recommendations,
    };
    const updated = await this.prisma.$transaction(async (tx) => {
      const r = await tx.visit.updateMany({ where: { id: v.id, version: v.version }, data: { ...patch, status: 'AMENDED', version: { increment: 1 }, contentHash: hash(patch) } });
      if (!r.count) throw new ConflictException('Конфликт версий');
      await tx.clinicalRevision.create({ data: { entity: 'Visit', entityId: v.id, patientId: v.patientId, version: v.version + 1, authorId: u.id, action: 'amend', snapshot: { before: v, after: patch } as any, reason: input.reason } });
      return tx.visit.findUniqueOrThrow({ where: { id: v.id } });
    });
    await this.audit.log(u, 'visit.amend', { entity: 'Visit', entityId: v.id, patientId: v.patientId });
    this.events.emit('visit.signed', { visitId: v.id, patientId: v.patientId }, { patientIds: [v.patientId] });
    return updated;
  }

  async getVisit(u: AuthUser, id: string) {
    const v = await this.prisma.visit.findUnique({ where: { id }, include: { prescriptions: true } });
    if (!v) throw new NotFoundException();
    if (v.status === 'DRAFT' && v.doctorId !== u.doctorId) throw new NotFoundException();
    await this.access.assert(u, v.patientId, 'full', 'visit.view');
    await this.access.assertBranch(u, v.patientId, v.branchId, 'visit.view');
    const doctor = await this.prisma.doctor.findUnique({ where: { id: v.doctorId }, include: { specialty: true } });
    const branch = await this.prisma.branch.findUnique({ where: { id: v.branchId }, include: { clinic: true } });
    return { ...v, doctor, branch };
  }

  async draftForAppointment(u: AuthUser, appointmentId: string) {
    await this.appointmentForDoctor(u, appointmentId);
    return this.prisma.visit.findUnique({ where: { appointmentId } });
  }

  async doctorPatients(u: AuthUser, q?: string, clinicId?: string) {
    return this.prisma.patient.findMany({
      where: {
        appointments: { some: { doctorId: u.doctorId!, status: { not: 'CANCELLED' }, branch: { clinicId } } },
        ...(q ? { OR: [{ fullName: { contains: q, mode: 'insensitive' } }, { iin: { startsWith: q } }] } : {}),
      },
      select: { id: true, fullName: true, birthDate: true, gender: true, iin: true, chronic: true, allergies: true },
      orderBy: { fullName: 'asc' },
      take: 50,
    });
  }
}
