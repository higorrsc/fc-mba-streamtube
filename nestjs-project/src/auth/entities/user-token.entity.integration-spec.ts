import { DataSource, type DataSourceOptions, type Repository } from 'typeorm';
import { Channel } from '../../channels/entities/channel.entity.js';
import dataSource from '../../database/data-source.js';
import { CreateAuthTables1796394434946 } from '../../database/migrations/1796394434946-CreateAuthTables.js';
import { User } from '../../users/entities/user.entity.js';
import { RefreshToken } from './refresh-token.entity.js';
import { UserToken, UserTokenPurpose } from './user-token.entity.js';

describe('UserToken entity (integration)', () => {
  let testDataSource: DataSource;
  let userRepository: Repository<User>;
  let userTokenRepository: Repository<UserToken>;

  beforeAll(async () => {
    testDataSource = new DataSource({
      ...(dataSource.options as DataSourceOptions & { type: 'postgres' }),
      database: process.env.DB_NAME ?? 'streamtube_test',
      entities: [User, Channel, UserToken, RefreshToken],
      migrations: [CreateAuthTables1796394434946],
    });
    await testDataSource.initialize();
    await testDataSource.runMigrations();
    userRepository = testDataSource.getRepository(User);
    userTokenRepository = testDataSource.getRepository(UserToken);
  });

  afterAll(async () => {
    if (testDataSource?.isInitialized) {
      await testDataSource.destroy();
    }
  });

  beforeEach(async () => {
    await testDataSource.query('DELETE FROM "user_tokens"');
    await testDataSource.query('DELETE FROM "users"');
  });

  it('enforces unique tokenHash constraint', async () => {
    const user = await userRepository.save(
      userRepository.create({
        email: 'token@example.com',
        passwordHash: 'hash1',
      }),
    );
    const hash = 'a'.repeat(64);

    await userTokenRepository.save(
      userTokenRepository.create({
        userId: user.id,
        purpose: UserTokenPurpose.EMAIL_CONFIRMATION,
        tokenHash: hash,
        expiresAt: new Date(Date.now() + 60_000),
      }),
    );

    await expect(
      userTokenRepository.save(
        userTokenRepository.create({
          userId: user.id,
          purpose: UserTokenPurpose.PASSWORD_RESET,
          tokenHash: hash,
          expiresAt: new Date(Date.now() + 60_000),
        }),
      ),
    ).rejects.toThrow();
  });

  it('rejects invalid purpose enum values', async () => {
    const user = await userRepository.save(
      userRepository.create({
        email: 'enum@example.com',
        passwordHash: 'hash1',
      }),
    );

    await expect(
      userTokenRepository.save(
        userTokenRepository.create({
          userId: user.id,
          purpose: 'invalid_purpose' as UserTokenPurpose,
          tokenHash: 'b'.repeat(64),
          expiresAt: new Date(Date.now() + 60_000),
        }),
      ),
    ).rejects.toThrow();
  });

  it('cascades delete when owning user is removed', async () => {
    const user = await userRepository.save(
      userRepository.create({
        email: 'cascade-token@example.com',
        passwordHash: 'hash1',
      }),
    );

    const token = await userTokenRepository.save(
      userTokenRepository.create({
        userId: user.id,
        purpose: UserTokenPurpose.EMAIL_CONFIRMATION,
        tokenHash: 'c'.repeat(64),
        expiresAt: new Date(Date.now() + 60_000),
      }),
    );

    await userRepository.delete({ id: user.id });

    const found = await userTokenRepository.findOneBy({ id: token.id });
    expect(found).toBeNull();
  });
});
