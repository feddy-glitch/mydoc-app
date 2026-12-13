import { Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import type { AuthUser } from '../auth/auth.types.ts';
import { CurrentUser, Roles } from '../auth/decorators.ts';
import { ApiZodBody, ZBody } from '../common/zod.ts';
import { ClinicalService } from './clinical.service.ts';

const VisitSchema = z.object({
  appointmentId: z.string(),
  complaints: z.string().default(''),
  anamnesis: z.string().default(''),
  objective: z.string().default(''),
  diagnosisCode: z.string().default(''),
  diagnosisName: z.string().default(''),
  recommendations: z.string().default(''),
  protocolId: z.string().optional(),
  prescriptions: z.array(z.object({ drug: z.string(), dosage: z.string(), schedule: z.string(), durationDays: z.number().int().positive(), note: z.string().optional() })).default([]),
  labOrders: z.array(z.string()).default([]),
  version: z.number().int().optional(),
});
const AmendSchema = VisitSchema.partial().extend({ reason: z.string().min(3), version: z.number().int() });
const UploadSchema = z.object({ title: z.string().min(2), body: z.string().min(1), sizeKb: z.number().optional() });
const ShareSchema = z.object({ share: z.boolean() });

@ApiTags('clinical')
@ApiBearerAuth()
@Controller()
export class ClinicalController {
  constructor(private svc: ClinicalService) {}

  @Get('patients/:id/ehr')
  @ApiOperation({ summary: 'Электронная медицинская карта (проверка прав + аудит). Врач видит только клиники, где сам принимает пациента' })
  @ApiQuery({ name: 'clinicId', required: false })
  ehr(@CurrentUser() u: AuthUser, @Param('id') id: string, @Query('clinicId') clinicId?: string) {
    return this.svc.ehr(u, id, clinicId || undefined);
  }

  @Get('patients/:id/history')
  @ApiOperation({ summary: 'История изменений медкарты с авторством' })
  history(@CurrentUser() u: AuthUser, @Param('id') id: string) {
    return this.svc.history(u, id);
  }

  @Get('patients/:id/shared-documents')
  @ApiOperation({ summary: 'Документы, которые пациент разрешил родственнику' })
  shared(@CurrentUser() u: AuthUser, @Param('id') id: string) {
    return this.svc.sharedDocuments(u, id);
  }

  @Get('doctor/patients')
  @Roles('DOCTOR')
  @ApiQuery({ name: 'q', required: false })
  @ApiQuery({ name: 'clinicId', required: false })
  patients(@CurrentUser() u: AuthUser, @Query('q') q?: string, @Query('clinicId') clinicId?: string) {
    return this.svc.doctorPatients(u, q, clinicId || undefined);
  }

  @Get('labs/:id')
  lab(@CurrentUser() u: AuthUser, @Param('id') id: string) {
    return this.svc.lab(u, id);
  }

  @Get('documents/:id')
  @ApiOperation({ summary: 'Документ целиком (отложенная загрузка)' })
  document(@CurrentUser() u: AuthUser, @Param('id') id: string) {
    return this.svc.document(u, id);
  }

  @Patch('documents/:id/share')
  @Roles('PATIENT')
  @ApiZodBody(ShareSchema)
  share(@CurrentUser() u: AuthUser, @Param('id') id: string, @ZBody(ShareSchema) b: z.infer<typeof ShareSchema>) {
    return this.svc.setDocumentShare(u, id, b.share);
  }

  @Post('documents/external')
  @Roles('PATIENT')
  @ApiOperation({ summary: 'Загрузить внешний медицинский документ' })
  @ApiZodBody(UploadSchema)
  upload(@CurrentUser() u: AuthUser, @ZBody(UploadSchema) b: z.infer<typeof UploadSchema>) {
    return this.svc.uploadExternal(u, b);
  }

  @Get('visits/:id')
  visit(@CurrentUser() u: AuthUser, @Param('id') id: string) {
    return this.svc.getVisit(u, id);
  }

  @Get('appointments/:id/draft')
  @Roles('DOCTOR')
  draft(@CurrentUser() u: AuthUser, @Param('id') id: string) {
    return this.svc.draftForAppointment(u, id);
  }

  @Post('visits/draft')
  @Roles('DOCTOR')
  @ApiOperation({ summary: 'Автосохранение черновика приёма (не виден пациенту)' })
  @ApiZodBody(VisitSchema)
  saveDraft(@CurrentUser() u: AuthUser, @ZBody(VisitSchema) b: z.infer<typeof VisitSchema>) {
    return this.svc.saveDraft(u, b);
  }

  @Post('visits/sign')
  @Roles('DOCTOR')
  @ApiOperation({ summary: 'Подписать и завершить приём: заключение, назначения, направления' })
  @ApiZodBody(VisitSchema)
  sign(@CurrentUser() u: AuthUser, @ZBody(VisitSchema) b: z.infer<typeof VisitSchema>) {
    return this.svc.sign(u, b);
  }

  @Post('visits/:id/amend')
  @Roles('DOCTOR')
  @ApiOperation({ summary: 'Исправление подписанной записи (новая ревизия, причина обязательна)' })
  @ApiZodBody(AmendSchema)
  amend(@CurrentUser() u: AuthUser, @Param('id') id: string, @ZBody(AmendSchema) b: z.infer<typeof AmendSchema>) {
    return this.svc.amend(u, id, b as any);
  }
}
