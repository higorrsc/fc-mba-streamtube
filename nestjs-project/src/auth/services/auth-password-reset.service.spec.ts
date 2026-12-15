import type { EventEmitter2 } from '@nestjs/event-emitter';
import type { DataSource, EntityManager } from 'typeorm';
import { InvalidResetTokenException } from '../../common/exceptions/auth.exceptions.js';
import type { UsersService } from '../../users/users.service.js';
import { UserTokenPurpose } from '../entities/user-token.entity.js';
import { AuthPasswordResetService } from './auth-password-reset.service.js';
import type { PasswordService } from './password.service.js';
import type { RefreshTokensService } from './refresh-tokens.service.js';
import type { UserTokensService } from './user-tokens.service.js';

describe('AuthPasswordResetService (unit)', () => {
  let service: AuthPasswordResetService;
  let dataSource: { transaction: ReturnType<typeof vi.fn> };
  let usersService: {
    findByEmail: ReturnType<typeof vi.fn>;
    updatePassword: ReturnType<typeof vi.fn>;
  };
  let passwordService: { hash: ReturnType<typeof vi.fn> };
  let userTokensService: {
    createToken: ReturnType<typeof vi.fn>;
    consumeToken: ReturnType<typeof vi.fn>;
  };
  let refreshTokensService: { revokeAllForUser: ReturnType<typeof vi.fn> };
  let eventEmitter: { emit: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    const fakeManager = {} as EntityManager;
    dataSource = {
      transaction: vi.fn((cb: (m: EntityManager) => Promise<unknown>) =>
        cb(fakeManager),
      ),
    };
    usersService = {
      findByEmail: vi.fn(),
      updatePassword: vi.fn(),
    };
    passwordService = {
      hash: vi.fn().mockResolvedValue('new-argon2id-hash'),
    };
    userTokensService = {
      createToken: vi.fn().mockResolvedValue('raw-reset-token'),
      consumeToken: vi.fn(),
    };
    refreshTokensService = {
      revokeAllForUser: vi.fn(),
    };
    eventEmitter = { emit: vi.fn() };

    service = new AuthPasswordResetService(
      dataSource as unknown as DataSource,
      usersService as unknown as UsersService,
      passwordService as unknown as PasswordService,
      userTokensService as unknown as UserTokensService,
      refreshTokensService as unknown as RefreshTokensService,
      eventEmitter as unknown as EventEmitter2,
      {
        jwtAccessSecret: 'secret',
        jwtAccessTtl: '15m',
        refreshTokenTtlDays: 7,
        emailConfirmationTtlHours: 24,
        passwordResetTtlHours: 1,
        cookieSecure: false,
        frontendUrl: 'http://localhost:3001',
      },
    );
  });

  it('requestPasswordReset ignores unknown and unconfirmed users without emitting', async () => {
    usersService.findByEmail.mockResolvedValueOnce(null);
    await service.requestPasswordReset('unknown@example.com');
    expect(eventEmitter.emit).not.toHaveBeenCalled();

    usersService.findByEmail.mockResolvedValueOnce({
      id: 'u1',
      email: 'unconfirmed@example.com',
      isConfirmed: false,
    });
    await service.requestPasswordReset('unconfirmed@example.com');
    expect(eventEmitter.emit).not.toHaveBeenCalled();
  });

  it('requestPasswordReset creates 1h token and emits event for confirmed user', async () => {
    usersService.findByEmail.mockResolvedValueOnce({
      id: 'u1',
      email: 'confirmed@example.com',
      isConfirmed: true,
    });

    await service.requestPasswordReset('confirmed@example.com');

    expect(userTokensService.createToken).toHaveBeenCalledWith(
      'u1',
      UserTokenPurpose.PASSWORD_RESET,
      1,
    );
    expect(eventEmitter.emit).toHaveBeenCalledWith(
      'auth.password-reset.requested',
      {
        email: 'confirmed@example.com',
        token: 'raw-reset-token',
      },
    );
  });

  it('confirmPasswordReset throws InvalidResetTokenException when token is invalid', async () => {
    userTokensService.consumeToken.mockResolvedValueOnce(null);

    await expect(
      service.confirmPasswordReset('bad-token', 'NewPassword123!'),
    ).rejects.toThrow(InvalidResetTokenException);
    expect(usersService.updatePassword).not.toHaveBeenCalled();
    expect(refreshTokensService.revokeAllForUser).not.toHaveBeenCalled();
  });

  it('confirmPasswordReset updates password and revokes all refresh tokens on valid token', async () => {
    userTokensService.consumeToken.mockResolvedValueOnce({
      id: 'tok-1',
      userId: 'u1',
      purpose: UserTokenPurpose.PASSWORD_RESET,
    });

    await service.confirmPasswordReset('raw-reset-token', 'NewPassword123!');

    expect(usersService.updatePassword).toHaveBeenCalledWith(
      'u1',
      'new-argon2id-hash',
      expect.anything(),
    );
    expect(refreshTokensService.revokeAllForUser).toHaveBeenCalledWith(
      'u1',
      expect.anything(),
    );
  });
});
