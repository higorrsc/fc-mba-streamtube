import { DataSource, type DataSourceOptions, type Repository } from 'typeorm';
import { RefreshToken } from '../../auth/entities/refresh-token.entity.js';
import { UserToken } from '../../auth/entities/user-token.entity.js';
import { Channel } from '../../channels/entities/channel.entity.js';
import dataSource from '../../database/data-source.js';
import { CreateAuthTables1796394434946 } from '../../database/migrations/1796394434946-CreateAuthTables.js';
import { User } from './user.entity.js';

describe('User entity (integration)', () => {
  let testDataSource: DataSource;
  let userRepository: Repository<User>;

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
  });

  afterAll(async () => {
    if (testDataSource?.isInitialized) {
      await testDataSource.destroy();
    }
  });

  beforeEach(async () => {
    await testDataSource.query('DELETE FROM "users"');
  });

  it('auto-generates uuid, timestamps, and defaults isConfirmed to false', async () => {
    const saved = await userRepository.save(
      userRepository.create({
        email: 'user@example.com',
        passwordHash: '$argon2id$v=19$m=65536,t=3,p=4$hash',
      }),
    );

    expect(saved.id).toBeDefined();
    expect(saved.isConfirmed).toBe(false);
    expect(saved.createdAt).toBeInstanceOf(Date);
    expect(saved.updatedAt).toBeInstanceOf(Date);
  });

  it('enforces unique email constraint', async () => {
    await userRepository.save(
      userRepository.create({
        email: 'dup@example.com',
        passwordHash: 'hash-1',
      }),
    );

    await expect(
      userRepository.save(
        userRepository.create({
          email: 'dup@example.com',
          passwordHash: 'hash-2',
        }),
      ),
    ).rejects.toThrow();
  });

  it('excludes passwordHash from default select', async () => {
    await userRepository.save(
      userRepository.create({
        email: 'hidden@example.com',
        passwordHash: 'secret-hash',
      }),
    );

    const found = await userRepository.findOneBy({
      email: 'hidden@example.com',
    });

    expect(found).not.toBeNull();
    expect(found?.passwordHash).toBeUndefined();
  });
});
