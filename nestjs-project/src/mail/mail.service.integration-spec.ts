import { ConfigModule } from '@nestjs/config';
import { Test, type TestingModule } from '@nestjs/testing';
import authConfig from '../config/auth.config.js';
import mailConfig from '../config/mail.config.js';
import { MailModule } from './mail.module.js';
import { MailService } from './mail.service.js';

interface MailpitMessageSummary {
  ID: string;
  Subject: string;
  To: Array<{ Address: string }>;
}

interface MailpitMessagesResponse {
  messages: MailpitMessageSummary[];
}

interface MailpitMessageDetail {
  HTML: string;
  Text: string;
}

describe('MailService (integration)', () => {
  let moduleRef: TestingModule;
  let mailService: MailService;
  const mailpitBaseUrl = `http://${process.env.MAIL_HOST ?? 'mailpit'}:8025/api/v1`;

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          envFilePath: ['.env.test', '.env'],
          load: [mailConfig, authConfig],
        }),
        MailModule,
      ],
    }).compile();

    mailService = moduleRef.get(MailService);
  });

  afterAll(async () => {
    if (moduleRef) {
      await moduleRef.close();
    }
  });

  beforeEach(async () => {
    await fetch(`${mailpitBaseUrl}/messages`, { method: 'DELETE' });
  });

  it('sends account confirmation email with frontend confirmation link to Mailpit', async () => {
    await mailService.sendAccountConfirmation(
      'newuser@example.com',
      'token-confirm-123',
    );

    const listRes = await fetch(`${mailpitBaseUrl}/messages`);
    const list = (await listRes.json()) as MailpitMessagesResponse;

    expect(list.messages).toHaveLength(1);
    expect(list.messages[0].To[0].Address).toBe('newuser@example.com');

    const detailRes = await fetch(
      `${mailpitBaseUrl}/message/${list.messages[0].ID}`,
    );
    const detail = (await detailRes.json()) as MailpitMessageDetail;

    const expectedUrl = `${process.env.FRONTEND_URL ?? 'http://localhost:3001'}/confirm-account?token=token-confirm-123`;
    expect(detail.HTML).toContain(expectedUrl);
  });

  it('sends password reset email with frontend reset link to Mailpit', async () => {
    await mailService.sendPasswordReset('reset@example.com', 'token-reset-456');

    const listRes = await fetch(`${mailpitBaseUrl}/messages`);
    const list = (await listRes.json()) as MailpitMessagesResponse;

    expect(list.messages).toHaveLength(1);
    expect(list.messages[0].To[0].Address).toBe('reset@example.com');

    const detailRes = await fetch(
      `${mailpitBaseUrl}/message/${list.messages[0].ID}`,
    );
    const detail = (await detailRes.json()) as MailpitMessageDetail;

    const expectedUrl = `${process.env.FRONTEND_URL ?? 'http://localhost:3001'}/reset-password?token=token-reset-456`;
    expect(detail.HTML).toContain(expectedUrl);
  });
});
