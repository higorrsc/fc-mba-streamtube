import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Test, TestingModule } from '@nestjs/testing';
import { ThrottlerStorage } from '@nestjs/throttler';
import { DataSource } from 'typeorm';
import { AppModule } from './app.module.js';
import type { AuthConfig } from './config/auth.config.js';
import type { DatabaseConfig } from './config/database.config.js';
import type { MailConfig } from './config/mail.config.js';

describe('AppModule', () => {
  let moduleRef: TestingModule;

  afterEach(async () => {
    if (moduleRef) {
      await moduleRef.close();
    }
  });

  it('compiles with ConfigModule, authConfig, mailConfig, EventEmitterModule, and ThrottlerModule', async () => {
    moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(DataSource)
      .useValue({
        isInitialized: true,
        options: { type: 'postgres' },
        entityMetadatas: [],
        getRepository: vi.fn().mockReturnValue({}),
        destroy: vi.fn(),
      })
      .compile();

    const configService = moduleRef.get(ConfigService);
    const dbConfig = configService.get<DatabaseConfig>('database');
    const authCfg = configService.get<AuthConfig>('auth');
    const mailCfg = configService.get<MailConfig>('mail');
    const eventEmitter = moduleRef.get(EventEmitter2);
    const throttlerStorage = moduleRef.get(ThrottlerStorage);

    expect(dbConfig).toBeDefined();
    expect(dbConfig?.host).toBe('db');
    expect(dbConfig?.port).toBe(5432);
    expect(authCfg).toBeDefined();
    expect(authCfg?.jwtAccessSecret).toBeTruthy();
    expect(authCfg?.frontendUrl).toBeTruthy();
    expect(mailCfg).toBeDefined();
    expect(mailCfg?.host).toBe('mailpit');
    expect(mailCfg?.port).toBe(1025);
    expect(eventEmitter).toBeInstanceOf(EventEmitter2);
    expect(throttlerStorage).toBeDefined();
    expect(configService.get<number>('PORT')).toBe(3000);
  });
});
