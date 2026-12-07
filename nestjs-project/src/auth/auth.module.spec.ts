import { Global, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { JwtService } from '@nestjs/jwt';
import { Test, type TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { Channel } from '../channels/entities/channel.entity.js';
import authConfig from '../config/auth.config.js';
import { User } from '../users/entities/user.entity.js';
import { AuthModule } from './auth.module.js';
import { RefreshToken } from './entities/refresh-token.entity.js';
import { UserToken } from './entities/user-token.entity.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';

@Global()
@Module({
  providers: [{ provide: DataSource, useValue: {} }],
  exports: [DataSource],
})
class MockDataSourceModule {}

describe('AuthModule', () => {
  let moduleRef: TestingModule;

  afterEach(async () => {
    if (moduleRef) {
      await moduleRef.close();
    }
  });

  it('compiles with JwtModule.registerAsync(), PassportModule, UsersModule, and ChannelsModule', async () => {
    moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [authConfig],
        }),
        EventEmitterModule.forRoot(),
        MockDataSourceModule,
        AuthModule,
      ],
    })
      .overrideProvider(authConfig.KEY)
      .useValue({
        jwtAccessSecret: 'test-jwt-secret',
        jwtAccessTtl: '15m',
        refreshTokenTtlDays: 7,
        emailConfirmationTtlHours: 24,
        passwordResetTtlHours: 1,
        cookieSecure: false,
        frontendUrl: 'http://localhost:3001',
      })
      .overrideProvider(getRepositoryToken(User))
      .useValue({})
      .overrideProvider(getRepositoryToken(Channel))
      .useValue({})
      .overrideProvider(getRepositoryToken(UserToken))
      .useValue({})
      .overrideProvider(getRepositoryToken(RefreshToken))
      .useValue({})
      .compile();

    expect(moduleRef.get(JwtService)).toBeInstanceOf(JwtService);
    expect(moduleRef.get(JwtAuthGuard)).toBeInstanceOf(JwtAuthGuard);
  });
});
