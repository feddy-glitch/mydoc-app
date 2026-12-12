import { BadRequestException, Controller, ForbiddenException, Get, NotFoundException, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { randomInt } from 'node:crypto';
import { z } from 'zod';
import type { AuthUser } from '../auth/auth.types.ts';
import { CurrentUser, Roles } from '../auth/decorators.ts';
import { AuditService } from '../common/audit.service.ts';
import { PrismaService } from '../common/prisma.service.ts';
import { ApiZodBody, ZBody } from '../common/zod.ts';
import { EventsService } from '../events/events.service.ts';

export const RELATIVE_PERMISSIONS = ['book', 'view_appointments', 'reminders', 'view_shared_documents'] as const;

const GrantSchema = z.object({
  relativeName: z.string().min(2),
  relativePhone: z.string().min(5),
  permissions: z.array(z.enum(RELATIVE_PERMISSIONS)).min(1),
});
const AcceptSchema = z.object({ inviteCode: z.string().length(6) });

/**
 * Делегированный доступ родственников.
 * 1) Пациент выдаёт приглашение с конкретными полномочиями.
 * 2) Родственник подтверждает личность (вход по своему номеру) и вводит код.
 * 3) Пациент может отозвать доступ в любой момент.
 * Полный доступ к медкарте родственнику не выдаётся никогда.
 */
@ApiTags('delegations')
@ApiBearerAuth()
@Controller('delegations')
export class DelegationsController {
  constructor(private prisma: PrismaService, private audit: AuditService, private events: EventsService) {}

  @Get()
  @ApiOperation({ summary: 'Мои выданные доступы (пациент) или полученные (родственник)' })
  async list(@CurrentUser() u: AuthUser) {
    if (u.role === 'PATIENT') return this.prisma.delegation.findMany({ where: { patientId: u.patientId! }, orderBy: { createdAt: 'desc' } });
    if (u.role === 'RELATIVE')
      return this.prisma.delegation.findMany({
        where: { relativeId: u.id, status: 'active' },
        include: { patient: { select: { id: true, fullName: true } } },
      });
    return [];
  }

  @Post()
  @Roles('PATIENT')
  @ApiZodBody(GrantSchema)
  async grant(@CurrentUser() u: AuthUser, @ZBody(GrantSchema) b: z.infer<typeof GrantSchema>) {
    const inviteCode = String(randomInt(100000, 999999));
    const d = await this.prisma.delegation.create({
      data: { patientId: u.patientId!, grantedById: u.id, relativeName: b.relativeName, relativePhone: b.relativePhone.replace(/[^\d+]/g, ''), permissions: b.permissions, inviteCode },
    });
    await this.audit.log(u, 'delegation.grant', { entity: 'Delegation', entityId: d.id, patientId: u.patientId!, meta: { permissions: b.permissions } });
    // В демо код показывается пациенту, чтобы он передал его родственнику лично
    return d;
  }

  @Post('accept')
  @Roles('RELATIVE')
  @ApiOperation({ summary: 'Родственник подтверждает приглашение кодом (личность — по номеру телефона аккаунта)' })
  @ApiZodBody(AcceptSchema)
  async accept(@CurrentUser() u: AuthUser, @ZBody(AcceptSchema) b: z.infer<typeof AcceptSchema>) {
    const me = await this.prisma.user.findUniqueOrThrow({ where: { id: u.id } });
    const d = await this.prisma.delegation.findFirst({ where: { inviteCode: b.inviteCode, status: 'pending' } });
    if (!d) throw new NotFoundException('Приглашение не найдено');
    if (d.relativePhone !== me.phone) throw new ForbiddenException('Приглашение выдано на другой номер телефона');
    const upd = await this.prisma.delegation.update({ where: { id: d.id }, data: { status: 'active', relativeId: u.id, confirmedAt: new Date() } });
    await this.audit.log(u, 'delegation.accept', { entity: 'Delegation', entityId: d.id, patientId: d.patientId });
    this.events.emit('delegation.updated', { delegationId: d.id }, { patientIds: [d.patientId], userIds: [u.id] });
    return upd;
  }

  @Post(':id/revoke')
  async revoke(@CurrentUser() u: AuthUser, @Param('id') id: string) {
    const d = await this.prisma.delegation.findUnique({ where: { id } });
    if (!d) throw new NotFoundException();
    if (d.patientId !== u.patientId && d.relativeId !== u.id) throw new ForbiddenException();
    if (d.status === 'revoked') throw new BadRequestException('Доступ уже отозван');
    const upd = await this.prisma.delegation.update({ where: { id }, data: { status: 'revoked', revokedAt: new Date() } });
    await this.audit.log(u, 'delegation.revoke', { entity: 'Delegation', entityId: id, patientId: d.patientId });
    this.events.emit('delegation.updated', { delegationId: id }, { patientIds: [d.patientId], userIds: d.relativeId ? [d.relativeId] : [] });
    return upd;
  }
}
