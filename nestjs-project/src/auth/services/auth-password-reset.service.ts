import { Inject, Injectable } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { DataSource } from 'typeorm';
import { InvalidResetTokenException } from '../../common/exceptions/auth.exceptions.js';
import authConfig from '../../config/auth.config.js';
import { UsersService } from '../../users/users.service.js';
import { UserTokenPurpose } from '../entities/user-token.entity.js';
import { PasswordService } from './password.service.js';
import { RefreshTokensService } from './refresh-tokens.service.js';
import { UserTokensService } from './user-tokens.service.js';

@Injectable()
export class AuthPasswordResetService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly usersService: UsersService,
    private readonly passwordService: PasswordService,
    private readonly userTokensService: UserTokensService,
    private readonly refreshTokensService: RefreshTokensService,
    private readonly eventEmitter: EventEmitter2,
    @Inject(authConfig.KEY)
    private readonly authCfg: ConfigType<typeof authConfig>,
  ) {}

  async requestPasswordReset(email: string): Promise<void> {
    const user = await this.usersService.findByEmail(email);
    if (!user || !user.isConfirmed) {
      return;
    }

    const token = await this.userTokensService.createToken(
      user.id,
      UserTokenPurpose.PASSWORD_RESET,
      this.authCfg.passwordResetTtlHours,
    );

    this.eventEmitter.emit('auth.password-reset.requested', {
      email: user.email,
      token,
    });
  }

  async confirmPasswordReset(
    token: string,
    newPassword: string,
  ): Promise<void> {
    const passwordHash = await this.passwordService.hash(newPassword);

    await this.dataSource.transaction(async (manager) => {
      const consumed = await this.userTokensService.consumeToken(
        token,
        UserTokenPurpose.PASSWORD_RESET,
        manager,
      );
      if (!consumed) {
        throw new InvalidResetTokenException();
      }

      await this.usersService.updatePassword(
        consumed.userId,
        passwordHash,
        manager,
      );
      await this.refreshTokensService.revokeAllForUser(
        consumed.userId,
        manager,
      );
    });
  }
}
