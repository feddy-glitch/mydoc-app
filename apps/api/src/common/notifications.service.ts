import { Injectable } from '@nestjs/common';
import { EventsService } from '../events/events.service.ts';
import { PrismaService } from './prisma.service.ts';

/**
 * Уведомления. В тексте нет диагнозов, анализов и названий препаратов:
 * push может отображаться на заблокированном экране.
 */
@Injectable()
export class NotificationsService {
  constructor(private prisma: PrismaService, private events: EventsService) {}

  async send(userId: string, title: string, body: string, link?: string) {
    const n = await this.prisma.notification.create({ data: { userId, title, body, link } });
    this.events.emit('notification', { notificationId: n.id }, { userIds: [userId] });
    return n;
  }
}
