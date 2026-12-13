import { Controller, Get, ParseIntPipe, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { MyDocApi } from './mydoc-api.ts';

/** Каталог действующей системы MyDoc: только чтение, только для вошедших пользователей */
@ApiTags('mydoc')
@ApiBearerAuth()
@Controller('mydoc')
export class MyDocCatalogController {
  constructor(private api: MyDocApi) {}

  @Get('status')
  @ApiOperation({ summary: 'Подключён ли каталог MyDoc (задан ли токен)' })
  status() {
    return { enabled: this.api.enabled };
  }

  @Get('branches')
  @ApiOperation({ summary: 'Филиалы MyDoc' })
  branches() {
    return this.api.branches();
  }

  @Get('services')
  @ApiOperation({ summary: 'Услуги MyDoc, на которые есть свободное время' })
  services(@Query('branch', ParseIntPipe) branch: number) {
    return this.api.services(branch);
  }

  @Get('staff')
  @ApiOperation({ summary: 'Врачи MyDoc, оказывающие услугу' })
  staff(@Query('branch', ParseIntPipe) branch: number, @Query('service', ParseIntPipe) service: number) {
    return this.api.staff(branch, service);
  }

  @Get('day')
  @ApiOperation({ summary: 'Свободные окна врача MyDoc на день (без date — первый доступный)' })
  @ApiQuery({ name: 'date', required: false })
  day(@Query('branch', ParseIntPipe) branch: number, @Query('service', ParseIntPipe) service: number, @Query('staff', ParseIntPipe) staff: number, @Query('date') date?: string) {
    return this.api.day(branch, service, staff, date || undefined);
  }
}
