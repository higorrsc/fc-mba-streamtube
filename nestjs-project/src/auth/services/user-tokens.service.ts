import { createHash, randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { type EntityManager, IsNull, Repository } from 'typeorm';
import { UserToken, type UserTokenPurpose } from '../entities/user-token.entity.js';

export interface ConsumedUserToken {
  id: string;
  userId: string;
  purpose: UserTokenPurpose;
}

@Injectable()
export class UserTokensService {
  constructor(
    @InjectRepository(UserToken)
    private readonly userTokenRepository: Repository<UserToken>,
  ) {}

  async createToken(
    userId: string,
    purpose: UserTokenPurpose,
    ttlHours: number,
    manager?: EntityManager,
  ): Promise<string> {
    const repo = manager
      ? manager.getRepository(UserToken)
      : this.userTokenRepository;

    await repo.update(
      { userId, purpose, usedAt: IsNull() },
      { usedAt: new Date() },
    );

    const rawToken = randomBytes(32).toString('base64url');
    const tokenHash = this.hashToken(rawToken);
    const expiresAt = new Date(Date.now() + ttlHours * 60 * 60 * 1000);

    await repo.save(
      repo.create({
        userId,
        purpose,
        tokenHash,
        expiresAt,
      }),
    );

    return rawToken;
  }

  async consumeToken(
    rawToken: string,
    purpose: UserTokenPurpose,
    manager?: EntityManager,
  ): Promise<ConsumedUserToken | null> {
    const repo = manager
      ? manager.getRepository(UserToken)
      : this.userTokenRepository;
    const tokenHash = this.hashToken(rawToken);

    const [rows] = (await repo.query(
      `UPDATE "user_tokens"
       SET "used_at" = NOW()
       WHERE "token_hash" = $1
         AND "purpose" = $2
         AND "used_at" IS NULL
         AND "expires_at" > NOW()
       RETURNING "id", "user_id" AS "userId", "purpose"`,
      [tokenHash, purpose],
    )) as [ConsumedUserToken[], number];

    return rows[0] ?? null;
  }

  async findByRawToken(
    rawToken: string,
    purpose: UserTokenPurpose,
    manager?: EntityManager,
  ): Promise<UserToken | null> {
    const repo = manager
      ? manager.getRepository(UserToken)
      : this.userTokenRepository;
    const tokenHash = this.hashToken(rawToken);

    return repo.findOne({
      where: { tokenHash, purpose },
      relations: { user: true },
    });
  }

  hashToken(rawToken: string): string {
    return createHash('sha256').update(rawToken).digest('hex');
  }
}
