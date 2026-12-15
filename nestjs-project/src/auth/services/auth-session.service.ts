import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  AccountNotConfirmedException,
  InvalidCredentialsException,
  InvalidRefreshTokenException,
} from '../../common/exceptions/auth.exceptions.js';
import { UsersService } from '../../users/users.service.js';
import type { AuthUserResponseDto } from '../dto/auth-user-response.dto.js';
import { PasswordService } from './password.service.js';
import { RefreshTokensService } from './refresh-tokens.service.js';

export interface LoginResult {
  user: AuthUserResponseDto;
  accessToken: string;
  refreshToken: string;
}

export interface RefreshResult {
  accessToken: string;
  refreshToken: string;
}

@Injectable()
export class AuthSessionService {
  constructor(
    private readonly usersService: UsersService,
    private readonly passwordService: PasswordService,
    private readonly refreshTokensService: RefreshTokensService,
    private readonly jwtService: JwtService,
  ) {}

  async login(email: string, password: string): Promise<LoginResult> {
    const user = await this.usersService.findByEmail(email, true);
    if (!user) {
      throw new InvalidCredentialsException();
    }

    const passwordValid = await this.passwordService.verify(
      user.passwordHash,
      password,
    );
    if (!passwordValid) {
      throw new InvalidCredentialsException();
    }

    if (!user.isConfirmed) {
      throw new AccountNotConfirmedException();
    }

    if (this.passwordService.needsRehash(user.passwordHash)) {
      const upgradedHash = await this.passwordService.hash(password);
      await this.usersService.updatePassword(user.id, upgradedHash);
    }

    const userWithChannel = await this.usersService.findByIdWithChannel(
      user.id,
    );
    if (!userWithChannel?.channel) {
      throw new InvalidCredentialsException();
    }

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync({
        sub: user.id,
        email: user.email,
      }),
      this.refreshTokensService.issueFamily(user.id),
    ]);

    return {
      user: {
        id: userWithChannel.id,
        email: userWithChannel.email,
        channel: {
          id: userWithChannel.channel.id,
          handle: userWithChannel.channel.handle,
          name: userWithChannel.channel.name,
        },
      },
      accessToken,
      refreshToken,
    };
  }

  async refresh(rawRefreshToken: string | undefined): Promise<RefreshResult> {
    if (!rawRefreshToken) {
      throw new InvalidRefreshTokenException();
    }

    const rotated =
      await this.refreshTokensService.rotateToken(rawRefreshToken);
    const user = await this.usersService.findByIdWithChannel(rotated.userId);
    if (!user) {
      throw new InvalidRefreshTokenException();
    }

    const accessToken = await this.jwtService.signAsync({
      sub: user.id,
      email: user.email,
    });

    return {
      accessToken,
      refreshToken: rotated.rawToken,
    };
  }

  async logout(rawRefreshToken: string | undefined): Promise<void> {
    if (!rawRefreshToken) {
      return;
    }
    await this.refreshTokensService.revokeFamilyByToken(rawRefreshToken);
  }
}
