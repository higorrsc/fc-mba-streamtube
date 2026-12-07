import { join } from 'node:path';
import { Module } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { MailerModule } from '@nestjs-modules/mailer';
import { HandlebarsAdapter } from '@nestjs-modules/mailer/adapters/handlebars.adapter';
import mailConfig from '../config/mail.config.js';
import { AuthMailListener } from './listeners/auth-mail.listener.js';
import { MailService } from './mail.service.js';

@Module({
  imports: [
    MailerModule.forRootAsync({
      inject: [mailConfig.KEY],
      useFactory: (mail: ConfigType<typeof mailConfig>) => ({
        transport: {
          host: mail.host,
          port: mail.port,
          ...(mail.user ? { auth: { user: mail.user, pass: mail.pass } } : {}),
        },
        defaults: {
          from: mail.from,
        },
        template: {
          dir: join(import.meta.dirname, 'templates'),
          adapter: new HandlebarsAdapter(),
          options: {
            strict: true,
          },
        },
      }),
    }),
  ],
  providers: [MailService, AuthMailListener],
  exports: [MailService],
})
export class MailModule {}
