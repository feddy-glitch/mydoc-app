import { ForbiddenException, Injectable } from '@nestjs/common';
import type { AuthUser } from '../auth/auth.types.ts';
import { AuditService } from './audit.service.ts';
import { PrismaService } from './prisma.service.ts';

export type PatientScope =
  | 'full' // вся медицинская карта
  | 'appointments' // записи на приём
  | 'book' // записать на приём
  | 'shared_documents'; // документы, отмеченные пациентом как доступные родственнику

const RELATIVE_PERMISSION: Record<PatientScope, string | null> = {
  full: null, // родственник никогда не получает полный доступ
  appointments: 'view_appointments',
  book: 'book',
  shared_documents: 'view_shared_documents',
};

/**
 * Проверка разрешений при КАЖДОМ обращении к данным пациента.
 * Результат (в т.ч. отказ) пишется в журнал аудита.
 */
@Injectable()
export class AccessService {
  constructor(private prisma: PrismaService, private audit: AuditService) {}

  async relativePatientIds(u: AuthUser): Promise<string[]> {
    if (u.role !== 'RELATIVE') return [];
    const ds = await this.prisma.delegation.findMany({ where: { relativeId: u.id, status: 'active' } });
    return ds.map((d) => d.patientId);
  }

  async can(u: AuthUser, patientId: string, scope: PatientScope): Promise<boolean> {
    switch (u.role) {
      case 'PATIENT':
        return u.patientId === patientId;
      case 'RELATIVE': {
        const perm = RELATIVE_PERMISSION[scope];
        if (!perm) return false;
        const d = await this.prisma.delegation.findFirst({
          where: { relativeId: u.id, patientId, status: 'active', permissions: { has: perm } },
        });
        return !!d;
      }
      case 'DOCTOR': {
        if (!u.doctorId) return false;
        // Лечащие отношения: у врача есть запись или приём этого пациента
        const rel = await this.prisma.appointment.findFirst({
          where: { patientId, doctorId: u.doctorId, status: { not: 'CANCELLED' } },
          select: { id: true },
        });
        return !!rel;
      }
      case 'REGISTRAR': {
        if (scope !== 'appointments' && scope !== 'book') return false;
        const p = await this.prisma.appointment.findFirst({ where: { patientId, branch: { clinicId: u.clinicId ?? '' } } });
        return !!p || scope === 'book';
      }
      case 'ADMIN':
        // Администратор не получает клинические данные автоматически
        return false;
    }
  }

  /**
   * Филиалы, данные которых врач видит у этого пациента: только клиники, где он сам его принимает.
   * null — ограничения нет (пациент смотрит свою карту целиком).
   */
  async visibleBranchIds(u: AuthUser, patientId: string, clinicId?: string): Promise<string[] | null> {
    if (u.role !== 'DOCTOR') return null;
    const treats = { patientId, doctorId: u.doctorId!, status: { not: 'CANCELLED' as const } };
    const rows = await this.prisma.branch.findMany({ where: { clinicId, clinic: { branches: { some: { appointments: { some: treats } } } } }, select: { id: true } });
    return rows.map((b) => b.id);
  }

  /** Отказ с записью в журнал, если данные относятся к клинике, недоступной врачу */
  async assertBranch(u: AuthUser, patientId: string, branchId: string | null, action: string) {
    const ids = branchId ? await this.visibleBranchIds(u, patientId) : null;
    if (!ids || ids.includes(branchId!)) return;
    await this.audit.log(u, action, { entity: 'Patient', entityId: patientId, patientId, result: 'denied', meta: { branchId } });
    throw new ForbiddenException('Это данные другой клиники');
  }

  async assert(u: AuthUser, patientId: string, scope: PatientScope, action: string) {
    const ok = await this.can(u, patientId, scope);
    await this.audit.log(u, action, { entity: 'Patient', entityId: patientId, patientId, result: ok ? 'ok' : 'denied', meta: { scope } });
    if (!ok) throw new ForbiddenException('Нет доступа к данным этого пациента');
  }
}
