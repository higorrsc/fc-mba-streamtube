import { ConfigModule } from '@nestjs/config';
import { Test, type TestingModule } from '@nestjs/testing';
import authConfig from '../config/auth.config.js';
import mailConfig from '../config/mail.config.js';
import { MailModule } from './mail.module.js';
import { MailService } from './mail.service.js';

describe('MailModule', () => {
  let moduleRef: TestingModule;

  afterEach(async () => {
    if (moduleRef) {
      await moduleRef.close();
    }
  });

  it('compiles with MailerModule.forRootAsync(), mailConfig, and authConfig', async () => {
    moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [mailConfig, authConfig],
        }),
        MailModule,
      ],
    }).compile();

    expect(moduleRef.get(MailService)).toBeInstanceOf(MailService);
  });
});
