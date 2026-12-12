import { createParamDecorator, SetMetadata, type ExecutionContext } from '@nestjs/common';
import type { AppRole, AuthUser } from './auth.types.ts';

export const IS_PUBLIC = 'isPublic';
export const ROLES = 'roles';
export const Public = () => SetMetadata(IS_PUBLIC, true);
/** Разрешённые роли для обработчика */
export const Roles = (...roles: AppRole[]) => SetMetadata(ROLES, roles);
export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext): AuthUser => {
  return ctx.switchToHttp().getRequest().user;
});
