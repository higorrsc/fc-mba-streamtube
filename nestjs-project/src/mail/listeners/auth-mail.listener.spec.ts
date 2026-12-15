import { Logger } from '@nestjs/common';
import type { MailService } from '../mail.service.js';
import { AuthMailListener } from './auth-mail.listener.js';

describe('AuthMailListener', () => {
  let listener: AuthMailListener;
  let mailService: {
    sendAccountConfirmation: ReturnType<typeof vi.fn>;
    sendPasswordReset: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    mailService = {
      sendAccountConfirmation: vi.fn().mockResolvedValue(undefined),
      sendPasswordReset: vi.fn().mockResolvedValue(undefined),
    };
    listener = new AuthMailListener(mailService as unknown as MailService);
  });

  it('sends account confirmation email on user.registered', async () => {
    await listener.handleUserRegistered({
      email: 'user@example.com',
      token: 'confirm-tok',
    });

    expect(mailService.sendAccountConfirmation).toHaveBeenCalledWith(
      'user@example.com',
      'confirm-tok',
    );
  });

  it('sends account confirmation email on auth.confirmation-resend.requested', async () => {
    await listener.handleConfirmationResend({
      email: 'user@example.com',
      token: 'resend-tok',
    });

    expect(mailService.sendAccountConfirmation).toHaveBeenCalledWith(
      'user@example.com',
      'resend-tok',
    );
  });

  it('sends password reset email on auth.password-reset.requested', async () => {
    await listener.handlePasswordReset({
      email: 'user@example.com',
      token: 'reset-tok',
    });

    expect(mailService.sendPasswordReset).toHaveBeenCalledWith(
      'user@example.com',
      'reset-tok',
    );
  });

  it('catches and logs SMTP errors without rethrowing', async () => {
    const loggerErrorSpy = vi
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    mailService.sendAccountConfirmation.mockRejectedValueOnce(
      new Error('SMTP connection refused'),
    );

    await expect(
      listener.handleUserRegistered({
        email: 'fail@example.com',
        token: 'tok',
      }),
    ).resolves.toBeUndefined();

    expect(loggerErrorSpy).toHaveBeenCalledWith(
      expect.stringContaining('user.registered'),
      expect.stringContaining('SMTP connection refused'),
    );

    loggerErrorSpy.mockRestore();
  });
});
