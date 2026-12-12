import { Controller, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { AuthUser } from '../auth/auth.types.ts';
import { CurrentUser } from '../auth/decorators.ts';
import { PrismaService } from '../common/prisma.service.ts';

@ApiTags('me')
@ApiBearerAuth()
@Controller('me')
export class MeController {
  constructor(private prisma: PrismaService) {}

  @Get('notifications')
  notifications(@CurrentUser() u: AuthUser) {
    return this.prisma.notification.findMany({ where: { userId: u.id }, orderBy: { createdAt: 'desc' }, take: 50 });
  }

  @Post('notifications/:id/read')
  async read(@CurrentUser() u: AuthUser, @Param('id') id: string) {
    await this.prisma.notification.updateMany({ where: { id, userId: u.id }, data: { readAt: new Date() } });
    return { ok: true };
  }

  @Get('profile')
  async profile(@CurrentUser() u: AuthUser) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: u.id }, select: { id: true, fullName: true, phone: true, role: true, locale: true, patientId: true, doctorId: true, clinicId: true } });
    const patient = u.patientId ? await this.prisma.patient.findUnique({ where: { id: u.patientId } }) : null;
    const clinic = patient?.attachedClinicId ? await this.prisma.clinic.findUnique({ where: { id: patient.attachedClinicId }, include: { branches: true } }) : null;
    const doctor = u.doctorId ? await this.prisma.doctor.findUnique({ where: { id: u.doctorId }, include: { specialty: true, branches: { include: { branch: true } } } }) : null;
    return { user, patient, attachedClinic: clinic, doctor };
  }
}
