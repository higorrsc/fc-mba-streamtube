import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module.js';

interface MailpitListResponse {
  messages: Array<{ ID: string; To: Array<{ Address: string }> }>;
}

interface MailpitDetailResponse {
  HTML: string;
}

describe('Auth Registration & Confirmation (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  const mailpitBaseUrl = `http://${process.env.MAIL_HOST ?? 'mailpit'}:8025/api/v1`;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.use(cookieParser());
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
      }),
    );
    await app.init();

    dataSource = app.get(DataSource);
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  beforeEach(async () => {
    await dataSource.query('DELETE FROM "user_tokens"');
    await dataSource.query('DELETE FROM "channels"');
    await dataSource.query('DELETE FROM "users"');
    await fetch(`${mailpitBaseUrl}/messages`, { method: 'DELETE' });
  });

  async function waitForMailpitToken(expectedEmail: string): Promise<string> {
    for (let i = 0; i < 20; i++) {
      const listRes = await fetch(`${mailpitBaseUrl}/messages`);
      const list = (await listRes.json()) as MailpitListResponse;
      const match = list.messages.find(
        (m) => m.To[0]?.Address === expectedEmail,
      );
      if (match) {
        const detailRes = await fetch(`${mailpitBaseUrl}/message/${match.ID}`);
        const detail = (await detailRes.json()) as MailpitDetailResponse;
        const tokenMatch = detail.HTML.match(
          /confirm-account\?token=([^"<\s&]+)/,
        );
        if (tokenMatch?.[1]) {
          return decodeURIComponent(tokenMatch[1]);
        }
      }
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    throw new Error(`Timed out waiting for Mailpit email to ${expectedEmail}`);
  }

  it('registers, delivers Mailpit confirmation link, confirms account, and handles duplicate/used tokens', async () => {
    const registerRes = await request(app.getHttpServer())
      .post('/auth/register')
      .set('Content-Type', 'application/json')
      .send({
        email: 'João.Silva+test@gmail.com',
        password: 'StrongPassword123!',
      })
      .expect(201);

    expect(registerRes.body).toEqual({
      id: expect.any(String),
      email: 'joão.silva+test@gmail.com',
      channel: {
        id: expect.any(String),
        handle: 'joao.silva',
        name: 'joao.silva',
      },
    });

    // Duplicate email (case variant) -> 409 EMAIL_ALREADY_EXISTS
    await request(app.getHttpServer())
      .post('/auth/register')
      .set('Content-Type', 'application/json')
      .send({
        email: 'JOÃO.SILVA+TEST@GMAIL.COM',
        password: 'StrongPassword123!',
      })
      .expect(409)
      .expect({
        statusCode: 409,
        error: 'EMAIL_ALREADY_EXISTS',
        message: 'Email is already registered',
      });

    const token = await waitForMailpitToken('joão.silva+test@gmail.com');

    // Confirm account -> 204
    await request(app.getHttpServer())
      .post('/auth/confirmations')
      .set('Content-Type', 'application/json')
      .send({ token })
      .expect(204);

    // Reusing token after confirmation -> 409 EMAIL_ALREADY_CONFIRMED
    await request(app.getHttpServer())
      .post('/auth/confirmations')
      .set('Content-Type', 'application/json')
      .send({ token })
      .expect(409)
      .expect({
        statusCode: 409,
        error: 'EMAIL_ALREADY_CONFIRMED',
        message: 'Email is already confirmed',
      });
  });

  it('returns 400 VALIDATION_ERROR on invalid register DTO and 400 INVALID_CONFIRMATION_TOKEN on unknown token', async () => {
    await request(app.getHttpServer())
      .post('/auth/register')
      .set('Content-Type', 'application/json')
      .send({ email: 'bad-email', password: 'short' })
      .expect(400)
      .expect((res) => {
        expect(res.body.error).toBe('VALIDATION_ERROR');
      });

    await request(app.getHttpServer())
      .post('/auth/confirmations')
      .set('Content-Type', 'application/json')
      .send({ token: 'non-existent-token' })
      .expect(400)
      .expect({
        statusCode: 400,
        error: 'INVALID_CONFIRMATION_TOKEN',
        message: 'Invalid or expired confirmation token',
      });
  });

  it('resends confirmation email (204) and invalidates previous token', async () => {
    await request(app.getHttpServer())
      .post('/auth/register')
      .set('Content-Type', 'application/json')
      .send({
        email: 'resend@example.com',
        password: 'StrongPassword123!',
      })
      .expect(201);

    const firstToken = await waitForMailpitToken('resend@example.com');
    await fetch(`${mailpitBaseUrl}/messages`, { method: 'DELETE' });

    await request(app.getHttpServer())
      .post('/auth/confirmations/resend')
      .set('Content-Type', 'application/json')
      .send({ email: 'resend@example.com' })
      .expect(204);

    const secondToken = await waitForMailpitToken('resend@example.com');
    expect(secondToken).not.toBe(firstToken);

    // Old token is now unusable
    await request(app.getHttpServer())
      .post('/auth/confirmations')
      .set('Content-Type', 'application/json')
      .send({ token: firstToken })
      .expect(400);

    // New token works
    await request(app.getHttpServer())
      .post('/auth/confirmations')
      .set('Content-Type', 'application/json')
      .send({ token: secondToken })
      .expect(204);

    // Unknown email resend still returns 204
    await request(app.getHttpServer())
      .post('/auth/confirmations/resend')
      .set('Content-Type', 'application/json')
      .send({ email: 'nobody@example.com' })
      .expect(204);
  });
});
