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

function extractCookie(setCookieHeaders: string[] | string | undefined, name: string): string | undefined {
  const list = Array.isArray(setCookieHeaders)
    ? setCookieHeaders
    : setCookieHeaders
      ? [setCookieHeaders]
      : [];
  const prefix = `${name}=`;
  return list.find((cookie) => cookie.startsWith(prefix));
}

function cookiePair(setCookieHeader: string): string {
  return setCookieHeader.split(';')[0] ?? '';
}

describe('Auth Session — Login, Refresh, Logout & Throttling (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let passwordService: PasswordService;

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
    await dataSource.query('DELETE FROM "channels"');
    await dataSource.query('DELETE FROM "users"');
  });

  async function seedUser(email: string, password: string, isConfirmed: boolean) {
    const userRepo = dataSource.getRepository(User);
    const channelRepo = dataSource.getRepository(Channel);
    const user = await userRepo.save(
      userRepo.create({
        email,
        passwordHash: await passwordService.hash(password),
        isConfirmed,
      }),
    );
    const channel = await channelRepo.save(
      channelRepo.create({
        userId: user.id,
        handle: email.split('@')[0],
        name: email.split('@')[0],
      }),
    );
    return { user, channel };
  }

  it('logs in confirmed user (200 + httpOnly cookies) and rejects unconfirmed (403) / invalid (401)', async () => {
    await seedUser('unconfirmed@example.com', 'StrongPass123!', false);
    const { user, channel } = await seedUser(
      'confirmed@example.com',
      'StrongPass123!',
      true,
    );

    // Wrong password on unconfirmed user -> 401 INVALID_CREDENTIALS (not 403)
    await request(app.getHttpServer())
      .post('/auth/login')
      .set('Content-Type', 'application/json')
      .send({ email: 'unconfirmed@example.com', password: 'WrongPassword' })
      .expect(401)
      .expect({
        statusCode: 401,
        error: 'INVALID_CREDENTIALS',
        message: 'Invalid email or password',
      });

    // Valid password on unconfirmed user -> 403 ACCOUNT_NOT_CONFIRMED
    await request(app.getHttpServer())
      .post('/auth/login')
      .set('Content-Type', 'application/json')
      .send({ email: 'unconfirmed@example.com', password: 'StrongPass123!' })
      .expect(403)
      .expect({
        statusCode: 403,
        error: 'ACCOUNT_NOT_CONFIRMED',
        message: 'Account email has not been confirmed',
      });

    // Confirmed user -> 200 + cookies
    const res = await request(app.getHttpServer())
      .post('/auth/login')
      .set('Content-Type', 'application/json')
      .send({ email: 'confirmed@example.com', password: 'StrongPass123!' })
      .expect(200);

    expect(res.body).toEqual({
      id: user.id,
      email: user.email,
      channel: { id: channel.id, handle: channel.handle, name: channel.name },
    });

    const setCookies = res.headers['set-cookie'];
    const accessCookie = extractCookie(setCookies, AUTH_COOKIES.ACCESS_TOKEN);
    const refreshCookie = extractCookie(setCookies, AUTH_COOKIES.REFRESH_TOKEN);
    expect(accessCookie).toContain('HttpOnly');
    expect(accessCookie).toContain('Path=/');
    expect(accessCookie).toContain('SameSite=Lax');
    expect(refreshCookie).toContain('HttpOnly');
    expect(refreshCookie).toContain('Path=/auth');
    expect(refreshCookie).toContain('SameSite=Lax');

    // Use access_token cookie on GET /auth/me
    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', cookiePair(accessCookie!))
      .expect(200);
  });

  it('rotates refresh tokens (204), detects reuse (401 + clears cookies), and logs out (204)', async () => {
    await seedUser('session@example.com', 'StrongPass123!', true);

    const loginRes = await request(app.getHttpServer())
      .post('/auth/login')
      .set('Content-Type', 'application/json')
      .send({ email: 'session@example.com', password: 'StrongPass123!' })
      .expect(200);

    const refresh1 = extractCookie(
      loginRes.headers['set-cookie'],
      AUTH_COOKIES.REFRESH_TOKEN,
    )!;

    // Missing cookie -> 401 INVALID_REFRESH_TOKEN
    await request(app.getHttpServer())
      .post('/auth/refresh')
      .set('Content-Type', 'application/json')
      .expect(401)
      .expect({
        statusCode: 401,
        error: 'INVALID_REFRESH_TOKEN',
        message: 'Invalid or expired refresh token',
      });

    // Valid refresh -> 204 + rotated cookies
    const refreshRes = await request(app.getHttpServer())
      .post('/auth/refresh')
      .set('Content-Type', 'application/json')
      .set('Cookie', cookiePair(refresh1))
      .expect(204);

    const refresh2 = extractCookie(
      refreshRes.headers['set-cookie'],
      AUTH_COOKIES.REFRESH_TOKEN,
    )!;
    expect(cookiePair(refresh2)).not.toBe(cookiePair(refresh1));

    // Reusing refresh1 -> 401 TOKEN_REUSE_DETECTED + clears cookies
    const reuseRes = await request(app.getHttpServer())
      .post('/auth/refresh')
      .set('Content-Type', 'application/json')
      .set('Cookie', cookiePair(refresh1))
      .expect(401);

    expect(reuseRes.body).toEqual({
      statusCode: 401,
      error: 'TOKEN_REUSE_DETECTED',
      message: 'Refresh token reuse detected; session revoked',
    });
    expect(
      extractCookie(reuseRes.headers['set-cookie'], AUTH_COOKIES.ACCESS_TOKEN),
    ).toContain('Expires=Thu, 01 Jan 1970');

    // Login again and logout -> 204 + revokes family
    const login2 = await request(app.getHttpServer())
      .post('/auth/login')
      .set('Content-Type', 'application/json')
      .send({ email: 'session@example.com', password: 'StrongPass123!' })
      .expect(200);
    const refresh3 = extractCookie(
      login2.headers['set-cookie'],
      AUTH_COOKIES.REFRESH_TOKEN,
    )!;

    const logoutRes = await request(app.getHttpServer())
      .post('/auth/logout')
      .set('Content-Type', 'application/json')
      .set('Cookie', cookiePair(refresh3))
      .expect(204);

    expect(
      extractCookie(logoutRes.headers['set-cookie'], AUTH_COOKIES.REFRESH_TOKEN),
    ).toContain('Expires=Thu, 01 Jan 1970');

    // Revoked refresh3 cannot be used
    await request(app.getHttpServer())
      .post('/auth/refresh')
      .set('Content-Type', 'application/json')
      .set('Cookie', cookiePair(refresh3))
      .expect(401);
  });

  it('enforces @Throttle 5/60s on POST /auth/login returning 429 RATE_LIMIT_EXCEEDED when enabled', async () => {
    const prevThrottle = process.env.THROTTLE_ENABLED;
    process.env.THROTTLE_ENABLED = 'true';

    let throttledApp: INestApplication<App> | undefined;
    try {
      const mod = await Test.createTestingModule({
        imports: [AppModule],
      }).compile();
      throttledApp = mod.createNestApplication();
      throttledApp.use(cookieParser());
      throttledApp.useGlobalPipes(
        new ValidationPipe({ whitelist: true, transform: true }),
      );
      await throttledApp.init();

      for (let i = 0; i < 5; i++) {
        await request(throttledApp.getHttpServer())
          .post('/auth/login')
          .set('Content-Type', 'application/json')
          .send({ email: 'nobody@example.com', password: 'WrongPassword' })
          .expect(401);
      }

      await request(throttledApp.getHttpServer())
        .post('/auth/login')
        .set('Content-Type', 'application/json')
        .send({ email: 'nobody@example.com', password: 'WrongPassword' })
        .expect(429)
        .expect({
          statusCode: 429,
          error: 'RATE_LIMIT_EXCEEDED',
          message: 'Too many requests',
        });
    } finally {
      if (throttledApp) {
        await throttledApp.close();
      }
      if (prevThrottle === undefined) {
        delete process.env.THROTTLE_ENABLED;
      } else {
        process.env.THROTTLE_ENABLED = prevThrottle;
      }
    }
  });
});
