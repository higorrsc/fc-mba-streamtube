import { join } from 'node:path';
import {
  type MiddlewareConsumer,
  Module,
  type NestModule,
} from '@nestjs/common';
import { ConfigModule, ConfigService, type ConfigType } from '@nestjs/config';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AuthModule } from './auth/auth.module.js';
import { JwtAuthGuard } from './auth/guards/jwt-auth.guard.js';
import { ChannelsModule } from './channels/channels.module.js';
import { DomainExceptionFilter } from './common/filters/domain-exception.filter.js';
import { RequireJsonContentTypeMiddleware } from './common/middleware/require-json-content-type.middleware.js';
import authConfig from './config/auth.config.js';
import databaseConfig from './config/database.config.js';
import { validationSchema } from './config/env.validation.js';
import mailConfig from './config/mail.config.js';
import { SnakeNamingStrategy } from './database/snake-naming.strategy.js';
import { HealthModule } from './health/health.module.js';
import { MailModule } from './mail/mail.module.js';
import { UsersModule } from './users/users.module.js';

const migrationExt = import.meta.filename.endsWith('.ts') ? 'ts' : 'js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath:
        process.env.NODE_ENV === 'test' ? ['.env.test', '.env'] : ['.env'],
      validate: (config) => validationSchema.parse(config),
      load: [databaseConfig, authConfig, mailConfig],
    }),
    EventEmitterModule.forRoot(),
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const enabled = config.get<boolean>('THROTTLE_ENABLED', true);
        const ttl = config.get<number>('THROTTLE_TTL_MS', 60000);
        const limit = config.get<number>('THROTTLE_LIMIT', 60);

        return {
          throttlers: [
            {
              ttl,
              limit,
              skipIf: () => !enabled,
            },
          ],
        };
      },
    }),
    TypeOrmModule.forRootAsync({
      inject: [databaseConfig.KEY],
      useFactory: (db: ConfigType<typeof databaseConfig>) => ({
        type: 'postgres',
        host: db.host,
        port: db.port,
        username: db.username,
        password: db.password,
        database: db.name,
        schema: db.schema,
        autoLoadEntities: true,
        synchronize: false,
        migrationsRun: true,
        migrations: [
          join(import.meta.dirname, `database/migrations/*.${migrationExt}`),
        ],
        namingStrategy: new SnakeNamingStrategy(),
      }),
    }),
    HealthModule,
    MailModule,
    UsersModule,
    ChannelsModule,
    AuthModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_FILTER,
      useClass: DomainExceptionFilter,
    },
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(RequireJsonContentTypeMiddleware).forRoutes('auth/*splat');
  }
}
