import { Inject, Injectable } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { DataSource } from 'typeorm';
import { ChannelsService } from '../../channels/channels.service.js';
import {
  EmailAlreadyConfirmedException,
  InvalidConfirmationTokenException,
} from '../../common/exceptions/auth.exceptions.js';
import authConfig from '../../config/auth.config.js';
import { UsersService } from '../../users/users.service.js';
import type { AuthUserResponseDto } from '../dto/auth-user-response.dto.js';
import { UserTokenPurpose } from '../entities/user-token.entity.js';
import { PasswordService } from './password.service.js';
import { UserTokensService } from './user-tokens.service.js';

@Injectable()
export class AuthRegistrationService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly usersService: UsersService,
    private readonly channelsService: ChannelsService,
    private readonly passwordService: PasswordService,
    private readonly userTokensService: UserTokensService,
    private readonly eventEmitter: EventEmitter2,
    @Inject(authConfig.KEY)
    private readonly authCfg: ConfigType<typeof authConfig>,
  ) {}

  async register(email: string, password: string): Promise<AuthUserResponseDto> {
    const passwordHash = await this.passwordService.hash(password);

    const result = await this.dataSource.transaction(async (manager) => {
      const user = await this.usersService.create(
        { email, passwordHash },
        manager,
      );
      const channel = await this.channelsService.createForUser(
        user.id,
        user.email,
        manager,
      );
      const token = await this.userTokensService.createToken(
        user.id,
        UserTokenPurpose.EMAIL_CONFIRMATION,
        this.authCfg.emailConfirmationTtlHours,
        manager,
      );

      return { user, channel, token };
    });

    this.eventEmitter.emit('user.registered', {
      email: result.user.email,
      token: result.token,
    });

    return {
      id: result.user.id,
      email: result.user.email,
      channel: {
        id: result.channel.id,
        handle: result.channel.handle,
        name: result.channel.name,
      },
    };
  }

  async confirmAccount(token: string): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const consumed = await this.userTokensService.consumeToken(
        token,
        UserTokenPurpose.EMAIL_CONFIRMATION,
        manager,
      );

      if (!consumed) {
        const existing = await this.userTokensService.findByRawToken(
          token,
          UserTokenPurpose.EMAIL_CONFIRMATION,
          manager,
        );
        if (existing?.user?.isConfirmed) {
          throw new EmailAlreadyConfirmedException();
        }
        throw new InvalidConfirmationTokenException();
      }

      await this.usersService.markConfirmed(consumed.userId, manager);
    });
  }

  async resendConfirmation(email: string): Promise<void> {
    const user = await this.usersService.findByEmail(email);
    if (!user || user.isConfirmed) {
      return;
    }

    const token = await this.userTokensService.createToken(
      user.id,
      UserTokenPurpose.EMAIL_CONFIRMATION,
      this.authCfg.emailConfirmationTtlHours,
    );

    this.eventEmitter.emit('auth.confirmation-resend.requested', {
      email: user.email,
      token,
    });
  }
}
