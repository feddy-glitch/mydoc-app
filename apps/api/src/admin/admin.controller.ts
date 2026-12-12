import { BadRequestException, ConflictException, Controller, Delete, ForbiddenException, Get, Inject, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import type { AuthUser } from '../auth/auth.types.ts';
import { CurrentUser, Roles } from '../auth/decorators.ts';
import { AuditService } from '../common/audit.service.ts';
import { PrismaService } from '../common/prisma.service.ts';
import { ApiZodBody, ZBody } from '../common/zod.ts';
import { EventsService } from '../events/events.service.ts';
import { MockMyDocConnector } from '../integration/mock-mydoc.connector.ts';
import { MYDOC_CONNECTOR, type MyDocConnector } from '../integration/mydoc-connector.ts';
import { SyncWorker } from '../integration/sync.worker.ts';

const BranchSchema = z.object({
  clinicId: z.string(), name: z.string().min(2), address: z.string().min(3), phone: z.string(), workHours: z.string(),
  lat: z.number().optional(), lng: z.number().optional(), version: z.number().int().optional(),
});
const ClinicSchema = z.object({ name: z.string().min(2), city: z.string().min(2), description: z.string().default(''), phone: z.string().default(''), version: z.number().int().optional() });
const RoomSchema = z.object({ branchId: z.string(), number: z.string(), floor: z.number().int().default(1), purpose: z.string().default('') });
const DoctorSchema = z.object({
  fullName: z.string().min(5), specialtyId: z.string(), experienceYears: z.number().int().min(0), category: z.string(), price: z.number().int(),
  branchIds: z.array(z.string()).min(1), isActive: z.boolean().optional(),
});
const RuleSchema = z.object({
  doctorId: z.string(), branchId: z.string(), roomId: z.string().nullable().optional(), weekday: z.number().int().min(1).max(6),
  startMinute: z.number().int().min(0).max(1440), endMinute: z.number().int().min(0).max(1440), slotMinutes: z.number().int().min(10).max(120).default(30),
  isActive: z.boolean().optional(), version: z.number().int().optional(),
});
const UserPatchSchema = z.object({ isActive: z.boolean().optional(), mfaEnabled: z.boolean().optional() });
const StaffSchema = z.object({ fullName: z.string().min(3), phone: z.string().min(5), role: z.enum(['DOCTOR', 'REGISTRAR', 'ADMIN']), doctorId: z.string().optional(), clinicId: z.string().optional() });

/**
 * Административная панель. Администратор управляет организацией,
 * но НЕ имеет доступа к клиническим данным пациентов.
 * Администратор с clinicId ограничен своей клиникой.
 */
@ApiTags('admin')
@ApiBearerAuth()
@Roles('ADMIN')
@Controller('admin')
export class AdminController {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
    private events: EventsService,
    private worker: SyncWorker,
    @Inject(MYDOC_CONNECTOR) private connector: MyDocConnector,
  ) {}

  private scope(u: AuthUser) {
    return u.clinicId ? { clinicId: u.clinicId } : {};
  }
  private assertClinic(u: AuthUser, clinicId: string) {
    if (u.clinicId && u.clinicId !== clinicId) throw new ForbiddenException('Клиника вне ваших полномочий');
  }

  @Get('overview')
  async overview(@CurrentUser() u: AuthUser) {
    const clinicFilter = u.clinicId ? { branch: { clinicId: u.clinicId } } : {};
    const since = new Date(Date.now() - 24 * 3600e3);
    const [clinics, branches, doctors, apptsToday, failed, pending, audit24] = await Promise.all([
      this.prisma.clinic.count({ where: u.clinicId ? { id: u.clinicId } : {} }),
      this.prisma.branch.count({ where: this.scope(u) }),
      this.prisma.doctor.count({ where: { isActive: true, ...(u.clinicId ? { branches: { some: { branch: { clinicId: u.clinicId } } } } : {}) } }),
      this.prisma.appointment.count({ where: { ...clinicFilter, start: { gte: since } } }),
      this.prisma.integrationEvent.count({ where: { status: 'FAILED' } }),
      this.prisma.integrationEvent.count({ where: { status: { in: ['PENDING', 'SENT'] } } }),
      this.prisma.auditLog.count({ where: { createdAt: { gte: since } } }),
    ]);
    return { clinics, branches, doctors, apptsToday, sync: { failed, pending }, audit24 };
  }

  // ---------- Клиники и филиалы ----------
  @Get('clinics')
  clinics(@CurrentUser() u: AuthUser) {
    return this.prisma.clinic.findMany({ where: u.clinicId ? { id: u.clinicId } : {}, include: { branches: { include: { rooms: true } } }, orderBy: { name: 'asc' } });
  }

  @Patch('clinics/:id')
  @ApiZodBody(ClinicSchema.partial())
  async updateClinic(@CurrentUser() u: AuthUser, @Param('id') id: string, @ZBody(ClinicSchema.partial()) b: Partial<z.infer<typeof ClinicSchema>>) {
    this.assertClinic(u, id);
    const { version, ...data } = b;
    const r = await this.prisma.clinic.updateMany({ where: { id, ...(version ? { version } : {}) }, data: { ...data, version: { increment: 1 } } });
    if (!r.count) throw new ConflictException('Данные клиники изменены другим пользователем');
    await this.audit.log(u, 'admin.clinic.update', { entity: 'Clinic', entityId: id });
    this.events.emit('branch.updated', { clinicId: id }, { all: true });
    return this.prisma.clinic.findUnique({ where: { id } });
  }

  @Post('branches')
  @ApiZodBody(BranchSchema)
  async createBranch(@CurrentUser() u: AuthUser, @ZBody(BranchSchema) b: z.infer<typeof BranchSchema>) {
    this.assertClinic(u, b.clinicId);
    const { version, ...data } = b;
    const id = `b${Date.now().toString(36)}`;
    const br = await this.prisma.branch.create({ data: { id, ...data } });
    await this.audit.log(u, 'admin.branch.create', { entity: 'Branch', entityId: id });
    this.events.emit('branch.updated', { branchId: id, clinicId: b.clinicId }, { all: true });
    return br;
  }

  @Patch('branches/:id')
  @ApiOperation({ summary: 'Изменить филиал (контроль версии). Изменение уходит всем интерфейсам по SSE.' })
  @ApiZodBody(BranchSchema.partial())
  async updateBranch(@CurrentUser() u: AuthUser, @Param('id') id: string, @ZBody(BranchSchema.partial()) b: Partial<z.infer<typeof BranchSchema>>) {
    const cur = await this.prisma.branch.findUniqueOrThrow({ where: { id } });
    this.assertClinic(u, cur.clinicId);
    const { version, clinicId, ...data } = b;
    if (version !== undefined && version !== cur.version) throw new ConflictException({ message: 'Филиал изменён другим пользователем', current: cur });
    const r = await this.prisma.branch.updateMany({ where: { id, version: cur.version }, data: { ...data, version: { increment: 1 } } });
    if (!r.count) throw new ConflictException('Конфликт версий');
    await this.audit.log(u, 'admin.branch.update', { entity: 'Branch', entityId: id, meta: { fields: Object.keys(data) } });
    this.events.emit('branch.updated', { branchId: id, clinicId: cur.clinicId }, { all: true });
    return this.prisma.branch.findUnique({ where: { id } });
  }

  @Post('rooms')
  @ApiZodBody(RoomSchema)
  async createRoom(@CurrentUser() u: AuthUser, @ZBody(RoomSchema) b: z.infer<typeof RoomSchema>) {
    const br = await this.prisma.branch.findUniqueOrThrow({ where: { id: b.branchId } });
    this.assertClinic(u, br.clinicId);
    const room = await this.prisma.room.create({ data: b });
    await this.audit.log(u, 'admin.room.create', { entity: 'Room', entityId: room.id });
    return room;
  }

  @Delete('rooms/:id')
  async deleteRoom(@CurrentUser() u: AuthUser, @Param('id') id: string) {
    const used = await this.prisma.scheduleRule.count({ where: { roomId: id, isActive: true } });
    if (used) throw new BadRequestException('Кабинет используется в расписании');
    await this.prisma.room.delete({ where: { id } });
    await this.audit.log(u, 'admin.room.delete', { entity: 'Room', entityId: id });
    return { ok: true };
  }

  // ---------- Специалисты ----------
  @Get('specialties')
  specialties() {
    return this.prisma.specialty.findMany({ orderBy: { name: 'asc' } });
  }

  @Get('doctors')
  doctors(@CurrentUser() u: AuthUser) {
    return this.prisma.doctor.findMany({
      where: u.clinicId ? { branches: { some: { branch: { clinicId: u.clinicId } } } } : {},
      include: { specialty: true, branches: { include: { branch: true } }, user: { select: { id: true, phone: true, isActive: true, mfaEnabled: true } } },
      orderBy: { fullName: 'asc' },
    });
  }

  @Post('doctors')
  @ApiZodBody(DoctorSchema)
  async createDoctor(@CurrentUser() u: AuthUser, @ZBody(DoctorSchema) b: z.infer<typeof DoctorSchema>) {
    const { branchIds, ...data } = b;
    const id = `d${Date.now().toString(36)}`;
    const d = await this.prisma.doctor.create({ data: { id, ...data, branches: { create: branchIds.map((branchId) => ({ branchId })) } } });
    await this.audit.log(u, 'admin.doctor.create', { entity: 'Doctor', entityId: id });
    this.events.emit('slots.changed', { doctorId: id }, { all: true });
    return d;
  }

  @Patch('doctors/:id')
  @ApiZodBody(DoctorSchema.partial())
  async updateDoctor(@CurrentUser() u: AuthUser, @Param('id') id: string, @ZBody(DoctorSchema.partial()) b: Partial<z.infer<typeof DoctorSchema>>) {
    const { branchIds, ...data } = b;
    await this.prisma.$transaction(async (tx) => {
      await tx.doctor.update({ where: { id }, data });
      if (branchIds) {
        await tx.doctorBranch.deleteMany({ where: { doctorId: id } });
        await tx.doctorBranch.createMany({ data: branchIds.map((branchId) => ({ doctorId: id, branchId })) });
      }
    });
    await this.audit.log(u, 'admin.doctor.update', { entity: 'Doctor', entityId: id });
    this.events.emit('slots.changed', { doctorId: id }, { all: true });
    return this.prisma.doctor.findUnique({ where: { id }, include: { branches: true } });
  }

  // ---------- Расписания ----------
  @Get('schedule-rules')
  rules(@Query('doctorId') doctorId?: string, @Query('branchId') branchId?: string) {
    return this.prisma.scheduleRule.findMany({
      where: { ...(doctorId ? { doctorId } : {}), ...(branchId ? { branchId } : {}) },
      include: { room: true, branch: { select: { name: true } }, doctor: { select: { fullName: true } } },
      orderBy: [{ doctorId: 'asc' }, { weekday: 'asc' }, { startMinute: 'asc' }],
    });
  }

  @Post('schedule-rules')
  @ApiZodBody(RuleSchema)
  async createRule(@CurrentUser() u: AuthUser, @ZBody(RuleSchema) b: z.infer<typeof RuleSchema>) {
    if (b.endMinute <= b.startMinute) throw new BadRequestException('Окончание раньше начала');
    const { version, ...data } = b;
    const r = await this.prisma.scheduleRule.create({ data });
    await this.audit.log(u, 'admin.schedule.create', { entity: 'ScheduleRule', entityId: r.id });
    this.events.emit('slots.changed', { doctorId: b.doctorId }, { all: true });
    return r;
  }

  @Patch('schedule-rules/:id')
  @ApiZodBody(RuleSchema.partial())
  async updateRule(@CurrentUser() u: AuthUser, @Param('id') id: string, @ZBody(RuleSchema.partial()) b: Partial<z.infer<typeof RuleSchema>>) {
    const cur = await this.prisma.scheduleRule.findUniqueOrThrow({ where: { id } });
    const { version, ...data } = b;
    if (version !== undefined && version !== cur.version) throw new ConflictException({ message: 'Расписание изменено другим пользователем', current: cur });
    const r = await this.prisma.scheduleRule.update({ where: { id }, data: { ...data, version: { increment: 1 } } });
    await this.audit.log(u, 'admin.schedule.update', { entity: 'ScheduleRule', entityId: id });
    this.events.emit('slots.changed', { doctorId: cur.doctorId }, { all: true });
    return r;
  }

  @Delete('schedule-rules/:id')
  async deleteRule(@CurrentUser() u: AuthUser, @Param('id') id: string) {
    const cur = await this.prisma.scheduleRule.delete({ where: { id } });
    await this.audit.log(u, 'admin.schedule.delete', { entity: 'ScheduleRule', entityId: id });
    this.events.emit('slots.changed', { doctorId: cur.doctorId }, { all: true });
    return { ok: true };
  }

  // ---------- Записи (без клинических данных) ----------
  @Get('appointments')
  appointments(@CurrentUser() u: AuthUser, @Query('from') from: string, @Query('to') to: string, @Query('branchId') branchId?: string) {
    return this.prisma.appointment.findMany({
      where: {
        start: { gte: new Date(from), lt: new Date(to) },
        ...(branchId ? { branchId } : {}),
        ...(u.clinicId ? { branch: { clinicId: u.clinicId } } : {}),
      },
      select: {
        id: true, start: true, end: true, status: true, syncStatus: true, queueNumber: true, version: true,
        patient: { select: { fullName: true } }, // без диагнозов и причин обращения
        doctor: { select: { fullName: true, specialty: { select: { name: true } } } },
        branch: { select: { name: true } },
      },
      orderBy: { start: 'asc' },
      take: 500,
    });
  }

  // ---------- Доступы сотрудников ----------
  @Get('users')
  users(@CurrentUser() u: AuthUser) {
    return this.prisma.user.findMany({
      where: { role: { in: ['DOCTOR', 'REGISTRAR', 'ADMIN'] }, ...(u.clinicId ? { OR: [{ clinicId: u.clinicId }, { doctor: { branches: { some: { branch: { clinicId: u.clinicId } } } } }] } : {}) },
      select: { id: true, fullName: true, phone: true, role: true, isActive: true, mfaEnabled: true, clinicId: true, doctorId: true, createdAt: true },
      orderBy: { role: 'asc' },
    });
  }

  @Post('users')
  @ApiOperation({ summary: 'Создать учётную запись сотрудника (пароль по умолчанию demo1234, MFA включена)' })
  @ApiZodBody(StaffSchema)
  async createUser(@CurrentUser() u: AuthUser, @ZBody(StaffSchema) b: z.infer<typeof StaffSchema>) {
    const created = await this.prisma.user.create({
      data: { ...b, phone: b.phone.replace(/[^\d+]/g, ''), clinicId: b.clinicId ?? u.clinicId, passwordHash: await bcrypt.hash('demo1234', 8), mfaEnabled: true },
      select: { id: true, fullName: true, role: true },
    });
    await this.audit.log(u, 'admin.user.create', { entity: 'User', entityId: created.id, meta: { role: b.role } });
    return created;
  }

  @Patch('users/:id')
  @ApiZodBody(UserPatchSchema)
  async patchUser(@CurrentUser() u: AuthUser, @Param('id') id: string, @ZBody(UserPatchSchema) b: z.infer<typeof UserPatchSchema>) {
    if (id === u.id && b.isActive === false) throw new BadRequestException('Нельзя заблокировать самого себя');
    const r = await this.prisma.user.update({ where: { id }, data: b, select: { id: true, isActive: true, mfaEnabled: true } });
    await this.audit.log(u, 'admin.user.update', { entity: 'User', entityId: id, meta: b });
    return r;
  }

  // ---------- Журнал и синхронизация ----------
  @Get('audit')
  @ApiOperation({ summary: 'Журнал системных событий и доступа к медкартам' })
  auditLog(@Query('action') action?: string, @Query('result') result?: string, @Query('take') take = '100') {
    return this.prisma.auditLog.findMany({
      where: { ...(action ? { action: { contains: action } } : {}), ...(result ? { result } : {}) },
      include: { actor: { select: { fullName: true, role: true } } },
      orderBy: { createdAt: 'desc' },
      take: Math.min(Number(take) || 100, 500),
    });
  }

  @Get('integration')
  @ApiOperation({ summary: 'Статус интеграции с MyDoc и очереди синхронизации' })
  async integration() {
    const [health, counts, recent] = await Promise.all([
      this.connector.health(),
      this.prisma.integrationEvent.groupBy({ by: ['status'], _count: true }),
      this.prisma.integrationEvent.findMany({ orderBy: { updatedAt: 'desc' }, take: 30 }),
    ]);
    return {
      health,
      outage: this.connector instanceof MockMyDocConnector ? this.connector.outage : false,
      workerLastRun: this.worker.lastRunAt,
      counts: Object.fromEntries(counts.map((c) => [c.status, c._count])),
      recent,
    };
  }

  @Post('integration/outage')
  @ApiOperation({ summary: 'Demo Mode: включить/выключить имитацию аварии МИС' })
  async outage(@CurrentUser() u: AuthUser) {
    if (!(this.connector instanceof MockMyDocConnector)) throw new BadRequestException('Доступно только в Demo Mode');
    this.connector.outage = !this.connector.outage;
    await this.audit.log(u, 'admin.integration.outage', { meta: { outage: this.connector.outage } });
    this.events.emit('integration.updated', {}, { roles: ['ADMIN'] });
    return { outage: this.connector.outage };
  }

  @Post('integration/retry')
  async retry(@CurrentUser() u: AuthUser) {
    const r = await this.prisma.integrationEvent.updateMany({ where: { status: 'FAILED' }, data: { nextRetryAt: new Date(), attempts: 0 } });
    await this.audit.log(u, 'admin.integration.retry', { meta: { count: r.count } });
    return { requeued: r.count };
  }
}
