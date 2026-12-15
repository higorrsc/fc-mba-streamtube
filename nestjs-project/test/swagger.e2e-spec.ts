import { type INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test, type TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { type App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { validationSchema } from '../src/config/env.validation.js';
import { isSwaggerEnabled, setupSwagger } from '../src/config/swagger.config.js';

describe('Swagger OpenAPI exposure (e2e)', () => {
  let app: INestApplication<App>;

  async function bootApp(nodeEnv: string, swaggerEnabled?: string) {
    const rawEnv: Record<string, string | undefined> = {
      ...process.env,
      NODE_ENV: nodeEnv,
      DB_NAME: process.env.DB_NAME ?? 'streamtube_test',
      JWT_ACCESS_SECRET:
        process.env.JWT_ACCESS_SECRET ?? 'test-jwt-access-secret-streamtube',
      FRONTEND_URL: process.env.FRONTEND_URL ?? 'http://localhost:3001',
      MAIL_HOST: process.env.MAIL_HOST ?? 'mailpit',
      DB_HOST: process.env.DB_HOST ?? 'db',
      DB_USER: process.env.DB_USER ?? 'streamtube',
      DB_PASSWORD: process.env.DB_PASSWORD ?? 'streamtube',
    };
    if (swaggerEnabled === undefined) {
      delete rawEnv.SWAGGER_ENABLED;
    } else {
      rawEnv.SWAGGER_ENABLED = swaggerEnabled;
    }

    const validatedEnv = validationSchema.parse(rawEnv);

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(ConfigService)
      .useValue(new ConfigService(validatedEnv))
      .compile();

    app = moduleFixture.createNestApplication();
    const configService = app.get(ConfigService);
    if (
      isSwaggerEnabled(configService.get<boolean | string>('SWAGGER_ENABLED'))
    ) {
      setupSwagger(app);
    }
    await app.init();
  }

  afterEach(async () => {
    if (app) {
      await app.close();
    }
  });

  it('serves Swagger UI and OpenAPI JSON when NODE_ENV is not production', async () => {
    await bootApp('test');

    const docsRes = await request(app.getHttpServer()).get('/docs').expect(200);
    expect(docsRes.headers['content-type']).toContain('text/html');

    const jsonRes = await request(app.getHttpServer())
      .get('/docs-json')
      .expect(200);
    expect(jsonRes.headers['content-type']).toContain('application/json');
    expect(jsonRes.body).toHaveProperty('openapi');
    expect(jsonRes.body).toHaveProperty('paths');
  });

  it('returns 404 for /docs and /docs-json when NODE_ENV=production and SWAGGER_ENABLED is unset', async () => {
    await bootApp('production');

    await request(app.getHttpServer()).get('/docs').expect(404);
    await request(app.getHttpServer()).get('/docs-json').expect(404);
  });

  it('returns 404 for /docs and /docs-json when NODE_ENV=production and SWAGGER_ENABLED=false', async () => {
    await bootApp('production', 'false');

    await request(app.getHttpServer()).get('/docs').expect(404);
    await request(app.getHttpServer()).get('/docs-json').expect(404);
  });

  it('serves /docs and /docs-json when NODE_ENV=production and SWAGGER_ENABLED=true', async () => {
    await bootApp('production', 'true');

    await request(app.getHttpServer()).get('/docs').expect(200);
    const jsonRes = await request(app.getHttpServer())
      .get('/docs-json')
      .expect(200);
    expect(jsonRes.body).toHaveProperty('openapi');
  });
});
