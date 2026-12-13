import { Module } from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { AdminController } from './admin/admin.controller.ts';
import { AppointmentsController } from './appointments/appointments.controller.ts';
import { AppointmentsService } from './appointments/appointments.service.ts';
import { AuthController } from './auth/auth.controller.ts';
import { AuthGuard } from './auth/auth.guard.ts';
import { AuthService } from './auth/auth.service.ts';
import { CatalogController } from './catalog/catalog.controller.ts';
import { FollowsService } from './catalog/follows.service.ts';
import { SlotsService } from './catalog/slots.service.ts';
import { ClinicalController } from './clinical/clinical.controller.ts';
import { ClinicalService } from './clinical/clinical.service.ts';
import { AccessService } from './common/access.service.ts';
import { AuditService } from './common/audit.service.ts';
import { HealthController } from './common/health.controller.ts';
import { IdempotencyInterceptor } from './common/idempotency.interceptor.ts';
import { NotificationsService } from './common/notifications.service.ts';
import { PrismaService } from './common/prisma.service.ts';
import { DelegationsController } from './delegations/delegations.controller.ts';
import { DemoController } from './demo/demo.controller.ts';
import { DoctorController } from './doctor/doctor.controller.ts';
import { EventsController } from './events/events.controller.ts';
import { EventsService } from './events/events.service.ts';
import { MyDocApi } from './integration/mydoc-api.ts';
import { MyDocCatalogController } from './integration/mydoc-catalog.controller.ts';
import { HttpMyDocConnector } from './integration/http-mydoc.connector.ts';
import { MockMyDocConnector } from './integration/mock-mydoc.connector.ts';
import { MYDOC_CONNECTOR } from './integration/mydoc-connector.ts';
import { SyncWorker } from './integration/sync.worker.ts';
import { MeController } from './patients/me.controller.ts';

@Module({
  controllers: [
    HealthController, AuthController, CatalogController, AppointmentsController, ClinicalController,
    DelegationsController, MeController, DoctorController, AdminController, EventsController, DemoController, MyDocCatalogController,
  ],
  providers: [
    PrismaService, AuditService, AccessService, EventsService, NotificationsService, AuthService,
    SlotsService, FollowsService, AppointmentsService, ClinicalService, SyncWorker, MyDocApi,
    {
      provide: MYDOC_CONNECTOR,
      // Demo Mode ↔ Integration Mode переключается переменной MYDOC_MODE
      inject: [MyDocApi],
      useFactory: (api: MyDocApi) => (process.env.MYDOC_MODE === 'integration' ? new HttpMyDocConnector(api) : new MockMyDocConnector()),
    },
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_INTERCEPTOR, useClass: IdempotencyInterceptor },
  ],
})
export class AppModule {}
