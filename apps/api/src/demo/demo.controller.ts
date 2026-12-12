import { BadRequestException, Controller, Get, NotFoundException, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { AuthUser } from '../auth/auth.types.ts';
import { CurrentUser, Roles } from '../auth/decorators.ts';
import { AuditService } from '../common/audit.service.ts';
import { NotificationsService } from '../common/notifications.service.ts';
import { PrismaService } from '../common/prisma.service.ts';
import { EventsService } from '../events/events.service.ts';

/** Генераторы правдоподобных результатов для имитации лаборатории */
const TEMPLATES: Record<string, { name: string; unit: string; refRange: string; min: number; max: number; lo: number; hi: number }[]> = {
  'Общий анализ крови': [
    { name: 'Гемоглобин', unit: 'г/л', refRange: '120–160', min: 105, max: 150, lo: 120, hi: 160 },
    { name: 'Лейкоциты', unit: '×10⁹/л', refRange: '4.0–9.0', min: 4.5, max: 11, lo: 4, hi: 9 },
    { name: 'Тромбоциты', unit: '×10⁹/л', refRange: '180–320', min: 190, max: 300, lo: 180, hi: 320 },
    { name: 'СОЭ', unit: 'мм/ч', refRange: '2–15', min: 4, max: 20, lo: 2, hi: 15 },
  ],
  default: [{ name: 'Показатель', unit: 'ед.', refRange: '1.0–5.0', min: 1.5, max: 6, lo: 1, hi: 5 }],
};

/**
 * Demo Mode: имитация внешних участников (лаборатория).
 * Эндпоинты отключаются в Integration Mode.
 */
@ApiTags('demo')
@ApiBearerAuth()
@Controller('demo')
export class DemoController {
  constructor(private prisma: PrismaService, private events: EventsService, private notify: NotificationsService, private audit: AuditService) {}

  private guard() {
    if (process.env.MYDOC_MODE === 'integration') throw new BadRequestException('Недоступно в Integration Mode');
  }

  @Get('lab-queue')
  @Roles('ADMIN', 'DOCTOR')
  labQueue() {
    this.guard();
    return this.prisma.labResult.findMany({ where: { status: { not: 'READY' } }, include: { patient: { select: { fullName: true } } }, orderBy: { date: 'desc' }, take: 30 });
  }

  @Post('labs/:id/complete')
  @Roles('ADMIN', 'DOCTOR')
  @ApiOperation({ summary: 'Имитация: лаборатория загрузила результат анализа' })
  async complete(@CurrentUser() u: AuthUser, @Param('id') id: string) {
    this.guard();
    const lab = await this.prisma.labResult.findUnique({ where: { id } });
    if (!lab) throw new NotFoundException();
    const isFunctional = lab.category !== 'lab';
    const tpl = TEMPLATES[lab.title] ?? TEMPLATES.default;
    const values = isFunctional ? [] : tpl.map((t) => {
      const v = Math.round((t.min + Math.random() * (t.max - t.min)) * 10) / 10;
      return { name: t.name, value: v, unit: t.unit, refRange: t.refRange, flag: v < t.lo ? 'low' : v > t.hi ? 'high' : 'normal' };
    });
    const upd = await this.prisma.labResult.update({
      where: { id },
      data: {
        status: 'READY', values, version: { increment: 1 },
        conclusion: isFunctional ? 'Демонстрационное заключение: патологических изменений не выявлено.' : null,
      },
    });
    await this.prisma.clinicalRevision.create({ data: { entity: 'LabResult', entityId: id, patientId: lab.patientId, version: upd.version, authorId: u.id, action: 'result', snapshot: { source: 'demo-lab', values } as any } });
    await this.audit.log(u, 'demo.lab.complete', { entity: 'LabResult', entityId: id, patientId: lab.patientId });
    this.events.emit('lab.ready', { labId: id, patientId: lab.patientId }, { patientIds: [lab.patientId], doctorIds: lab.orderedById ? [lab.orderedById] : [] });
    const pu = await this.prisma.user.findFirst({ where: { patientId: lab.patientId } });
    if (pu) await this.notify.send(pu.id, 'Готов результат', 'Результат исследования доступен в приложении.', `/lab/${id}`);
    return upd;
  }
}
