import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module.js';
import { AUTH_COOKIES } from '../src/auth/auth.constants.js';
import { PasswordService } from '../src/auth/services/password.service.js';
import { Channel } from '../src/channels/entities/channel.entity.js';
import { User } from '../src/users/entities/user.entity.js';

interface MailpitListResponse {
  messages: Array<{ ID: string; To: Array<{ Address: string }> }>;
}

interface MailpitDetailResponse {
  HTML: string;
}

function extractCookiePair(
  setCookieHeaders: string[] | string | undefined,
  name: string,
): string {
  const list = Array.isArray(setCookieHeaders)
    ? setCookieHeaders
    : setCookieHeaders
      ? [setCookieHeaders]
      : [];
  const prefix = `${name}=`;
  const found = list.find((cookie) => cookie.startsWith(prefix));
  return found ? (found.split(';')[0] ?? '') : '';
}

describe('Auth Password Reset (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let passwordService: PasswordService;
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
    passwordService = app.get(PasswordService);
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  beforeEach(async () => {
    await dataSource.query('DELETE FROM "refresh_tokens"');
    await dataSource.query('DELETE FROM "user_tokens"');
    await dataSource.query('DELETE FROM "channels"');
    await dataSource.query('DELETE FROM "users"');
    await fetch(`${mailpitBaseUrl}/messages`, { method: 'DELETE' });
  });

  async function seedConfirmedUser(email: string, password: string) {
    const userRepo = dataSource.getRepository(User);
    const channelRepo = dataSource.getRepository(Channel);
    const user = await userRepo.save(
      userRepo.create({
        email,
        passwordHash: await passwordService.hash(password),
        isConfirmed: true,
      }),
    );
    await channelRepo.save(
      channelRepo.create({
        userId: user.id,
        handle: email.split('@')[0],
        name: email.split('@')[0],
      }),
    );
    return user;
  }

  async function waitForResetToken(expectedEmail: string): Promise<string> {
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
          /reset-password\?token=([^"<\s&]+)/,
        );
        if (tokenMatch?.[1]) {
          return decodeURIComponent(tokenMatch[1]);
        }
      }
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    throw new Error(`Timed out waiting for reset email to ${expectedEmail}`);
  }

  it('requests reset (204), extracts Mailpit token, confirms reset (204), revokes refresh, and allows login with new password', async () => {
    await seedConfirmedUser('reset@example.com', 'OldPassword123!');

    const loginRes = await request(app.getHttpServer())
      .post('/auth/login')
      .set('Content-Type', 'application/json')
      .send({ email: 'reset@example.com', password: 'OldPassword123!' })
      .expect(200);
    const oldRefreshCookie = extractCookiePair(
      loginRes.headers['set-cookie'],
      AUTH_COOKIES.REFRESH_TOKEN,
    );

    // Unknown email still returns 204 without sending email
    await request(app.getHttpServer())
      .post('/auth/password-resets')
      .set('Content-Type', 'application/json')
      .send({ email: 'missing@example.com' })
      .expect(204);

    // Request reset for confirmed user -> 204 + Mailpit email
    await request(app.getHttpServer())
      .post('/auth/password-resets')
      .set('Content-Type', 'application/json')
      .send({ email: 'reset@example.com' })
      .expect(204);

    const resetToken = await waitForResetToken('reset@example.com');

    // Confirm reset -> 204
    await request(app.getHttpServer())
      .post('/auth/password-resets/confirm')
      .set('Content-Type', 'application/json')
      .send({ token: resetToken, password: 'NewPassword123!' })
      .expect(204);

    // Reusing reset token -> 400 INVALID_RESET_TOKEN
    await request(app.getHttpServer())
      .post('/auth/password-resets/confirm')
      .set('Content-Type', 'application/json')
      .send({ token: resetToken, password: 'AnotherPassword123!' })
      .expect(400)
      .expect({
        statusCode: 400,
        error: 'INVALID_RESET_TOKEN',
        message: 'Invalid or expired password reset token',
      });

    // Old refresh token is rejected
    await request(app.getHttpServer())
      .post('/auth/refresh')
      .set('Content-Type', 'application/json')
      .set('Cookie', oldRefreshCookie)
      .expect(401);

    // Old password login fails
    await request(app.getHttpServer())
      .post('/auth/login')
      .set('Content-Type', 'application/json')
      .send({ email: 'reset@example.com', password: 'OldPassword123!' })
      .expect(401);

    // New password login succeeds
    await request(app.getHttpServer())
      .post('/auth/login')
      .set('Content-Type', 'application/json')
      .send({ email: 'reset@example.com', password: 'NewPassword123!' })
      .expect(200);
  });
});
