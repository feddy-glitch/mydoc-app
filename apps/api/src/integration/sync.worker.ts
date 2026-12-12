import { Inject, Injectable, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service.ts';
import { EventsService } from '../events/events.service.ts';
import { MYDOC_CONNECTOR, type MyDocConnector } from './mydoc-connector.ts';

const MAX_ATTEMPTS = 10;

/**
 * Обработчик исходящей очереди (transactional outbox).
 * Повторная отправка с экспоненциальной задержкой и контролем результата.
 */
@Injectable()
export class SyncWorker implements OnModuleInit, OnModuleDestroy {
  private timer?: NodeJS.Timeout;
  private busy = false;
  lastRunAt?: Date;

  constructor(private prisma: PrismaService, private events: EventsService, @Inject(MYDOC_CONNECTOR) private connector: MyDocConnector) {}

  onModuleInit() {
    this.timer = setInterval(() => this.tick().catch(() => undefined), 3000);
  }
  onModuleDestroy() {
    clearInterval(this.timer);
  }

  async enqueue(type: string, entityId: string, payload: object) {
    return this.prisma.integrationEvent.create({ data: { direction: 'outbound', type, entityId, payload: payload as any } });
  }

  async tick() {
    if (this.busy) return;
    this.busy = true;
    this.lastRunAt = new Date();
    try {
      const batch = await this.prisma.integrationEvent.findMany({
        where: { status: { in: ['PENDING', 'FAILED'] }, attempts: { lt: MAX_ATTEMPTS }, nextRetryAt: { lte: new Date() } },
        orderBy: { createdAt: 'asc' },
        take: 20,
      });
      for (const ev of batch) {
        await this.prisma.integrationEvent.update({ where: { id: ev.id }, data: { status: 'SENT', attempts: { increment: 1 } } });
        try {
          const fn =
            ev.type === 'appointment.push' ? this.connector.pushAppointment
            : ev.type === 'visit.push' ? this.connector.pushVisit
            : this.connector.pushAppointmentChange;
          await fn.call(this.connector, ev.payload as object);
          await this.prisma.integrationEvent.update({ where: { id: ev.id }, data: { status: 'CONFIRMED', lastError: null } });
          if (ev.type.startsWith('appointment')) {
            await this.prisma.appointment.updateMany({ where: { id: ev.entityId }, data: { syncStatus: 'CONFIRMED' } });
          }
        } catch (e) {
          const attempts = ev.attempts + 1;
          const backoffSec = Math.min(2 ** attempts, 300);
          await this.prisma.integrationEvent.update({
            where: { id: ev.id },
            data: { status: 'FAILED', lastError: (e as Error).message, nextRetryAt: new Date(Date.now() + backoffSec * 1000) },
          });
          if (ev.type.startsWith('appointment')) {
            await this.prisma.appointment.updateMany({ where: { id: ev.entityId }, data: { syncStatus: 'FAILED' } });
          }
        }
      }
      if (batch.length) this.events.emit('integration.updated', {}, { roles: ['ADMIN'] });
    } finally {
      this.busy = false;
    }
  }
}
