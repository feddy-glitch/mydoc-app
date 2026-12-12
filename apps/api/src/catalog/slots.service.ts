import { Injectable } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service.ts';
import { atLocal, dayStartUtc, addDays, localWeekday } from '../common/time.ts';

export interface SlotDto {
  start: string;
  end: string;
  doctorId: string;
  branchId: string;
  room?: string;
}

@Injectable()
export class SlotsService {
  constructor(private prisma: PrismaService) {}

  /** Свободные слоты = правила расписания − занятые записи − прошедшее время */
  async freeSlots(doctorId: string, branchId: string, date: string): Promise<SlotDto[]> {
    const weekday = localWeekday(date);
    const rules = await this.prisma.scheduleRule.findMany({
      where: { doctorId, branchId, weekday, isActive: true },
      include: { room: true },
    });
    if (!rules.length) return [];
    const busy = await this.prisma.appointment.findMany({
      where: {
        doctorId,
        status: { notIn: ['CANCELLED'] },
        start: { gte: dayStartUtc(date), lt: dayStartUtc(addDays(date, 1)) },
      },
      select: { start: true, end: true },
    });
    const now = Date.now();
    const out: SlotDto[] = [];
    for (const r of rules) {
      for (let m = r.startMinute; m + r.slotMinutes <= r.endMinute; m += r.slotMinutes) {
        const s = atLocal(date, m);
        const e = atLocal(date, m + r.slotMinutes);
        if (s.getTime() <= now) continue;
        if (busy.some((b) => b.start < e && b.end > s)) continue;
        out.push({ start: s.toISOString(), end: e.toISOString(), doctorId, branchId, room: r.room?.number });
      }
    }
    return out.sort((a, b) => a.start.localeCompare(b.start));
  }

  /** Ближайшие дни, в которые есть свободное время (для простого режима) */
  async nearestDays(doctorId: string, branchId: string, from: string, days = 14) {
    const result: { date: string; count: number }[] = [];
    for (let i = 0; i < days; i++) {
      const d = addDays(from, i);
      const slots = await this.freeSlots(doctorId, branchId, d);
      if (slots.length) result.push({ date: d, count: slots.length });
    }
    return result;
  }
}
