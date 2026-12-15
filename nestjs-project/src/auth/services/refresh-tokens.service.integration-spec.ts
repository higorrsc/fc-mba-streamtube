import { ConfigModule } from '@nestjs/config';
import { Test, type TestingModule } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource, type DataSourceOptions } from 'typeorm';
import { Channel } from '../../channels/entities/channel.entity.js';
import {
  InvalidRefreshTokenException,
  TokenReuseDetectedException,
} from '../../common/exceptions/auth.exceptions.js';
import authConfig from '../../config/auth.config.js';
import dataSource from '../../database/data-source.js';
import { CreateAuthTables1796394434946 } from '../../database/migrations/1796394434946-CreateAuthTables.js';
import { User } from '../../users/entities/user.entity.js';
import { RefreshToken } from '../entities/refresh-token.entity.js';
import { UserToken } from '../entities/user-token.entity.js';
import { RefreshTokensService } from './refresh-tokens.service.js';

describe('RefreshTokensService (integration)', () => {
  let moduleRef: TestingModule;
  let service: RefreshTokensService;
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
        TypeOrmModule.forRoot({
          ...baseOptions,
          database: process.env.DB_NAME ?? 'streamtube_test',
          entities: [User, Channel, UserToken, RefreshToken],
          migrations: [CreateAuthTables1796394434946],
          migrationsRun: true,
        }),
        TypeOrmModule.forFeature([RefreshToken]),
      ],
      providers: [RefreshTokensService],
    }).compile();

    service = moduleRef.get(RefreshTokensService);
    db = moduleRef.get(DataSource);
  });

  afterAll(async () => {
    if (moduleRef) {
      await moduleRef.close();
    }
  });

  beforeEach(async () => {
    await db.query('DELETE FROM "refresh_tokens"');
    await db.query('DELETE FROM "users"');
  });

  async function createUser(email: string): Promise<User> {
    const repo = db.getRepository(User);
    return repo.save(
      repo.create({ email, passwordHash: 'hashed', isConfirmed: true }),
    );
  }

  it('issues a family, rotates sliding tokens, and revokes the entire family on reuse', async () => {
    const user = await createUser('rotate@example.com');
    const token1 = await service.issueFamily(user.id);

    const rotated1 = await service.rotateToken(token1);
    expect(rotated1.userId).toBe(user.id);
    expect(rotated1.rawToken).not.toBe(token1);

    // Presenting token1 again triggers reuse detection and revokes token2 as well
    await expect(service.rotateToken(token1)).rejects.toThrow(
      TokenReuseDetectedException,
    );

    // token2 is now also revoked in the DB
    await expect(service.rotateToken(rotated1.rawToken)).rejects.toThrow(
      TokenReuseDetectedException,
    );
  });

  it('throws InvalidRefreshTokenException for unknown or expired tokens', async () => {
    await expect(service.rotateToken('unknown-token')).rejects.toThrow(
      InvalidRefreshTokenException,
    );

    const user = await createUser('expired-rt@example.com');
    const expiredRaw = 'expired-raw-token';
    const repo = db.getRepository(RefreshToken);
    await repo.save(
      repo.create({
        userId: user.id,
        familyId: '00000000-0000-0000-0000-000000000001',
        tokenHash: service.hashToken(expiredRaw),
        expiresAt: new Date(Date.now() - 60_000),
      }),
    );

    await expect(service.rotateToken(expiredRaw)).rejects.toThrow(
      InvalidRefreshTokenException,
    );
  });

  it('revokeAllForUser revokes all active refresh token families for the user', async () => {
    const user = await createUser('revoke-all@example.com');
    const fam1 = await service.issueFamily(user.id);
    const fam2 = await service.issueFamily(user.id);

    await service.revokeAllForUser(user.id);

    await expect(service.rotateToken(fam1)).rejects.toThrow(
      TokenReuseDetectedException,
    );
    await expect(service.rotateToken(fam2)).rejects.toThrow(
      TokenReuseDetectedException,
    );
  });
});
