import { Test, type TestingModule } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource, type DataSourceOptions } from 'typeorm';
import { RefreshToken } from '../auth/entities/refresh-token.entity.js';
import { UserToken } from '../auth/entities/user-token.entity.js';
import dataSource from '../database/data-source.js';
import { CreateAuthTables1796394434946 } from '../database/migrations/1796394434946-CreateAuthTables.js';
import { User } from '../users/entities/user.entity.js';
import { ChannelsService } from './channels.service.js';
import { Channel } from './entities/channel.entity.js';

describe('ChannelsService (integration)', () => {
  let moduleRef: TestingModule;
  let channelsService: ChannelsService;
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
        TypeOrmModule.forFeature([Channel]),
      ],
      providers: [ChannelsService],
    }).compile();

    channelsService = moduleRef.get(ChannelsService);
    db = moduleRef.get(DataSource);
  });

  afterAll(async () => {
    if (moduleRef) {
      await moduleRef.close();
    }
  });

  beforeEach(async () => {
    await db.query('DELETE FROM "channels"');
    await db.query('DELETE FROM "users"');
  });

  it('persists clean handle on first use and appends -xxxxxx suffix on collision inside a transaction', async () => {
    const userRepo = db.getRepository(User);
    const user1 = await userRepo.save(
      userRepo.create({
        email: 'joao.silva@gmail.com',
        passwordHash: 'hash1',
      }),
    );
    const user2 = await userRepo.save(
      userRepo.create({
        email: 'joao.silva@outlook.com',
        passwordHash: 'hash2',
      }),
    );

    const first = await channelsService.createForUser(
      user1.id,
      'João.Silva+spam@gmail.com',
    );
    expect(first.handle).toBe('joao.silva');
    expect(first.name).toBe('joao.silva');

    const second = await db.transaction(async (manager) =>
      channelsService.createForUser(
        user2.id,
        'joao.silva@outlook.com',
        manager,
      ),
    );
    expect(second.handle).toMatch(/^joao\.silva-[a-z0-9]{6}$/);
    expect(second.name).toBe(second.handle);
  });
});
