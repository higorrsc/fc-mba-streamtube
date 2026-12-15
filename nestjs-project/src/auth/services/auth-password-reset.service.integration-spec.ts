import { ConfigModule } from '@nestjs/config';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { Test, type TestingModule } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource, type DataSourceOptions } from 'typeorm';
import { Channel } from '../../channels/entities/channel.entity.js';
import { InvalidResetTokenException } from '../../common/exceptions/auth.exceptions.js';
import authConfig from '../../config/auth.config.js';
import dataSource from '../../database/data-source.js';
import { CreateAuthTables1796394434946 } from '../../database/migrations/1796394434946-CreateAuthTables.js';
import { User } from '../../users/entities/user.entity.js';
import { UsersModule } from '../../users/users.module.js';
import { UsersService } from '../../users/users.service.js';
import { RefreshToken } from '../entities/refresh-token.entity.js';
import { UserToken, UserTokenPurpose } from '../entities/user-token.entity.js';
import { AuthPasswordResetService } from './auth-password-reset.service.js';
import { PasswordService } from './password.service.js';
import { RefreshTokensService } from './refresh-tokens.service.js';
import { UserTokensService } from './user-tokens.service.js';

describe('AuthPasswordResetService (integration)', () => {
  let moduleRef: TestingModule;
  let service: AuthPasswordResetService;
  let usersService: UsersService;
  let passwordService: PasswordService;
  let userTokensService: UserTokensService;
  let refreshTokensService: RefreshTokensService;
  let db: DataSource;

  beforeAll(async () => {
    const baseOptions = dataSource.options as DataSourceOptions & {
      type: 'postgres';
    };

    moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          envFilePath: ['.env.test', '.env'],
          load: [authConfig],
        }),
        EventEmitterModule.forRoot(),
        TypeOrmModule.forRoot({
          ...baseOptions,
          database: process.env.DB_NAME ?? 'streamtube_test',
          entities: [User, Channel, UserToken, RefreshToken],
          migrations: [CreateAuthTables1796394434946],
          migrationsRun: true,
        }),
        TypeOrmModule.forFeature([UserToken, RefreshToken]),
        UsersModule,
      ],
      providers: [
        PasswordService,
        UserTokensService,
        RefreshTokensService,
        AuthPasswordResetService,
      ],
    }).compile();

    service = moduleRef.get(AuthPasswordResetService);
    usersService = moduleRef.get(UsersService);
    passwordService = moduleRef.get(PasswordService);
    userTokensService = moduleRef.get(UserTokensService);
    refreshTokensService = moduleRef.get(RefreshTokensService);
    db = moduleRef.get(DataSource);
  });

  afterAll(async () => {
    if (moduleRef) {
      await moduleRef.close();
    }
  });

  beforeEach(async () => {
    await db.query('DELETE FROM "refresh_tokens"');
    await db.query('DELETE FROM "user_tokens"');
    await db.query('DELETE FROM "users"');
  });

  it('atomically consumes reset token, updates password hash, and revokes all user refresh tokens', async () => {
    const user = await usersService.create({
      email: 'reset-int@example.com',
      passwordHash: await passwordService.hash('OldPassword123!'),
    });
    await usersService.markConfirmed(user.id);

    const refreshToken = await refreshTokensService.issueFamily(user.id);
    const resetToken = await userTokensService.createToken(
      user.id,
      UserTokenPurpose.PASSWORD_RESET,
      1,
    );

    await service.confirmPasswordReset(resetToken, 'NewPassword123!');

    const updated = await usersService.findByEmail(
      'reset-int@example.com',
      true,
    );
    expect(
      await passwordService.verify(updated!.passwordHash, 'NewPassword123!'),
    ).toBe(true);

    // Refresh token is revoked
    await expect(refreshTokensService.rotateToken(refreshToken)).rejects.toThrow();

    // Reset token cannot be reused
    await expect(
      service.confirmPasswordReset(resetToken, 'AnotherPassword123!'),
    ).rejects.toThrow(InvalidResetTokenException);
  });
});
