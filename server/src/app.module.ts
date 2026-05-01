import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { ServeStaticModule } from '@nestjs/serve-static';
import { APP_GUARD } from '@nestjs/core';
import { join } from 'path';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { ChatModule } from './chat/chat.module';
import { ChannelsModule } from './channels/channels.module';
import { ServersModule } from './servers/servers.module';
import { NotificationsModule } from './notifications/notifications.module';
import { FilesModule } from './files/files.module';
import { DebugModule } from './debug/debug.module';
import { FriendsModule } from './friends/friends.module';
import { StreamModule } from './stream/stream.module';
import { HealthController } from './health/health.controller';
import { EnvironmentConfig } from './config/environment.config';

const isDev = process.env.NODE_ENV !== 'production';
const logSqlQueries = process.env.LOG_SQL_QUERIES === 'true';

function resolveDatabaseSync(config: ConfigService): boolean {
  const raw = config.get<string>('DATABASE_SYNC');
  if (typeof raw === 'string') {
    return raw.toLowerCase() === 'true';
  }
  return isDev;
}

@Module({
  imports: [
    // Global config from .env
    ConfigModule.forRoot({ 
      isGlobal: true, 
      envFilePath: ['.env', '../.env'],
      validate: (env: Record<string, unknown>) => {
        const errors = EnvironmentConfig.validate();
        if (errors.length > 0) {
          throw new Error(`Config validation errors: ${errors.join(', ')}`);
        }
        return env;
      },
    }),

    // SQLite database via TypeORM
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const synchronize = resolveDatabaseSync(config);
        return {
          type: 'better-sqlite3',
          database: config.get<string>('DATABASE_PATH', './data/chat.db'),
          entities: [join(__dirname, '**', '*.entity.{ts,js}')],
          synchronize,
          logging: logSqlQueries ? ['query', 'error'] : ['error'],
          subscribers: [],
          migrations: [],
        };
      },
    }),

    // Rate limiting — configurable from environment
    ThrottlerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => [
        {
          name: 'short',
          ttl: config.get<number>('RATE_LIMIT_SHORT_TTL', 1000),
          limit: config.get<number>('RATE_LIMIT_SHORT_LIMIT', 10),
        },
        {
          name: 'long',
          ttl: config.get<number>('RATE_LIMIT_LONG_TTL', 60000),
          limit: config.get<number>('RATE_LIMIT_LONG_LIMIT', 100),
        },
      ],
    }),

    // Serve uploaded files statically
    ServeStaticModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => [
        {
          rootPath: join(
            process.cwd(),
            config.get<string>('UPLOAD_DIR', './uploads'),
          ),
          serveRoot: '/uploads',
        },
      ],
    }),

    AuthModule,
    UsersModule,
    ChannelsModule,
    ServersModule,
    ChatModule,
    NotificationsModule,
    FilesModule,
    ...(isDev ? [DebugModule] : []),
    FriendsModule,
    StreamModule,
  ],
  controllers: [HealthController],
  providers: [
    // Apply rate limiting globally if enabled
    ...(EnvironmentConfig.FEATURE_RATE_LIMITING
      ? [{ provide: APP_GUARD, useClass: ThrottlerGuard }]
      : []),
  ],
})
export class AppModule {}
