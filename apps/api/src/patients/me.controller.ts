import { Controller, Delete, Get, NotFoundException, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import type { AuthUser } from '../auth/auth.types.ts';
import { CurrentUser, Roles } from '../auth/decorators.ts';
import { FollowsService } from '../catalog/follows.service.ts';
import { AuditService } from '../common/audit.service.ts';
import { PrismaService } from '../common/prisma.service.ts';
import { ApiZodBody, ZBody } from '../common/zod.ts';

const FollowSchema = z.object({ doctorId: z.string(), notifyOn: z.array(z.enum(['hours', 'slots'])).default(['hours', 'slots']) });

@ApiTags('me')
@ApiBearerAuth()
@Controller('me')
export class MeController {
  constructor(private prisma: PrismaService, private follows: FollowsService, private audit: AuditService) {}

  @Get('notifications')
  notifications(@CurrentUser() u: AuthUser) {
    return this.prisma.notification.findMany({ where: { userId: u.id }, orderBy: { createdAt: 'desc' }, take: 50 });
  }

  @Post('notifications/:id/read')
  async read(@CurrentUser() u: AuthUser, @Param('id') id: string) {
    await this.prisma.notification.updateMany({ where: { id, userId: u.id }, data: { readAt: new Date() } });
    return { ok: true };
  }

  @Get('followed-doctors')
  @Roles('PATIENT', 'RELATIVE')
  @ApiOperation({ summary: 'Врачи, за графиком которых следит пользователь, и их ближайшее свободное время' })
  followed(@CurrentUser() u: AuthUser) {
    return this.follows.list(u.id);
  }

  @Post('followed-doctors')
  @Roles('PATIENT', 'RELATIVE')
  @ApiOperation({ summary: 'Следить за графиком врача или изменить, о чём уведомлять (hours — график, slots — освободилось время)' })
  @ApiZodBody(FollowSchema)
  async follow(@CurrentUser() u: AuthUser, @ZBody(FollowSchema) b: z.infer<typeof FollowSchema>) {
    if (!(await this.prisma.doctor.findUnique({ where: { id: b.doctorId }, select: { id: true } }))) throw new NotFoundException('Врач не найден');
    const f = await this.prisma.doctorFollow.upsert({ where: { userId_doctorId: { userId: u.id, doctorId: b.doctorId } }, create: { userId: u.id, ...b }, update: { notifyOn: b.notifyOn } });
    await this.audit.log(u, 'doctor.follow', { entity: 'Doctor', entityId: b.doctorId, meta: { notifyOn: b.notifyOn } });
    return f;
  }

  @Delete('followed-doctors/:doctorId')
  @Roles('PATIENT', 'RELATIVE')
  async unfollow(@CurrentUser() u: AuthUser, @Param('doctorId') doctorId: string) {
    await this.prisma.doctorFollow.deleteMany({ where: { userId: u.id, doctorId } });
    await this.audit.log(u, 'doctor.unfollow', { entity: 'Doctor', entityId: doctorId });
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
