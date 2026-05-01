import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { IoAdapter } from '@nestjs/platform-socket.io';
import helmet from 'helmet';
import * as fs from 'fs';
import * as path from 'path';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { ApiResponseInterceptor } from './common/interceptors/api-response.interceptor';
import { EnvironmentConfig } from './config/environment.config';

async function bootstrap(): Promise<void> {
  const logger = new Logger('Bootstrap');
  
  // Validate environment configuration
  const envErrors = EnvironmentConfig.validate();
  if (envErrors.length > 0) {
    logger.error(`Environment validation errors: ${envErrors.join(', ')}`);
    process.exit(1);
  }

  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);
  const nodeEnv = configService.get<string>('NODE_ENV', 'development');

  // Harden Express defaults for production deployments behind managed proxies.
  const expressApp = app.getHttpAdapter().getInstance();
  expressApp.disable('x-powered-by');
  if (nodeEnv === 'production') {
    expressApp.set('trust proxy', 1);
  }
  expressApp.get('/', (_req: any, res: any) => {
    res.status(200).json({
      service: 'rabit-api',
      status: 'ok',
      health: '/api/health',
    });
  });
  expressApp.head('/', (_req: any, res: any) => {
    res.status(200).end();
  });

  // Security headers with enterprise-grade settings
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: false,
      hsts: { maxAge: 31536000, includeSubDomains: true, preload: true },
      frameguard: { action: 'deny' },
      xssFilter: true,
      noSniff: true,
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    }),
  );

  // CORS with environment-based configuration
  const corsOrigin = configService.get<string>(
    'CORS_ORIGIN',
    'http://79.76.124.229,https://79.76.124.229,http://localhost:3000',
  );
  const configuredOrigins = corsOrigin
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  const isAllowedOrigin = (origin?: string): boolean => {
    if (!origin) return true; // Non-browser/server-to-server requests
    if (configuredOrigins.includes('*') || configuredOrigins.includes(origin)) return true;

    try {
      const host = new URL(origin).hostname;
      if (host === 'rabit.chat' || host.endsWith('.rabit.chat')) return true;
      if (nodeEnv !== 'production' && (host === 'localhost' || host === '127.0.0.1')) return true;
    } catch {
      return false;
    }

    return false;
  };

  app.enableCors({
    origin: (origin, callback) => {
      if (isAllowedOrigin(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error(`CORS blocked for origin: ${origin}`), false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    exposedHeaders: ['X-Request-Id', 'X-Response-Time'],
    maxAge: 3600,
  });

  // Global validation pipe — strips unknown fields & transforms types
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
      errorHttpStatusCode: 422, // Unprocessable Entity for validation errors
    }),
  );

  // Global error filter for standardized error responses
  app.useGlobalFilters(new HttpExceptionFilter());

  // Global interceptor for standardized API responses
  app.useGlobalInterceptors(new ApiResponseInterceptor());

  // All HTTP routes prefixed with /api
  app.setGlobalPrefix('api');

  // WebSocket adapter (Socket.IO) with enterprise settings
  app.useWebSocketAdapter(new IoAdapter(app));

  // Ensure upload directory exists
  const uploadDir = path.resolve(
    configService.get<string>('UPLOAD_DIR', './uploads'),
  );
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }

  // Ensure database directory exists
  const dbPath = configService.get<string>('DATABASE_PATH', './data/chat.db');
  const dbDir = path.dirname(path.resolve(dbPath));
  if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
  }

  const port = configService.get<number>('PORT', 3001);
  
  await app.listen(port, '0.0.0.0');
  logger.log(`🚀 Server running on http://localhost:${port}`);
  logger.log(`📊 Health check: http://localhost:${port}/api/health`);
  logger.log(`🔧 Environment: ${nodeEnv}`);
  logger.log(`📦 Version: ${EnvironmentConfig.APP_VERSION}`);
}

bootstrap().catch((err: any) => {
  const logger = new Logger('Bootstrap');
  logger.error('Failed to start server', err);
  process.exit(1);
});
