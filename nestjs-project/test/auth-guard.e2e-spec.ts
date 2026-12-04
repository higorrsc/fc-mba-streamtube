import type { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, type TestingModule } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module.js';
import { AUTH_COOKIES } from '../src/auth/auth.constants.js';
import { Channel } from '../src/channels/entities/channel.entity.js';
import authConfig, { type AuthConfig } from '../src/config/auth.config.js';
import { User } from '../src/users/entities/user.entity.js';

describe('Auth Guard & GET /auth/me (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let jwtService: JwtService;
  let authCfg: AuthConfig;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.use(cookieParser());
    await app.init();

    dataSource = app.get(DataSource);
    jwtService = app.get(JwtService);
    authCfg = app.get<AuthConfig>(authConfig.KEY);
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  beforeEach(async () => {
    await dataSource.query('DELETE FROM "channels"');
    await dataSource.query('DELETE FROM "users"');
  });

  it('keeps public GET / and GET /health open without cookies', async () => {
    await request(app.getHttpServer()).get('/').expect(200);
    await request(app.getHttpServer()).get('/health').expect(200);
  });

  it('returns 401 on GET /auth/me without cookie', () => {
    return request(app.getHttpServer()).get('/auth/me').expect(401);
  });

  it('returns 401 on GET /auth/me with invalid signature cookie', () => {
    const invalidToken = jwtService.sign(
      { sub: '00000000-0000-0000-0000-000000000000', email: 'a@b.com' },
      { secret: 'wrong-secret' },
    );

    return request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', `${AUTH_COOKIES.ACCESS_TOKEN}=${invalidToken}`)
      .expect(401);
  });

  it('returns 401 on GET /auth/me with expired cookie', () => {
    const expiredToken = jwtService.sign(
      { sub: '00000000-0000-0000-0000-000000000000', email: 'a@b.com' },
      { secret: authCfg.jwtAccessSecret, expiresIn: -10 },
    );

    return request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', `${AUTH_COOKIES.ACCESS_TOKEN}=${expiredToken}`)
      .expect(401);
  });

  it('returns 200 with user and channel on GET /auth/me with valid cookie', async () => {
    const userRepo = dataSource.getRepository(User);
    const channelRepo = dataSource.getRepository(Channel);

    const user = await userRepo.save(
      userRepo.create({
        email: 'me@example.com',
        passwordHash: 'hashed',
        isConfirmed: true,
      }),
    );
    const channel = await channelRepo.save(
      channelRepo.create({
        userId: user.id,
        handle: 'me.channel',
        name: 'me.channel',
      }),
    );

    const token = jwtService.sign({ sub: user.id, email: user.email });

    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Cookie', `${AUTH_COOKIES.ACCESS_TOKEN}=${token}`)
      .expect(200)
      .expect({
        id: user.id,
        email: user.email,
        channel: {
          id: channel.id,
          handle: channel.handle,
          name: channel.name,
        },
      });
  });
});
