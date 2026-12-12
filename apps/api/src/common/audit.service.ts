import { Injectable } from '@nestjs/common';
import type { AuthUser } from '../auth/auth.types.ts';
import { PrismaService } from './prisma.service.ts';

/**
 * Журнал действий. Пишем ID, роль и действие — без персональных
 * и медицинских данных в meta (требование: нет ПДн в логах).
 */
@Injectable()
export class AuditService {
  constructor(private prisma: PrismaService) {}

  log(
    actor: AuthUser | null,
    action: string,
    opts: { entity?: string; entityId?: string; patientId?: string; result?: 'ok' | 'denied' | 'error'; meta?: object } = {},
  ) {
    return this.prisma.auditLog
      .create({
        data: {
          actorId: actor?.id,
          actorRole: actor?.role,
          action,
          entity: opts.entity,
          entityId: opts.entityId,
          patientId: opts.patientId,
          result: opts.result ?? 'ok',
          meta: (opts.meta ?? undefined) as any,
        },
      })
      .catch(() => undefined);
  }
}
