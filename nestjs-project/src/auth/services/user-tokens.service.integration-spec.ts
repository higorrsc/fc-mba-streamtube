import { Test, type TestingModule } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource, type DataSourceOptions } from 'typeorm';
import { Channel } from '../../channels/entities/channel.entity.js';
import dataSource from '../../database/data-source.js';
import { CreateAuthTables1796394434946 } from '../../database/migrations/1796394434946-CreateAuthTables.js';
import { User } from '../../users/entities/user.entity.js';
import { RefreshToken } from '../entities/refresh-token.entity.js';
import { UserToken, UserTokenPurpose } from '../entities/user-token.entity.js';
import { UserTokensService } from './user-tokens.service.js';

describe('UserTokensService (integration)', () => {
  let moduleRef: TestingModule;
  let userTokensService: UserTokensService;
  let db: DataSource;

  beforeAll(async () => {
    const baseOptions = dataSource.options as DataSourceOptions & {
      type: 'postgres';
    };

    moduleRef = await Test.createTestingModule({
      imports: [
        TypeOrmModule.forRoot({
          ...baseOptions,
          database: process.env.DB_NAME ?? 'streamtube_test',
          entities: [User, Channel, UserToken, RefreshToken],
          migrations: [CreateAuthTables1796394434946],
          migrationsRun: true,
        }),
        TypeOrmModule.forFeature([UserToken]),
      ],
      providers: [UserTokensService],
    }).compile();

    userTokensService = moduleRef.get(UserTokensService);
    db = moduleRef.get(DataSource);
  });

  afterAll(async () => {
    if (moduleRef) {
      await moduleRef.close();
    }
  });

  beforeEach(async () => {
    await db.query('DELETE FROM "user_tokens"');
    await db.query('DELETE FROM "users"');
  });

  async function createUser(email: string): Promise<User> {
    const repo = db.getRepository(User);
    return repo.save(repo.create({ email, passwordHash: 'hashed' }));
  }

  it('stores SHA-256 hash and atomically consumes a valid token once', async () => {
    const user = await createUser('tok@example.com');
    const rawToken = await userTokensService.createToken(
      user.id,
      UserTokenPurpose.EMAIL_CONFIRMATION,
      24,
    );

    const stored = await db.getRepository(UserToken).findOneBy({
      userId: user.id,
    });
    expect(stored?.tokenHash).toBe(userTokensService.hashToken(rawToken));
    expect(stored?.tokenHash).not.toBe(rawToken);
    expect(stored?.usedAt).toBeNull();

    const firstConsume = await userTokensService.consumeToken(
      rawToken,
      UserTokenPurpose.EMAIL_CONFIRMATION,
    );
    expect(firstConsume?.userId).toBe(user.id);

    const secondConsume = await userTokensService.consumeToken(
      rawToken,
      UserTokenPurpose.EMAIL_CONFIRMATION,
    );
    expect(secondConsume).toBeNull();
  });

  it('invalidates prior unused tokens of the same (userId, purpose) on reissue', async () => {
    const user = await createUser('reissue@example.com');
    const firstToken = await userTokensService.createToken(
      user.id,
      UserTokenPurpose.EMAIL_CONFIRMATION,
      24,
    );
    const secondToken = await userTokensService.createToken(
      user.id,
      UserTokenPurpose.EMAIL_CONFIRMATION,
      24,
    );

    expect(
      await userTokensService.consumeToken(
        firstToken,
        UserTokenPurpose.EMAIL_CONFIRMATION,
      ),
    ).toBeNull();

    const consumedSecond = await userTokensService.consumeToken(
      secondToken,
      UserTokenPurpose.EMAIL_CONFIRMATION,
    );
    expect(consumedSecond?.userId).toBe(user.id);
  });

  it('rejects expired tokens', async () => {
    const user = await createUser('expired@example.com');
    const rawToken = await userTokensService.createToken(
      user.id,
      UserTokenPurpose.EMAIL_CONFIRMATION,
      -1,
    );

    const consumed = await userTokensService.consumeToken(
      rawToken,
      UserTokenPurpose.EMAIL_CONFIRMATION,
    );
    expect(consumed).toBeNull();
  });
});
