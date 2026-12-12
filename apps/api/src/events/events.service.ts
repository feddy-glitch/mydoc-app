import { Injectable } from '@nestjs/common';
import { Subject } from 'rxjs';
import type { AuthUser } from '../auth/auth.types.ts';

/**
 * Шина событий синхронизации.
 * В событии — только тип и идентификаторы, без медицинских данных:
 * клиент, получив событие, перезапрашивает данные через REST, где
 * срабатывает проверка прав. В проде — Redis Pub/Sub для нескольких инстансов.
 */
export interface SyncEvent {
  seq: number;
  type: string; // appointment.created | appointment.updated | slots.changed | visit.signed | lab.ready | prescription.created | branch.updated | delegation.updated | notification
  at: string;
  ids: Record<string, string | undefined>;
  audience: { userIds?: string[]; patientIds?: string[]; doctorIds?: string[]; roles?: string[]; all?: boolean };
}

@Injectable()
export class EventsService {
  private seq = 0;
  private buffer: SyncEvent[] = [];
  readonly stream = new Subject<SyncEvent>();

  emit(type: string, ids: SyncEvent['ids'], audience: SyncEvent['audience']) {
    const ev: SyncEvent = { seq: ++this.seq, type, at: new Date().toISOString(), ids, audience };
    this.buffer.push(ev);
    if (this.buffer.length > 1000) this.buffer.shift();
    this.stream.next(ev);
    return ev;
  }

  visibleTo(ev: SyncEvent, u: AuthUser, patientIdsForRelative: string[] = []): boolean {
    const a = ev.audience;
    if (a.all) return true;
    if (a.userIds?.includes(u.id)) return true;
    if (a.roles?.includes(u.role)) return true;
    if (u.patientId && a.patientIds?.includes(u.patientId)) return true;
    if (u.doctorId && a.doctorIds?.includes(u.doctorId)) return true;
    if (u.role === 'RELATIVE' && a.patientIds?.some((p) => patientIdsForRelative.includes(p))) return true;
    return false;
  }

  /** Резервная периодическая синхронизация: события после seq */
  since(seq: number, u: AuthUser, rel: string[] = []) {
    const events = this.buffer.filter((e) => e.seq > seq && this.visibleTo(e, u, rel));
    return { events: events.map(({ audience, ...e }) => e), lastSeq: this.seq, serverTime: new Date().toISOString() };
  }
}
