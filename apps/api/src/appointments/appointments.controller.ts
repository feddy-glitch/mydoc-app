import { Controller, Get, Headers, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import type { AuthUser } from '../auth/auth.types.ts';
import { CurrentUser, Roles } from '../auth/decorators.ts';
import { ApiZodBody, ZBody } from '../common/zod.ts';
import { AppointmentsService } from './appointments.service.ts';

const BookSchema = z.object({
  patientId: z.string().optional().describe('Если записывает родственник или регистратор'),
  doctorId: z.string(),
  branchId: z.string(),
  start: z.string().describe('ISO-время начала слота'),
  reason: z.string().max(500).optional(),
});
const VersionSchema = z.object({ version: z.number().int().optional() });
const RescheduleSchema = z.object({ start: z.string(), version: z.number().int().optional() });
const CheckInSchema = z.object({ code: z.string() });

@ApiTags('appointments')
@ApiBearerAuth()
@Controller('appointments')
export class AppointmentsController {
  constructor(private svc: AppointmentsService) {}

  @Post()
  @ApiOperation({ summary: 'Записаться на приём. Поддерживает Idempotency-Key.' })
  @ApiZodBody(BookSchema)
  book(@CurrentUser() u: AuthUser, @ZBody(BookSchema) body: z.infer<typeof BookSchema>, @Headers('x-client') client?: string) {
    return this.svc.book(u, body, u.role === 'REGISTRAR' ? 'registry' : client === 'mobile' ? 'mobile' : 'web');
  }

  @Get('mine')
  @ApiOperation({ summary: 'Записи текущего пациента (или ?patientId= для родственника)' })
  mine(@CurrentUser() u: AuthUser, @Query('patientId') patientId?: string) {
    return this.svc.listForPatient(u, patientId ?? u.patientId ?? '');
  }

  @Get('schedule')
  @Roles('DOCTOR', 'REGISTRAR', 'ADMIN')
  @ApiOperation({ summary: 'Расписание врача за период (from/to — ISO)' })
  schedule(@CurrentUser() u: AuthUser, @Query('from') from: string, @Query('to') to: string, @Query('branchId') branchId?: string, @Query('doctorId') doctorId?: string, @Query('clinicId') clinicId?: string) {
    return this.svc.doctorSchedule(u, from, to, branchId, doctorId, clinicId || undefined);
  }

  @Get(':id')
  get(@CurrentUser() u: AuthUser, @Param('id') id: string) {
    return this.svc.get(u, id);
  }

  @Post(':id/cancel')
  @ApiZodBody(VersionSchema)
  cancel(@CurrentUser() u: AuthUser, @Param('id') id: string, @ZBody(VersionSchema) b: z.infer<typeof VersionSchema>) {
    return this.svc.cancel(u, id, b.version);
  }

  @Post(':id/reschedule')
  @ApiZodBody(RescheduleSchema)
  reschedule(@CurrentUser() u: AuthUser, @Param('id') id: string, @ZBody(RescheduleSchema) b: z.infer<typeof RescheduleSchema>) {
    return this.svc.reschedule(u, id, b.start, b.version);
  }

  @Post(':id/confirm')
  @Roles('DOCTOR', 'REGISTRAR')
  confirm(@CurrentUser() u: AuthUser, @Param('id') id: string, @ZBody(VersionSchema) b: z.infer<typeof VersionSchema>) {
    return this.svc.confirm(u, id, b.version);
  }

  @Post(':id/start')
  @Roles('DOCTOR')
  start(@CurrentUser() u: AuthUser, @Param('id') id: string, @ZBody(VersionSchema) b: z.infer<typeof VersionSchema>) {
    return this.svc.start(u, id, b.version);
  }

  @Post(':id/no-show')
  @Roles('DOCTOR', 'REGISTRAR')
  noShow(@CurrentUser() u: AuthUser, @Param('id') id: string, @ZBody(VersionSchema) b: z.infer<typeof VersionSchema>) {
    return this.svc.noShow(u, id, b.version);
  }

  @Post('check-in')
  @Roles('REGISTRAR', 'DOCTOR')
  @ApiOperation({ summary: 'Регистрация пациента по QR-коду записи' })
  @ApiZodBody(CheckInSchema)
  checkIn(@CurrentUser() u: AuthUser, @ZBody(CheckInSchema) b: z.infer<typeof CheckInSchema>) {
    return this.svc.checkIn(u, b.code);
  }
}
