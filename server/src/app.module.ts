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

const isDev = process.env.NODE_ENV !== 'production';

@Module({
  imports: [
    // Global config from .env
    ConfigModule.forRoot({ isGlobal: true, envFilePath: '.env' }),

    // SQLite database via TypeORM
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'better-sqlite3',
        database: config.get<string>('DATABASE_PATH', './data/chat.db'),
        entities: [join(__dirname, '**', '*.entity.{ts,js}')],
        synchronize: isDev, // only sync in development
        logging: false,
      }),
    }),

    // Rate limiting — 10 req/s short burst, 100 req/min sustained
    ThrottlerModule.forRoot([
      { name: 'short', ttl: 1000, limit: 10 },
      { name: 'long', ttl: 60000, limit: 100 },
    ]),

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
  providers: [
    // Apply rate limiting globally
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule {}
