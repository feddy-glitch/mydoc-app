import { Controller, Get, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { ApiZodBody, ZBody } from '../common/zod.ts';
import { AuthService } from './auth.service.ts';
import type { AuthUser } from './auth.types.ts';
import { CurrentUser, Public } from './decorators.ts';

const LoginSchema = z.object({ phone: z.string().min(5), password: z.string().min(4) });
const MfaSchema = z.object({ challengeId: z.string(), code: z.string().length(6) });

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private auth: AuthService) {}

  @Public()
  @Post('login')
  @ApiOperation({ summary: 'Вход по телефону и паролю. Для персонала с MFA вернёт challengeId' })
  @ApiZodBody(LoginSchema)
  login(@ZBody(LoginSchema) body: z.infer<typeof LoginSchema>) {
    return this.auth.login(body.phone, body.password);
  }

  @Public()
  @Post('mfa/verify')
  @ApiOperation({ summary: 'Второй фактор для медицинского персонала' })
  @ApiZodBody(MfaSchema)
  mfa(@ZBody(MfaSchema) body: z.infer<typeof MfaSchema>) {
    return this.auth.verifyMfa(body.challengeId, body.code);
  }

  @ApiBearerAuth()
  @Post('refresh')
  refresh(@CurrentUser() u: AuthUser) {
    return this.auth.refresh(u);
  }

  @ApiBearerAuth()
  @Get('me')
  me(@CurrentUser() u: AuthUser) {
    return u;
  }

  @Public()
  @Get('demo-accounts')
  @ApiOperation({ summary: 'Демо-учётные записи (только Demo Mode)' })
  demo() {
    if (process.env.MYDOC_MODE === 'integration') return [];
    return this.auth.demoAccounts();
  }
}
