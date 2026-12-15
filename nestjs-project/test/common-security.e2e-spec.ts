import {
  Body,
  Controller,
  Get,
  type INestApplication,
  Post,
  ValidationPipe,
} from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { IsEmail } from 'class-validator';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { Public } from '../src/auth/decorators/public.decorator.js';

class TestPayloadDto {
  @IsEmail({}, { message: 'Must be a valid email address' })
  email!: string;
}

@Public()
@Controller('auth')
class TestAuthProbeController {
  @Post('probe-csrf')
  probeCsrf(@Body() body: TestPayloadDto) {
    return { ok: true, email: body.email };
  }

  @Post('probe-bodyless')
  probeBodyless() {
    return { ok: true };
  }

  @Get('probe-error')
  probeError() {
    throw new Error('Sensitive database details');
  }
}

describe('Common Security & Error Envelope (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [TestAuthProbeController],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('returns 400 VALIDATION_ERROR envelope on invalid DTO body', () => {
    return request(app.getHttpServer())
      .post('/auth/probe-csrf')
      .set('Content-Type', 'application/json')
      .send({ email: 'not-an-email' })
      .expect(400)
      .expect({
        statusCode: 400,
        error: 'VALIDATION_ERROR',
        message: ['Must be a valid email address'],
      });
  });

  it('returns 500 INTERNAL_SERVER_ERROR without leaking error details', () => {
    return request(app.getHttpServer())
      .get('/auth/probe-error')
      .expect(500)
      .expect({
        statusCode: 500,
        error: 'INTERNAL_SERVER_ERROR',
        message: 'Internal server error',
      });
  });

  it('rejects /auth/* POST with non-JSON Content-Type with 415 CSRF_CONTENT_TYPE_REQUIRED', () => {
    return request(app.getHttpServer())
      .post('/auth/probe-csrf')
      .set('Content-Type', 'application/x-www-form-urlencoded')
      .send('email=user@example.com')
      .expect(415)
      .expect({
        statusCode: 415,
        error: 'CSRF_CONTENT_TYPE_REQUIRED',
        message: 'Content-Type application/json is required',
      });
  });

  it('rejects bodyless /auth/* POST without Content-Type with 415', () => {
    return request(app.getHttpServer())
      .post('/auth/probe-bodyless')
      .expect(415)
      .expect({
        statusCode: 415,
        error: 'CSRF_CONTENT_TYPE_REQUIRED',
        message: 'Content-Type application/json is required',
      });
  });

  it('allows /auth/* POST when Content-Type is application/json', () => {
    return request(app.getHttpServer())
      .post('/auth/probe-bodyless')
      .set('Content-Type', 'application/json')
      .expect(201)
      .expect({ ok: true });
  });
});
