import { Injectable, type CallHandler, type ExecutionContext, type NestInterceptor } from '@nestjs/common';
import { from, of, switchMap, tap } from 'rxjs';
import { PrismaService } from './prisma.service.ts';

/**
 * Защита от повторной отправки одной операции.
 * Клиент передаёт заголовок Idempotency-Key (UUID операции из офлайн-очереди).
 * Повтор с тем же ключом вернёт сохранённый ответ, не выполняя операцию снова.
 */
@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
  constructor(private prisma: PrismaService) {}

  intercept(ctx: ExecutionContext, next: CallHandler) {
    const req = ctx.switchToHttp().getRequest();
    const res = ctx.switchToHttp().getResponse();
    const key = req.headers['idempotency-key'] as string | undefined;
    if (!key || !['POST', 'PATCH', 'PUT', 'DELETE'].includes(req.method) || !req.user) return next.handle();
    const id = `${req.user.id}:${key}`;
    return from(this.prisma.idempotencyRecord.findUnique({ where: { key: id } })).pipe(
      switchMap((rec) => {
        if (rec) {
          res.status(rec.statusCode);
          res.setHeader('Idempotent-Replay', 'true');
          return of(rec.response);
        }
        return next.handle().pipe(
          tap((body) => {
            this.prisma.idempotencyRecord
              .create({ data: { key: id, userId: req.user.id, route: `${req.method} ${req.route?.path}`, statusCode: res.statusCode, response: (body ?? null) as any } })
              .catch(() => undefined);
          }),
        );
      }),
    );
  }
}
