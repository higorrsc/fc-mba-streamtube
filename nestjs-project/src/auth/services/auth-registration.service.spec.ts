import type { EventEmitter2 } from '@nestjs/event-emitter';
import type { DataSource, EntityManager } from 'typeorm';
import type { ChannelsService } from '../../channels/channels.service.js';
import {
  EmailAlreadyConfirmedException,
  InvalidConfirmationTokenException,
} from '../../common/exceptions/auth.exceptions.js';
import type { UsersService } from '../../users/users.service.js';
import { UserTokenPurpose } from '../entities/user-token.entity.js';
import { AuthRegistrationService } from './auth-registration.service.js';
import type { PasswordService } from './password.service.js';
import type { UserTokensService } from './user-tokens.service.js';

describe('AuthRegistrationService (unit)', () => {
  let service: AuthRegistrationService;
  let dataSource: { transaction: ReturnType<typeof vi.fn> };
  let usersService: {
    create: ReturnType<typeof vi.fn>;
    findByEmail: ReturnType<typeof vi.fn>;
    markConfirmed: ReturnType<typeof vi.fn>;
  };
  let channelsService: { createForUser: ReturnType<typeof vi.fn> };
  let passwordService: { hash: ReturnType<typeof vi.fn> };
  let userTokensService: {
    createToken: ReturnType<typeof vi.fn>;
    consumeToken: ReturnType<typeof vi.fn>;
    findByRawToken: ReturnType<typeof vi.fn>;
  };
  let eventEmitter: { emit: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    const fakeManager = {} as EntityManager;
    dataSource = {
      transaction: vi.fn((cb: (m: EntityManager) => Promise<unknown>) =>
        cb(fakeManager),
      ),
    };
    usersService = {
      create: vi.fn(),
      findByEmail: vi.fn(),
      markConfirmed: vi.fn(),
    };
    channelsService = { createForUser: vi.fn() };
    passwordService = { hash: vi.fn().mockResolvedValue('argon2id-hash') };
    userTokensService = {
      createToken: vi.fn().mockResolvedValue('raw-confirm-token'),
      consumeToken: vi.fn(),
      findByRawToken: vi.fn(),
    };
    eventEmitter = { emit: vi.fn() };

    service = new AuthRegistrationService(
      dataSource as unknown as DataSource,
      usersService as unknown as UsersService,
      channelsService as unknown as ChannelsService,
      passwordService as unknown as PasswordService,
      userTokensService as unknown as UserTokensService,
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

  it('registers user, creates channel and token atomically, and emits user.registered after commit', async () => {
    usersService.create.mockResolvedValue({
      id: 'user-1',
      email: 'alice@example.com',
    });
    channelsService.createForUser.mockResolvedValue({
      id: 'ch-1',
      handle: 'alice',
      name: 'alice',
    });

    const result = await service.register('Alice@example.com', 'StrongPass123');

    expect(passwordService.hash).toHaveBeenCalledWith('StrongPass123');
    expect(userTokensService.createToken).toHaveBeenCalledWith(
      'user-1',
      UserTokenPurpose.EMAIL_CONFIRMATION,
      24,
      expect.anything(),
    );
    expect(eventEmitter.emit).toHaveBeenCalledWith('user.registered', {
      email: 'alice@example.com',
      token: 'raw-confirm-token',
    });
    expect(result).toEqual({
      id: 'user-1',
      email: 'alice@example.com',
      channel: { id: 'ch-1', handle: 'alice', name: 'alice' },
    });
  });

  it('does not emit user.registered if transaction fails', async () => {
    usersService.create.mockRejectedValue(new Error('duplicate'));

    await expect(
      service.register('alice@example.com', 'StrongPass123'),
    ).rejects.toThrow('duplicate');
    expect(eventEmitter.emit).not.toHaveBeenCalled();
  });

  it('confirmAccount marks user confirmed on valid token', async () => {
    userTokensService.consumeToken.mockResolvedValue({
      id: 'tok-1',
      userId: 'user-1',
      purpose: UserTokenPurpose.EMAIL_CONFIRMATION,
    });

    await service.confirmAccount('raw-confirm-token');

    expect(usersService.markConfirmed).toHaveBeenCalledWith(
      'user-1',
      expect.anything(),
    );
  });

  it('confirmAccount throws EmailAlreadyConfirmedException when token belongs to confirmed user', async () => {
    userTokensService.consumeToken.mockResolvedValue(null);
    userTokensService.findByRawToken.mockResolvedValue({
      user: { isConfirmed: true },
    });

    await expect(service.confirmAccount('used-token')).rejects.toThrow(
      EmailAlreadyConfirmedException,
    );
  });

  it('confirmAccount throws InvalidConfirmationTokenException for unknown/expired token', async () => {
    userTokensService.consumeToken.mockResolvedValue(null);
    userTokensService.findByRawToken.mockResolvedValue(null);

    await expect(service.confirmAccount('bad-token')).rejects.toThrow(
      InvalidConfirmationTokenException,
    );
  });

  it('resendConfirmation emits event only for unconfirmed existing users', async () => {
    usersService.findByEmail.mockResolvedValueOnce(null);
    await service.resendConfirmation('missing@example.com');
    expect(eventEmitter.emit).not.toHaveBeenCalled();

    usersService.findByEmail.mockResolvedValueOnce({
      id: 'u1',
      email: 'confirmed@example.com',
      isConfirmed: true,
    });
    await service.resendConfirmation('confirmed@example.com');
    expect(eventEmitter.emit).not.toHaveBeenCalled();

    usersService.findByEmail.mockResolvedValueOnce({
      id: 'u2',
      email: 'pending@example.com',
      isConfirmed: false,
    });
    await service.resendConfirmation('pending@example.com');
    expect(eventEmitter.emit).toHaveBeenCalledWith(
      'auth.confirmation-resend.requested',
      {
        email: 'pending@example.com',
        token: 'raw-confirm-token',
      },
    );
  });
});
