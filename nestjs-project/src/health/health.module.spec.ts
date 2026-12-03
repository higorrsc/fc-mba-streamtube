import { Test, TestingModule } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { HealthController } from './health.controller.js';
import { HealthModule } from './health.module.js';

describe('HealthModule', () => {
  let moduleRef: TestingModule;

  afterEach(async () => {
    if (moduleRef) {
      await moduleRef.close();
    }
  });

  it('compiles with TerminusModule and TypeOrmHealthIndicator', async () => {
    moduleRef = await Test.createTestingModule({
      imports: [HealthModule],
    })
      .overrideProvider(DataSource)
      .useValue({ isInitialized: true, query: vi.fn() })
      .compile();

    const controller = moduleRef.get(HealthController);
    expect(controller).toBeDefined();
  });
});
