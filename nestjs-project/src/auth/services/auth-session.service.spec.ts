import { JwtModule, JwtService } from '@nestjs/jwt';
import { Test, type TestingModule } from '@nestjs/testing';
import {
  AccountNotConfirmedException,
  InvalidCredentialsException,
  InvalidRefreshTokenException,
} from '../../common/exceptions/auth.exceptions.js';
import { UsersService } from '../../users/users.service.js';
import { AuthSessionService } from './auth-session.service.js';
import { PasswordService } from './password.service.js';
import { RefreshTokensService } from './refresh-tokens.service.js';

describe('AuthSessionService (unit)', () => {
  let service: AuthSessionService;
  let jwtService: JwtService;
  let usersService: {
    findByEmail: ReturnType<typeof vi.fn>;
    findByIdWithChannel: ReturnType<typeof vi.fn>;
    updatePassword: ReturnType<typeof vi.fn>;
  };
  let passwordService: {
    verify: ReturnType<typeof vi.fn>;
    needsRehash: ReturnType<typeof vi.fn>;
    hash: ReturnType<typeof vi.fn>;
  };
  let refreshTokensService: {
    issueFamily: ReturnType<typeof vi.fn>;
    rotateToken: ReturnType<typeof vi.fn>;
    revokeFamilyByToken: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    usersService = {
      findByEmail: vi.fn(),
      findByIdWithChannel: vi.fn(),
      updatePassword: vi.fn(),
    };
    passwordService = {
      verify: vi.fn(),
      needsRehash: vi.fn().mockReturnValue(false),
      hash: vi.fn(),
    };
    refreshTokensService = {
      issueFamily: vi.fn().mockResolvedValue('raw-refresh-token'),
      rotateToken: vi.fn(),
      revokeFamilyByToken: vi.fn().mockResolvedValue(undefined),
    };

    const moduleRef: TestingModule = await Test.createTestingModule({
      imports: [
        JwtModule.register({
          secret: 'unit-test-secret',
          signOptions: { expiresIn: '15m' },
        }),
      ],
      providers: [
        AuthSessionService,
        { provide: UsersService, useValue: usersService },
        { provide: PasswordService, useValue: passwordService },
        { provide: RefreshTokensService, useValue: refreshTokensService },
      ],
    }).compile();

    service = moduleRef.get(AuthSessionService);
    jwtService = moduleRef.get(JwtService);
  });

  it('throws InvalidCredentialsException when user is not found or password is wrong', async () => {
    usersService.findByEmail.mockResolvedValueOnce(null);
    await expect(service.login('no@example.com', 'pw')).rejects.toThrow(
      InvalidCredentialsException,
    );

    usersService.findByEmail.mockResolvedValueOnce({
      id: 'u1',
      email: 'u1@example.com',
      passwordHash: 'hash',
      isConfirmed: false,
    });
    passwordService.verify.mockResolvedValueOnce(false);
    // Must return InvalidCredentialsException (401), NOT AccountNotConfirmedException (403)
    await expect(service.login('u1@example.com', 'wrong')).rejects.toThrow(
      InvalidCredentialsException,
    );
  });

  it('throws AccountNotConfirmedException when password is valid but user is unconfirmed', async () => {
    usersService.findByEmail.mockResolvedValueOnce({
      id: 'u1',
      email: 'u1@example.com',
      passwordHash: 'hash',
      isConfirmed: false,
    });
    passwordService.verify.mockResolvedValueOnce(true);

    await expect(service.login('u1@example.com', 'correct')).rejects.toThrow(
      AccountNotConfirmedException,
    );
  });

  it('signs real JWT, upgrades hash when needsRehash is true, and issues refresh family on login', async () => {
    usersService.findByEmail.mockResolvedValueOnce({
      id: 'u1',
      email: 'u1@example.com',
      passwordHash: 'old-hash',
      isConfirmed: true,
    });
    passwordService.verify.mockResolvedValueOnce(true);
    passwordService.needsRehash.mockReturnValueOnce(true);
    passwordService.hash.mockResolvedValueOnce('upgraded-hash');
    usersService.findByIdWithChannel.mockResolvedValueOnce({
      id: 'u1',
      email: 'u1@example.com',
      channel: { id: 'ch-1', handle: 'u1', name: 'u1' },
    });

    const result = await service.login('u1@example.com', 'correct');

    expect(usersService.updatePassword).toHaveBeenCalledWith(
      'u1',
      'upgraded-hash',
    );
    expect(result.refreshToken).toBe('raw-refresh-token');
    const verified = await jwtService.verifyAsync<{ sub: string; email: string }>(
      result.accessToken,
    );
    expect(verified.sub).toBe('u1');
    expect(verified.email).toBe('u1@example.com');
  });

  it('refresh throws InvalidRefreshTokenException when cookie is missing and rotates when valid', async () => {
    await expect(service.refresh(undefined)).rejects.toThrow(
      InvalidRefreshTokenException,
    );

    refreshTokensService.rotateToken.mockResolvedValueOnce({
      userId: 'u1',
      rawToken: 'new-refresh',
    });
    usersService.findByIdWithChannel.mockResolvedValueOnce({
      id: 'u1',
      email: 'u1@example.com',
    });

    const refreshed = await service.refresh('old-refresh');
    expect(refreshed.refreshToken).toBe('new-refresh');
    const verified = await jwtService.verifyAsync<{ sub: string }>(
      refreshed.accessToken,
    );
    expect(verified.sub).toBe('u1');
  });

  it('logout revokes family only when refresh token is present', async () => {
    await service.logout(undefined);
    expect(refreshTokensService.revokeFamilyByToken).not.toHaveBeenCalled();

    await service.logout('some-refresh-token');
    expect(refreshTokensService.revokeFamilyByToken).toHaveBeenCalledWith(
      'some-refresh-token',
    );
  });
});
