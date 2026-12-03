import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { AppModule } from './app.module.js';
import type { DatabaseConfig } from './config/database.config.js';

describe('AppModule', () => {
  let moduleRef: TestingModule;

  afterEach(async () => {
    if (moduleRef) {
      await moduleRef.close();
    }
  });

  it('compiles with ConfigModule and databaseConfig', async () => {
    moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(DataSource)
      .useValue({ isInitialized: true, destroy: vi.fn() })
      .compile();

    const configService = moduleRef.get(ConfigService);
    const dbConfig = configService.get<DatabaseConfig>('database');

    expect(dbConfig).toBeDefined();
    expect(dbConfig?.host).toBe('db');
    expect(dbConfig?.port).toBe(5432);
    expect(configService.get<number>('PORT')).toBe(3000);
  });
});
