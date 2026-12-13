import { ConflictException, Controller, Delete, ForbiddenException, Get, Param, ParseIntPipe, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import type { AuthUser } from '../auth/auth.types.ts';
import { CurrentUser, Roles } from '../auth/decorators.ts';
import { AuditService } from '../common/audit.service.ts';
import { PrismaService } from '../common/prisma.service.ts';
import { ApiZodBody, ZBody } from '../common/zod.ts';
import { MyDocApi, recordStart, startTimes } from './mydoc-api.ts';

const BookSchema = z.object({ branch: z.number().int(), service: z.number().int(), staff: z.number().int(), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), time: z.string().regex(/^\d{2}:\d{2}$/) });

/**
 * Входа пациента в API MyDoc пока нет, поэтому с тестовым пациентом MyDoc связана одна
 * демо-учётная запись (Айгерим). Номер пациента — в MYDOC_TEST_PATIENT_ID.
 */
const DEMO_PATIENT = 'p1';
const linkedPatient = (u: AuthUser) => (u.patientId === DEMO_PATIENT ? Number(process.env.MYDOC_TEST_PATIENT_ID) || null : null);

/** Тестовый сервер MyDoc: каталог для вошедших пользователей, запись — для связанного демо-пациента */
@ApiTags('mydoc')
@ApiBearerAuth()
@Controller('mydoc')
export class MyDocCatalogController {
  constructor(private api: MyDocApi, private prisma: PrismaService, private audit: AuditService) {}

  @Get('status')
  @ApiOperation({ summary: 'Подключён ли каталог MyDoc (задан ли токен)' })
  status(@CurrentUser() u: AuthUser) {
    return { enabled: this.api.enabled, canBook: this.api.enabled && !!linkedPatient(u) };
  }

  @Get('branches')
  @ApiOperation({ summary: 'Филиалы MyDoc' })
  branches() {
    return this.api.branches();
  }

  @Get('services')
  @ApiOperation({ summary: 'Услуги MyDoc, на которые есть свободное время' })
  services(@Query('branch', ParseIntPipe) branch: number) {
    return this.api.services(branch);
  }

  @Get('staff')
  @ApiOperation({ summary: 'Врачи MyDoc, оказывающие услугу' })
  staff(@Query('branch', ParseIntPipe) branch: number, @Query('service', ParseIntPipe) service: number) {
    return this.api.staff(branch, service);
  }

  @Get('day')
  @ApiOperation({ summary: 'Свободные окна врача MyDoc на день (без date — первый доступный)' })
  @ApiQuery({ name: 'date', required: false })
  async day(@Query('branch', ParseIntPipe) branch: number, @Query('service', ParseIntPipe) service: number, @Query('staff', ParseIntPipe) staff: number, @Query('date') date?: string) {
    const day = await this.api.day(branch, service, staff, date || undefined);
    return { ...day, times: startTimes(day) };
  }

  @Get('appointments')
  @Roles('PATIENT')
  @ApiOperation({ summary: 'Записи пациента из журнала MyDoc' })
  async mine(@CurrentUser() u: AuthUser) {
    const patient = linkedPatient(u);
    if (!patient || !this.api.enabled) return [];
    const [records, branches, users, services, own] = await Promise.all([this.api.journal(patient), this.api.branches(), this.api.userNames(), this.api.serviceNames(), this.ownIds(u)]);
    return records
      .filter((r) => r.rec_status === 1)
      .map((r) => ({
        id: r.id,
        start: recordStart(r),
        branch: branches.find((b) => b.id === r.branch_id)?.name ?? '',
        doctor: users.find((x) => x.id === r.master_id)?.fullname ?? '',
        service: (r.details ?? []).filter((d) => d.detail_status !== 0).map((d) => services.find((s) => s.id === d.service_id)?.name).filter(Boolean).join(', '),
        canCancel: own.has(String(r.id)),
      }))
      .sort((a, b) => +a.start - +b.start);
  }

  @Post('appointments')
  @Roles('PATIENT')
  @ApiZodBody(BookSchema)
  @ApiOperation({ summary: 'Записать тестового пациента через API MyDoc' })
  async book(@CurrentUser() u: AuthUser, @ZBody(BookSchema) b: z.infer<typeof BookSchema>) {
    const patient = linkedPatient(u);
    if (!patient) throw new ForbiddenException('Эта учётная запись не связана с пациентом MyDoc');
    // Демо открыто для всех: не даём заполнить тестовое расписание MyDoc
    const today = await this.prisma.auditLog.count({ where: { actorId: u.id, action: 'mydoc.book', createdAt: { gte: new Date(Date.now() - 86_400_000) } } });
    if (today >= 20) throw new ConflictException('За сутки можно создать не больше 20 записей в MyDoc');
    const r = await this.api.book({ branch_id: b.branch, master_id: b.staff, service: b.service, day: b.date, time_from: b.time, cl_id: patient });
    await this.audit.log(u, 'mydoc.book', { entity: 'MyDocAppointment', entityId: String(r.id) });
    return { id: r.id, date: r.day, time: r.time_from };
  }

  @Delete('appointments/:id')
  @Roles('PATIENT')
  @ApiOperation({ summary: 'Отменить запись в MyDoc, созданную из этого приложения' })
  async cancel(@CurrentUser() u: AuthUser, @Param('id', ParseIntPipe) id: number) {
    // Тестовый пациент общий для всех команд: чужие записи не трогаем
    if (!(await this.ownIds(u)).has(String(id))) throw new ForbiddenException('Эта запись создана не из нашего приложения');
    await this.api.cancel(id);
    await this.audit.log(u, 'mydoc.cancel', { entity: 'MyDocAppointment', entityId: String(id) });
    return { id };
  }

  private async ownIds(u: AuthUser) {
    const rows = await this.prisma.auditLog.findMany({ where: { actorId: u.id, action: 'mydoc.book' }, select: { entityId: true } });
    return new Set(rows.map((r) => r.entityId));
  }
}
