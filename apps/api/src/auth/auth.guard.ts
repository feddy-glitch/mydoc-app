import { ForbiddenException, Injectable, UnauthorizedException, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import jwt from 'jsonwebtoken';
import { AuditService } from '../common/audit.service.ts';
import type { AppRole, AuthUser } from './auth.types.ts';
import { IS_PUBLIC, ROLES } from './decorators.ts';

export const JWT_SECRET = () => process.env.JWT_SECRET ?? 'dev-only-secret-change-me';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private reflector: Reflector, private audit: AuditService) {}

  canActivate(ctx: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [ctx.getHandler(), ctx.getClass()]);
    const req = ctx.switchToHttp().getRequest();
    const header: string | undefined = req.headers.authorization;
    // EventSource не умеет заголовки — для SSE токен допускается в query
    const token = header?.startsWith('Bearer ') ? header.slice(7) : (req.query?.access_token as string | undefined);
    if (token) {
      try {
        const payload = jwt.verify(token, JWT_SECRET()) as AuthUser & { typ?: string };
        if (payload.typ !== 'access') throw new Error('wrong token type');
        req.user = payload;
      } catch {
        if (!isPublic) throw new UnauthorizedException('Сессия истекла, войдите снова');
      }
    }
    if (isPublic) return true;
    if (!req.user) throw new UnauthorizedException('Требуется вход');

    const roles = this.reflector.getAllAndOverride<AppRole[]>(ROLES, [ctx.getHandler(), ctx.getClass()]);
    if (roles && !roles.includes(req.user.role)) {
      this.audit.log(req.user, `${req.method} ${req.route?.path}`, { result: 'denied' });
      throw new ForbiddenException('Недостаточно прав');
    }
    return true;
  }
}
