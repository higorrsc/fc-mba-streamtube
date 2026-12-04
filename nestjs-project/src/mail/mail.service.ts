import { Inject, Injectable } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { MailerService } from '@nestjs-modules/mailer';
import authConfig from '../config/auth.config.js';

@Injectable()
export class MailService {
  constructor(
    private readonly mailerService: MailerService,
    @Inject(authConfig.KEY)
    private readonly authCfg: ConfigType<typeof authConfig>,
  ) {}

  async sendAccountConfirmation(to: string, token: string): Promise<void> {
    const url = `${this.authCfg.frontendUrl}/confirm-account?token=${encodeURIComponent(token)}`;
    await this.mailerService.sendMail({
      to,
      subject: 'Confirm your StreamTube account',
      template: 'email-confirmation',
      context: { email: to, url },
    });
  }

  async sendPasswordReset(to: string, token: string): Promise<void> {
    const url = `${this.authCfg.frontendUrl}/reset-password?token=${encodeURIComponent(token)}`;
    await this.mailerService.sendMail({
      to,
      subject: 'Reset your StreamTube password',
      template: 'password-reset',
      context: { email: to, url },
    });
  }
}
