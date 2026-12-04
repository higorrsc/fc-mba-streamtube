import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, type EntityManager, IsNull, Repository } from 'typeorm';
import {
  InvalidRefreshTokenException,
  TokenReuseDetectedException,
} from '../../common/exceptions/auth.exceptions.js';
import authConfig from '../../config/auth.config.js';
import { RefreshToken } from '../entities/refresh-token.entity.js';

export interface RotatedRefreshToken {
  userId: string;
  rawToken: string;
}

interface RevokedTokenRow {
  id: string;
  userId: string;
  familyId: string;
}

@Injectable()
export class RefreshTokensService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(RefreshToken)
    private readonly refreshTokenRepository: Repository<RefreshToken>,
    @Inject(authConfig.KEY)
    private readonly authCfg: ConfigType<typeof authConfig>,
  ) {}

  async issueFamily(userId: string, manager?: EntityManager): Promise<string> {
    const repo = manager
      ? manager.getRepository(RefreshToken)
      : this.refreshTokenRepository;
    const rawToken = this.generateRawToken();

    await repo.save(
      repo.create({
        userId,
        familyId: randomUUID(),
        tokenHash: this.hashToken(rawToken),
        expiresAt: this.computeExpiresAt(),
      }),
    );

    return rawToken;
  }

  async rotateToken(rawToken: string): Promise<RotatedRefreshToken> {
    const tokenHash = this.hashToken(rawToken);

    const outcome = await this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(RefreshToken);
      const [rows] = (await repo.query(
        `UPDATE "refresh_tokens"
         SET "revoked_at" = NOW()
         WHERE "token_hash" = $1
           AND "revoked_at" IS NULL
           AND "expires_at" > NOW()
         RETURNING "id", "user_id" AS "userId", "family_id" AS "familyId"`,
        [tokenHash],
      )) as [RevokedTokenRow[], number];

      const revoked = rows[0];
      if (revoked) {
        const nextRawToken = this.generateRawToken();
        await repo.save(
          repo.create({
            userId: revoked.userId,
            familyId: revoked.familyId,
            tokenHash: this.hashToken(nextRawToken),
            expiresAt: this.computeExpiresAt(),
          }),
        );
        return {
          status: 'ok' as const,
          userId: revoked.userId,
          rawToken: nextRawToken,
        };
      }

      const existing = await repo.findOne({ where: { tokenHash } });
      if (existing && existing.revokedAt !== null) {
        await repo.update(
          { familyId: existing.familyId, revokedAt: IsNull() },
          { revokedAt: new Date() },
        );
        return { status: 'reuse' as const };
      }

      return { status: 'invalid' as const };
    });

    if (outcome.status === 'reuse') {
      throw new TokenReuseDetectedException();
    }
    if (outcome.status === 'invalid') {
      throw new InvalidRefreshTokenException();
    }

    return { userId: outcome.userId, rawToken: outcome.rawToken };
  }

  async revokeFamilyByToken(rawToken: string): Promise<void> {
    const tokenHash = this.hashToken(rawToken);
    const existing = await this.refreshTokenRepository.findOne({
      where: { tokenHash },
    });
    if (!existing) {
      return;
    }

    await this.refreshTokenRepository.update(
      { familyId: existing.familyId, revokedAt: IsNull() },
      { revokedAt: new Date() },
    );
  }

  async revokeAllForUser(
    userId: string,
    manager?: EntityManager,
  ): Promise<void> {
    const repo = manager
      ? manager.getRepository(RefreshToken)
      : this.refreshTokenRepository;
    await repo.update(
      { userId, revokedAt: IsNull() },
      { revokedAt: new Date() },
    );
  }

  hashToken(rawToken: string): string {
    return createHash('sha256').update(rawToken).digest('hex');
  }

  private generateRawToken(): string {
    return randomBytes(32).toString('base64url');
  }

  private computeExpiresAt(): Date {
    return new Date(
      Date.now() + this.authCfg.refreshTokenTtlDays * 24 * 60 * 60 * 1000,
    );
  }
}
