import { Controller, Get, Query, Sse, type MessageEvent } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { filter, interval, map, merge, type Observable } from 'rxjs';
import type { AuthUser } from '../auth/auth.types.ts';
import { CurrentUser } from '../auth/decorators.ts';
import { AccessService } from '../common/access.service.ts';
import { EventsService } from './events.service.ts';

@ApiTags('sync')
@ApiBearerAuth()
@Controller('sync')
export class EventsController {
  constructor(private events: EventsService, private access: AccessService) {}

  @Sse('events')
  @ApiOperation({ summary: 'Server-Sent Events: оперативные обновления (токен можно передать ?access_token=)' })
  async stream(@CurrentUser() u: AuthUser): Promise<Observable<MessageEvent>> {
    const rel = await this.access.relativePatientIds(u);
    const heartbeat = interval(20000).pipe(map(() => ({ type: 'ping', data: { at: new Date().toISOString() } }) as MessageEvent));
    const evs = this.events.stream.pipe(
      filter((e) => this.events.visibleTo(e, u, rel)),
      map(({ audience, ...e }) => ({ id: String(e.seq), type: 'sync', data: e }) as MessageEvent),
    );
    return merge(evs, heartbeat);
  }

  @Get('changes')
  @ApiOperation({ summary: 'Резервный механизм: изменения после указанного seq (периодический опрос)' })
  async changes(@CurrentUser() u: AuthUser, @Query('since') since = '0') {
    return this.events.since(Number(since) || 0, u, await this.access.relativePatientIds(u));
  }
}
