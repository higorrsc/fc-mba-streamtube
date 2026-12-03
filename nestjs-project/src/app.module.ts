import { join } from 'node:path';
import { Module } from '@nestjs/common';
import { ConfigModule, type ConfigType } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import databaseConfig from './config/database.config.js';
import { validationSchema } from './config/env.validation.js';
import { SnakeNamingStrategy } from './database/snake-naming.strategy.js';
import { HealthModule } from './health/health.module.js';

const migrationExt = import.meta.filename.endsWith('.ts') ? 'ts' : 'js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validationSchema,
      load: [databaseConfig],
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
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
