import { Injectable, UnauthorizedException } from '@nestjs/common';
import bcrypt from 'bcryptjs';
import { randomInt, randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { AuditService } from '../common/audit.service.ts';
import { PrismaService } from '../common/prisma.service.ts';
import { JWT_SECRET } from './auth.guard.ts';
import type { AuthUser } from './auth.types.ts';

const ACCESS_TTL_SEC = 30 * 60; // 30 минут — затем нужен refresh или повторный вход
const STAFF = ['DOCTOR', 'REGISTRAR', 'ADMIN'];

@Injectable()
export class AuthService {
  /** Одноразовые MFA-коды (в проде — Redis + SMS/TOTP) */
  private challenges = new Map<string, { userId: string; code: string; expires: number; attempts: number }>();

  constructor(private prisma: PrismaService, private audit: AuditService) {}

  private issue(u: AuthUser) {
    const payload: AuthUser = {
      id: u.id, role: u.role, fullName: u.fullName, patientId: u.patientId, doctorId: u.doctorId, clinicId: u.clinicId,
    };
    const accessToken = jwt.sign({ ...payload, typ: 'access' }, JWT_SECRET(), { expiresIn: ACCESS_TTL_SEC, jwtid: randomUUID() });
    return { accessToken, expiresIn: ACCESS_TTL_SEC, user: payload };
  }

  async login(phone: string, password: string) {
    const norm = phone.replace(/[^\d+]/g, '');
    const user = await this.prisma.user.findUnique({ where: { phone: norm } });
    if (!user || !user.isActive || !(await bcrypt.compare(password, user.passwordHash))) {
      await this.audit.log(null, 'auth.login', { result: 'denied' });
      throw new UnauthorizedException('Неверный телефон или пароль');
    }
    // Многофакторная аутентификация для медицинского персонала
    if (STAFF.includes(user.role) && user.mfaEnabled) {
      const challengeId = randomUUID();
      const code = String(randomInt(100000, 999999));
      this.challenges.set(challengeId, { userId: user.id, code, expires: Date.now() + 5 * 60000, attempts: 0 });
      const demo = process.env.MYDOC_MODE !== 'integration';
      return {
        mfaRequired: true as const,
        challengeId,
        // В демо-режиме код возвращается в ответе, в боевом — уходит по SMS/в приложение-аутентификатор
        ...(demo ? { demoCode: code } : {}),
      };
    }
    await this.audit.log(user as any, 'auth.login');
    return this.issue(user as AuthUser);
  }

  async verifyMfa(challengeId: string, code: string) {
    const ch = this.challenges.get(challengeId);
    if (!ch || ch.expires < Date.now()) throw new UnauthorizedException('Код истёк, войдите заново');
    if (++ch.attempts > 5) {
      this.challenges.delete(challengeId);
      throw new UnauthorizedException('Слишком много попыток');
    }
    if (ch.code !== code) throw new UnauthorizedException('Неверный код');
    this.challenges.delete(challengeId);
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: ch.userId } });
    await this.audit.log(user as any, 'auth.login.mfa');
    return this.issue(user as AuthUser);
  }

  async refresh(u: AuthUser) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: u.id } });
    if (!user.isActive) throw new UnauthorizedException();
    return this.issue(user as AuthUser);
  }

  async demoAccounts() {
    const users = await this.prisma.user.findMany({ orderBy: { role: 'asc' }, select: { phone: true, fullName: true, role: true, mfaEnabled: true } });
    return users.map((u) => ({ ...u, password: 'demo1234' }));
  }
}
