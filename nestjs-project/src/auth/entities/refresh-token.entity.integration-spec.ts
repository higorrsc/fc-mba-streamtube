import { randomUUID } from 'node:crypto';
import { DataSource, type DataSourceOptions, type Repository } from 'typeorm';
import { Channel } from '../../channels/entities/channel.entity.js';
import dataSource from '../../database/data-source.js';
import { CreateAuthTables1796394434946 } from '../../database/migrations/1796394434946-CreateAuthTables.js';
import { User } from '../../users/entities/user.entity.js';
import { RefreshToken } from './refresh-token.entity.js';
import { UserToken } from './user-token.entity.js';

describe('RefreshToken entity (integration)', () => {
  let testDataSource: DataSource;
  let userRepository: Repository<User>;
  let refreshTokenRepository: Repository<RefreshToken>;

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
    refreshTokenRepository = testDataSource.getRepository(RefreshToken);
  });

  afterAll(async () => {
    if (testDataSource?.isInitialized) {
      await testDataSource.destroy();
    }
  });

  beforeEach(async () => {
    await testDataSource.query('DELETE FROM "refresh_tokens"');
    await testDataSource.query('DELETE FROM "users"');
  });

  it('enforces unique tokenHash constraint', async () => {
    const user = await userRepository.save(
      userRepository.create({
        email: 'refresh@example.com',
        passwordHash: 'hash1',
      }),
    );
    const hash = 'd'.repeat(64);

    await refreshTokenRepository.save(
      refreshTokenRepository.create({
        userId: user.id,
        familyId: randomUUID(),
        tokenHash: hash,
        expiresAt: new Date(Date.now() + 60_000),
      }),
    );

    await expect(
      refreshTokenRepository.save(
        refreshTokenRepository.create({
          userId: user.id,
          familyId: randomUUID(),
          tokenHash: hash,
          expiresAt: new Date(Date.now() + 60_000),
        }),
      ),
    ).rejects.toThrow();
  });

  it('enforces non-null familyId and expiresAt', async () => {
    const user = await userRepository.save(
      userRepository.create({
        email: 'notnull@example.com',
        passwordHash: 'hash1',
      }),
    );

    await expect(
      refreshTokenRepository.save(
        refreshTokenRepository.create({
          userId: user.id,
          tokenHash: 'e'.repeat(64),
        }),
      ),
    ).rejects.toThrow();
  });

  it('cascades delete when owning user is removed', async () => {
    const user = await userRepository.save(
      userRepository.create({
        email: 'cascade-refresh@example.com',
        passwordHash: 'hash1',
      }),
    );

    const token = await refreshTokenRepository.save(
      refreshTokenRepository.create({
        userId: user.id,
        familyId: randomUUID(),
        tokenHash: 'f'.repeat(64),
        expiresAt: new Date(Date.now() + 60_000),
      }),
    );

    await userRepository.delete({ id: user.id });

    const found = await refreshTokenRepository.findOneBy({ id: token.id });
    expect(found).toBeNull();
  });
});
