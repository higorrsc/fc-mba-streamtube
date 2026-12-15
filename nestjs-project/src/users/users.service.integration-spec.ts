import { Test, type TestingModule } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource, type DataSourceOptions } from 'typeorm';
import { RefreshToken } from '../auth/entities/refresh-token.entity.js';
import { UserToken } from '../auth/entities/user-token.entity.js';
import { Channel } from '../channels/entities/channel.entity.js';
import { EmailAlreadyExistsException } from '../common/exceptions/auth.exceptions.js';
import dataSource from '../database/data-source.js';
import { CreateAuthTables1796394434946 } from '../database/migrations/1796394434946-CreateAuthTables.js';
import { User } from './entities/user.entity.js';
import { UsersService } from './users.service.js';

describe('UsersService (integration)', () => {
  let moduleRef: TestingModule;
  let usersService: UsersService;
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
        TypeOrmModule.forFeature([User]),
      ],
      providers: [UsersService],
    }).compile();

    usersService = moduleRef.get(UsersService);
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

  it('normalizes email on create and throws EmailAlreadyExistsException on duplicate', async () => {
    const created = await usersService.create({
      email: '  Alice.Smith@Example.COM ',
      passwordHash: 'hashed-pw',
    });

    expect(created.email).toBe('alice.smith@example.com');

    await expect(
      usersService.create({
        email: 'ALICE.SMITH@example.com',
        passwordHash: 'other-hash',
      }),
    ).rejects.toThrow(EmailAlreadyExistsException);
  });

  it('findByEmail normalizes email and respects includePassword flag', async () => {
    await usersService.create({
      email: 'bob@example.com',
      passwordHash: 'secret-argon2-hash',
    });

    const withoutPw = await usersService.findByEmail(' BOB@EXAMPLE.COM ');
    expect(withoutPw).not.toBeNull();
    expect(withoutPw?.passwordHash).toBeUndefined();

    const withPw = await usersService.findByEmail('BOB@EXAMPLE.COM', true);
    expect(withPw?.passwordHash).toBe('secret-argon2-hash');
  });

  it('findByIdWithChannel loads related channel', async () => {
    const user = await usersService.create({
      email: 'charlie@example.com',
      passwordHash: 'hash',
    });

    await db.getRepository(Channel).save(
      db.getRepository(Channel).create({
        userId: user.id,
        handle: 'charlie',
        name: 'charlie',
      }),
    );

    const found = await usersService.findByIdWithChannel(user.id);
    expect(found?.channel?.handle).toBe('charlie');
    expect(found?.channel?.name).toBe('charlie');
  });

  it('markConfirmed and updatePassword persist updates', async () => {
    const user = await usersService.create({
      email: 'dave@example.com',
      passwordHash: 'old-hash',
    });

    await usersService.markConfirmed(user.id);
    await usersService.updatePassword(user.id, 'new-hash');

    const updated = await usersService.findByEmail('dave@example.com', true);
    expect(updated?.isConfirmed).toBe(true);
    expect(updated?.passwordHash).toBe('new-hash');
  });
});
