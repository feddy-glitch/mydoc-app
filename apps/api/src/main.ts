import 'dotenv/config';
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { writeFileSync } from 'node:fs';
import { AppModule } from './app.module.ts';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { logger: ['error', 'warn', 'log'] });
  app.setGlobalPrefix('api/v1');
  app.enableCors({ origin: process.env.CORS_ORIGINS ? process.env.CORS_ORIGINS.split(',') : true, exposedHeaders: ['Idempotent-Replay'] });
  app.enableShutdownHooks();

  const config = new DocumentBuilder()
    .setTitle('MyDoc Platform API')
    .setDescription(
      'API платформы MyDoc: мобильное приложение пациента, Web-панель врача и администратора. ' +
        `Режим: ${process.env.MYDOC_MODE === 'integration' ? 'Integration' : 'Demo (данные искусственные, внешние системы имитируются)'}.`,
    )
    .setVersion('0.1.0')
    .addBearerAuth()
    .build();
  const doc = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, doc);
  if (process.env.WRITE_OPENAPI) writeFileSync(process.env.WRITE_OPENAPI, JSON.stringify(doc, null, 2));

  const port = Number(process.env.PORT ?? 4000);
  await app.listen(port, '0.0.0.0');
  console.log(`MyDoc API: http://localhost:${port}/api/v1  ·  Swagger: http://localhost:${port}/api/docs`);
}
bootstrap();
