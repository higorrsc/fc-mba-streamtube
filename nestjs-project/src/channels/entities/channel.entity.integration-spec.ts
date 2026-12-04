import { DataSource, type DataSourceOptions, type Repository } from 'typeorm';
import { RefreshToken } from '../../auth/entities/refresh-token.entity.js';
import { UserToken } from '../../auth/entities/user-token.entity.js';
import dataSource from '../../database/data-source.js';
import { CreateAuthTables1796394434946 } from '../../database/migrations/1796394434946-CreateAuthTables.js';
import { User } from '../../users/entities/user.entity.js';
import { Channel } from './channel.entity.js';

describe('Channel entity (integration)', () => {
  let testDataSource: DataSource;
  let userRepository: Repository<User>;
  let channelRepository: Repository<Channel>;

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
    channelRepository = testDataSource.getRepository(Channel);
  });

  afterAll(async () => {
    if (testDataSource?.isInitialized) {
      await testDataSource.destroy();
    }
  });

  beforeEach(async () => {
    await testDataSource.query('DELETE FROM "channels"');
    await testDataSource.query('DELETE FROM "users"');
  });

  it('enforces unique handle constraint', async () => {
    const user1 = await userRepository.save(
      userRepository.create({ email: 'u1@example.com', passwordHash: 'hash1' }),
    );
    const user2 = await userRepository.save(
      userRepository.create({ email: 'u2@example.com', passwordHash: 'hash2' }),
    );

    await channelRepository.save(
      channelRepository.create({
        userId: user1.id,
        handle: 'same.handle',
        name: 'Channel 1',
      }),
    );

    await expect(
      channelRepository.save(
        channelRepository.create({
          userId: user2.id,
          handle: 'same.handle',
          name: 'Channel 2',
        }),
      ),
    ).rejects.toThrow();
  });

  it('enforces unique 1:1 userId FK constraint', async () => {
    const user = await userRepository.save(
      userRepository.create({
        email: 'one@example.com',
        passwordHash: 'hash1',
      }),
    );

    await channelRepository.save(
      channelRepository.create({
        userId: user.id,
        handle: 'first.handle',
        name: 'First',
      }),
    );

    await expect(
      channelRepository.save(
        channelRepository.create({
          userId: user.id,
          handle: 'second.handle',
          name: 'Second',
        }),
      ),
    ).rejects.toThrow();
  });

  it('cascades delete when owning user is removed', async () => {
    const user = await userRepository.save(
      userRepository.create({
        email: 'cascade@example.com',
        passwordHash: 'hash1',
      }),
    );

    const channel = await channelRepository.save(
      channelRepository.create({
        userId: user.id,
        handle: 'cascade.handle',
        name: 'Cascade',
      }),
    );

    await userRepository.delete({ id: user.id });

    const found = await channelRepository.findOneBy({ id: channel.id });
    expect(found).toBeNull();
  });
});
