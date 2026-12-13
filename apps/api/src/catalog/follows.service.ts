import { Injectable } from '@nestjs/common';
import { NotificationsService } from '../common/notifications.service.ts';
import { PrismaService } from '../common/prisma.service.ts';
import { localDate, today } from '../common/time.ts';
import { SlotsService } from './slots.service.ts';

const WEEKDAYS = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
export const ruleText = (r: { weekday: number; startMinute: number; endMinute: number }) => `${WEEKDAYS[r.weekday]} ${hhmm(r.startMinute)}–${hhmm(r.endMinute)}`;
const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
interface Rule { doctorId: string; branchId: string; weekday: number; startMinute: number; endMinute: number; isActive: boolean }

/** Для журнала изменений графика: что было и что стало */
export function ruleLog(before: Rule | null, after: Rule | null) {
  const pick = (r: Rule | null) => r && { branchId: r.branchId, weekday: r.weekday, startMinute: r.startMinute, endMinute: r.endMinute, isActive: r.isActive };
  const r = (after ?? before)!;
  return { doctorId: r.doctorId, branchId: r.branchId, before: pick(before), after: pick(after) };
}

/** Что изменилось в правиле графика; null — для пациента ничего не изменилось */
export function describeRuleChange(before: Rule | null, after: Rule | null): string | null {
  const was = before?.isActive ? before : null;
  const now = after?.isActive ? after : null;
  const text = ruleText;
  if (was && now) {
    if (text(was) !== text(now)) return `Было: ${text(was)}. Стало: ${text(now)}.`;
    return was.branchId !== now.branchId ? `${text(now)}: приём в другом филиале.` : null;
  }
  if (now) return `Появились новые часы: ${text(now)}.`;
  return was ? `Приёма больше нет: ${text(was)}.` : null;
}

/** Подписки на график врача: ближайшее время и уведомления подписчикам */
@Injectable()
export class FollowsService {
  constructor(private prisma: PrismaService, private notify: NotificationsService, private slots: SlotsService) {}

  async list(userId: string) {
    const rows = await this.prisma.doctorFollow.findMany({
      where: { userId },
      include: { doctor: { include: { specialty: true, branches: { include: { branch: { include: { clinic: { select: { id: true, name: true } } } } } } } } },
      orderBy: { createdAt: 'asc' },
    });
    return Promise.all(rows.map(async (r) => ({ ...r, nextSlot: await this.nextSlot(r.doctorId, r.doctor.branches.map((b) => b.branchId)) })));
  }

  private async nextSlot(doctorId: string, branchIds: string[]) {
    const found = await Promise.all(branchIds.map(async (b) => {
      const [day] = await this.slots.nearestDays(doctorId, b, today());
      return day ? (await this.slots.freeSlots(doctorId, b, day.date))[0] : undefined;
    }));
    return found.filter((s) => s !== undefined).sort((a, b) => a.start.localeCompare(b.start))[0] ?? null;
  }

  private async send(doctorId: string, kind: 'hours' | 'slots', title: string, body: string, exceptUserIds: string[] = []) {
    const follows = await this.prisma.doctorFollow.findMany({
      where: { doctorId, notifyOn: { has: kind }, userId: { notIn: exceptUserIds } },
      include: { doctor: { select: { fullName: true } } },
    });
    for (const f of follows) await this.notify.send(f.userId, title, `${f.doctor.fullName}. ${body}`, `/doctor/${doctorId}`);
  }

  async ruleChanged(before: Rule | null, after: Rule | null) {
    const body = describeRuleChange(before, after);
    if (body) await this.send((after ?? before)!.doctorId, 'hours', 'Изменился график врача', body);
  }

  /** Запись отменили или перенесли. Пишем только подписчикам и только если время правда можно занять */
  async slotFreed(a: { doctorId: string; branchId: string; patientId: string; start: Date }, actorId: string) {
    const free = await this.slots.freeSlots(a.doctorId, a.branchId, localDate(a.start));
    if (!free.some((s) => s.start === a.start.toISOString())) return;
    const own = await this.prisma.user.findMany({ where: { patientId: a.patientId }, select: { id: true } });
    const local = new Date(a.start.getTime() + 5 * 3600e3).toISOString();
    const when = `${local.slice(8, 10)}.${local.slice(5, 7)} в ${local.slice(11, 16)}`;
    await this.send(a.doctorId, 'slots', 'Освободилось время у врача', `Можно записаться ${when}.`, [actorId, ...own.map((u) => u.id)]);
  }
}
