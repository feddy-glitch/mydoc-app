import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '../auth/decorators.ts';
import { PrismaService } from './prisma.service.ts';

@ApiTags('health')
@Public()
@Controller('health')
export class HealthController {
  constructor(private prisma: PrismaService) {}

  @Get()
  async health() {
    const t = Date.now();
    await this.prisma.$queryRaw`SELECT 1`;
    return { ok: true, mode: process.env.MYDOC_MODE ?? 'demo', db: 'ok', dbLatencyMs: Date.now() - t, serverTime: new Date().toISOString() };
  }
}
