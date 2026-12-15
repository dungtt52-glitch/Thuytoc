import 'dotenv/config';
import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { RealtimeService } from './modules/realtime/realtime.service';
import {
  GlobalExceptionFilter,
  ResponseTransformInterceptor,
} from './common/http.filters';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.use(helmet());
  app.use(cookieParser());
  const rawCors = process.env.CORS_ORIGIN || 'http://localhost:5173';
  const corsOrigins = rawCors
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  app.enableCors({
    origin: corsOrigins.includes('*') ? true : corsOrigins,
    credentials: true,
  });

  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalInterceptors(new ResponseTransformInterceptor());
  app.useGlobalFilters(new GlobalExceptionFilter());

  app.enableShutdownHooks();
  const port = Number(process.env.PORT || process.env.API_PORT || 3001);
  await app.listen(port, '0.0.0.0');
  app.get(RealtimeService).attachToHttpServer(app.getHttpServer());
  console.log(`🌊 THỦY TỘC API (NestJS + PostgreSQL + WebSocket /ws) listening on http://localhost:${port}/api/v1`);
}

bootstrap();
