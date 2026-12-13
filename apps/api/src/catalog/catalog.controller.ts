import { Controller, Get, NotFoundException, Param, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../auth/decorators.ts';
import { PrismaService } from '../common/prisma.service.ts';
import { today } from '../common/time.ts';
import { SlotsService } from './slots.service.ts';

/** Публичный справочник: клиники, филиалы, специальности, врачи, свободное время */
@ApiTags('catalog')
@Public()
@Controller('catalog')
export class CatalogController {
  constructor(private prisma: PrismaService, private slots: SlotsService) {}

  @Get('cities')
  async cities() {
    const rows = await this.prisma.clinic.findMany({ select: { city: true }, distinct: ['city'], orderBy: { city: 'asc' } });
    return rows.map((r) => r.city);
  }

  @Get('clinics')
  @ApiOperation({ summary: 'Клиники (фильтр по городу)' })
  clinics(@Query('city') city?: string) {
    return this.prisma.clinic.findMany({
      where: city ? { city } : {},
      include: { branches: { select: { id: true, name: true, address: true, phone: true, workHours: true, lat: true, lng: true, version: true } } },
      orderBy: { name: 'asc' },
    });
  }

  @Get('facilities')
  @ApiOperation({ summary: 'Справочник настоящих медучреждений города: адрес, телефон, маршрут. Онлайн-запись не подключена' })
  facilities(@Query('city') city?: string) {
    return this.prisma.facility.findMany({ where: city ? { city } : {}, orderBy: { name: 'asc' } });
  }

  @Get('branches/:id')
  async branch(@Param('id') id: string) {
    const b = await this.prisma.branch.findUnique({ where: { id }, include: { clinic: true } });
    if (!b) throw new NotFoundException();
    return b;
  }

  @Get('specialties')
  async specialties(@Query('branchId') branchId?: string) {
    return this.prisma.specialty.findMany({
      where: branchId ? { doctors: { some: { isActive: true, branches: { some: { branchId } } } } } : {},
      orderBy: { name: 'asc' },
    });
  }

  @Get('doctors')
  @ApiOperation({ summary: 'Поиск специалиста: по филиалу, специальности, ФИО' })
  doctors(@Query('branchId') branchId?: string, @Query('specialtyId') specialtyId?: string, @Query('q') q?: string, @Query('city') city?: string) {
    return this.prisma.doctor.findMany({
      where: {
        isActive: true,
        ...(specialtyId ? { specialtyId } : {}),
        ...(q ? { fullName: { contains: q, mode: 'insensitive' } } : {}),
        ...(branchId ? { branches: { some: { branchId } } } : {}),
        ...(city ? { branches: { some: { branch: { clinic: { city } } } } } : {}),
      },
      include: { specialty: true, branches: { include: { branch: { include: { clinic: { select: { id: true, name: true } } } } } } },
      orderBy: { rating: 'desc' },
    });
  }

  @Get('doctors/:id')
  async doctor(@Param('id') id: string) {
    const d = await this.prisma.doctor.findUnique({ where: { id }, include: { specialty: true, branches: { include: { branch: { include: { clinic: true } } } } } });
    if (!d) throw new NotFoundException();
    return d;
  }

  @Get('doctors/:id/schedule')
  @ApiOperation({ summary: 'Недельный график врача: день (1 = Пн), часы, филиал, кабинет' })
  doctorSchedule(@Param('id') id: string) {
    return this.prisma.scheduleRule.findMany({
      where: { doctorId: id, isActive: true },
      select: { id: true, weekday: true, startMinute: true, endMinute: true, branchId: true, branch: { select: { name: true, address: true } }, room: { select: { number: true } } },
      orderBy: [{ weekday: 'asc' }, { startMinute: 'asc' }],
    });
  }

  @Get('doctors/:id/slots')
  @ApiOperation({ summary: 'Свободное время врача в филиале на дату (YYYY-MM-DD, местное время)' })
  doctorSlots(@Param('id') id: string, @Query('branchId') branchId: string, @Query('date') date = today()) {
    return this.slots.freeSlots(id, branchId, date);
  }

  @Get('doctors/:id/days')
  @ApiOperation({ summary: 'Ближайшие дни со свободным временем' })
  doctorDays(@Param('id') id: string, @Query('branchId') branchId: string) {
    return this.slots.nearestDays(id, branchId, today());
  }

  @Get('protocols')
  protocols(@Query('q') q?: string, @Query('specialtyId') specialtyId?: string) {
    return this.prisma.clinicalProtocol.findMany({
      where: {
        ...(specialtyId ? { specialtyIds: { has: specialtyId } } : {}),
        ...(q ? { OR: [{ title: { contains: q, mode: 'insensitive' } }, { icd: { has: q.toUpperCase() } }] } : {}),
      },
      orderBy: { title: 'asc' },
    });
  }
}
