import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { MailService } from '../mail.service.js';

export interface AuthMailEventPayload {
  email: string;
  token: string;
}

@Injectable()
export class AuthMailListener {
  private readonly logger = new Logger(AuthMailListener.name);

  constructor(private readonly mailService: MailService) {}

  @OnEvent('user.registered', { async: true })
  async handleUserRegistered(payload: AuthMailEventPayload): Promise<void> {
    await this.sendSafely('user.registered', payload.email, () =>
      this.mailService.sendAccountConfirmation(payload.email, payload.token),
    );
  }

  @OnEvent('auth.confirmation-resend.requested', { async: true })
  async handleConfirmationResend(
    payload: AuthMailEventPayload,
  ): Promise<void> {
    await this.sendSafely(
      'auth.confirmation-resend.requested',
      payload.email,
      () =>
        this.mailService.sendAccountConfirmation(payload.email, payload.token),
    );
  }

  @OnEvent('auth.password-reset.requested', { async: true })
  async handlePasswordReset(payload: AuthMailEventPayload): Promise<void> {
    await this.sendSafely('auth.password-reset.requested', payload.email, () =>
      this.mailService.sendPasswordReset(payload.email, payload.token),
    );
  }

  private async sendSafely(
    eventName: string,
    email: string,
    action: () => Promise<void>,
  ): Promise<void> {
    try {
      await action();
    } catch (error) {
      this.logger.error(
        `Failed to send email for event ${eventName} to ${email}`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }
}
