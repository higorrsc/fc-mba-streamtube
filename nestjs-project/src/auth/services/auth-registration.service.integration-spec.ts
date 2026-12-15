import { ConfigModule } from '@nestjs/config';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { Test, type TestingModule } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource, type DataSourceOptions } from 'typeorm';
import { ChannelsModule } from '../../channels/channels.module.js';
import { ChannelsService } from '../../channels/channels.service.js';
import { Channel } from '../../channels/entities/channel.entity.js';
import authConfig from '../../config/auth.config.js';
import dataSource from '../../database/data-source.js';
import { CreateAuthTables1796394434946 } from '../../database/migrations/1796394434946-CreateAuthTables.js';
import { User } from '../../users/entities/user.entity.js';
import { UsersModule } from '../../users/users.module.js';
import { RefreshToken } from '../entities/refresh-token.entity.js';
import { UserToken } from '../entities/user-token.entity.js';
import { AuthRegistrationService } from './auth-registration.service.js';
import { PasswordService } from './password.service.js';
import { UserTokensService } from './user-tokens.service.js';

describe('AuthRegistrationService (integration)', () => {
  let moduleRef: TestingModule;
  let service: AuthRegistrationService;
  let channelsService: ChannelsService;
  let db: DataSource;

  beforeAll(async () => {
    const baseOptions = dataSource.options as DataSourceOptions & {
      type: 'postgres';
    };

    moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          envFilePath: ['.env.test', '.env'],
          load: [authConfig],
        }),
        EventEmitterModule.forRoot(),
        TypeOrmModule.forRoot({
          ...baseOptions,
          database: process.env.DB_NAME ?? 'streamtube_test',
          entities: [User, Channel, UserToken, RefreshToken],
          migrations: [CreateAuthTables1796394434946],
          migrationsRun: true,
        }),
        TypeOrmModule.forFeature([UserToken]),
        UsersModule,
        ChannelsModule,
      ],
      providers: [
        PasswordService,
        UserTokensService,
        AuthRegistrationService,
      ],
    }).compile();

    service = moduleRef.get(AuthRegistrationService);
    channelsService = moduleRef.get(ChannelsService);
    db = moduleRef.get(DataSource);
  });

  afterAll(async () => {
    if (moduleRef) {
      await moduleRef.close();
    }
  });

  beforeEach(async () => {
    await db.query('DELETE FROM "user_tokens"');
    await db.query('DELETE FROM "channels"');
    await db.query('DELETE FROM "users"');
  });

  it('persists user, channel, and user_token atomically on register', async () => {
    const res = await service.register(
      'Atomic.User@Example.COM',
      'ValidPassword123!',
    );

    const user = await db.getRepository(User).findOneBy({ id: res.id });
    const channel = await db
      .getRepository(Channel)
      .findOneBy({ userId: res.id });
    const tokens = await db
      .getRepository(UserToken)
      .findBy({ userId: res.id });

    expect(user?.email).toBe('atomic.user@example.com');
    expect(channel?.handle).toBe('atomic.user');
    expect(tokens).toHaveLength(1);
  });

  it('rolls back user creation if channel creation fails inside transaction', async () => {
    const spy = vi
      .spyOn(channelsService, 'createForUser')
      .mockRejectedValueOnce(new Error('channel failure'));

    await expect(
      service.register('rollback@example.com', 'ValidPassword123!'),
    ).rejects.toThrow('channel failure');

    spy.mockRestore();

    const user = await db
      .getRepository(User)
      .findOneBy({ email: 'rollback@example.com' });
    expect(user).toBeNull();
  });
});
