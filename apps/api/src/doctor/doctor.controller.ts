import { BadRequestException, Controller, ForbiddenException, Get, Param, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import type { AuthUser } from '../auth/auth.types.ts';
import { CurrentUser, Roles } from '../auth/decorators.ts';
import { FollowsService, ruleLog } from '../catalog/follows.service.ts';
import { AuditService } from '../common/audit.service.ts';
import { PrismaService } from '../common/prisma.service.ts';
import { ApiZodBody, ZBody } from '../common/zod.ts';
import { EventsService } from '../events/events.service.ts';

const RulePatch = z.object({ startMinute: z.number().int().min(0).max(1440).optional(), endMinute: z.number().int().min(0).max(1440).optional(), isActive: z.boolean().optional() });

/** Врач управляет своим рабочим временем — свободные слоты у пациентов обновляются сразу */
@ApiTags('doctor')
@ApiBearerAuth()
@Roles('DOCTOR')
@Controller('doctor')
export class DoctorController {
  constructor(private prisma: PrismaService, private audit: AuditService, private events: EventsService, private follows: FollowsService) {}

  @Get('schedule-rules')
  rules(@CurrentUser() u: AuthUser) {
    return this.prisma.scheduleRule.findMany({
      where: { doctorId: u.doctorId! },
      include: { branch: { select: { name: true } }, room: true },
      orderBy: [{ weekday: 'asc' }, { startMinute: 'asc' }],
    });
  }

  @Patch('schedule-rules/:id')
  @ApiOperation({ summary: 'Изменить своё рабочее время / закрыть день' })
  @ApiZodBody(RulePatch)
  async patch(@CurrentUser() u: AuthUser, @Param('id') id: string, @ZBody(RulePatch) b: z.infer<typeof RulePatch>) {
    const r = await this.prisma.scheduleRule.findUnique({ where: { id } });
    if (!r || r.doctorId !== u.doctorId) throw new ForbiddenException();
    const start = b.startMinute ?? r.startMinute;
    const end = b.endMinute ?? r.endMinute;
    if (end <= start) throw new BadRequestException('Окончание раньше начала');
    const upd = await this.prisma.scheduleRule.update({ where: { id }, data: { ...b, version: { increment: 1 } } });
    await this.audit.log(u, 'doctor.schedule.update', { entity: 'ScheduleRule', entityId: id, meta: ruleLog(r, upd) });
    this.events.emit('slots.changed', { doctorId: r.doctorId }, { all: true });
    await this.follows.ruleChanged(r, upd);
    return upd;
  }
}
