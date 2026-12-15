import { randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { type EntityManager, QueryFailedError, Repository } from 'typeorm';
import { Channel } from './entities/channel.entity.js';

const RESERVED_HANDLES = new Set(['admin', 'api', 'auth', 'health']);
const MAX_HANDLE_BASE_LENGTH = 43;
const MAX_COLLISION_ATTEMPTS = 5;

@Injectable()
export class ChannelsService {
  constructor(
    @InjectRepository(Channel)
    private readonly channelRepository: Repository<Channel>,
  ) {}

  async createForUser(
    userId: string,
    email: string,
    manager?: EntityManager,
  ): Promise<Channel> {
    const repo = manager
      ? manager.getRepository(Channel)
      : this.channelRepository;
    const baseHandle = this.deriveBaseHandle(email);
    const hasActiveTx = Boolean(manager?.queryRunner?.isTransactionActive);

    let candidate = baseHandle;
    for (let attempt = 0; attempt < MAX_COLLISION_ATTEMPTS; attempt++) {
      const savepoint = `sp_channel_insert_${attempt}`;
      if (hasActiveTx) {
        await repo.query(`SAVEPOINT ${savepoint}`);
      }

      try {
        const channel = repo.create({
          userId,
          handle: candidate,
          name: candidate,
        });
        const saved = await repo.save(channel);
        if (hasActiveTx) {
          await repo.query(`RELEASE SAVEPOINT ${savepoint}`);
        }
        return saved;
      } catch (error) {
        if (hasActiveTx) {
          await repo.query(`ROLLBACK TO SAVEPOINT ${savepoint}`);
        }

        const isLastAttempt = attempt === MAX_COLLISION_ATTEMPTS - 1;
        if (!this.isHandleUniqueViolation(error) || isLastAttempt) {
          throw error;
        }

        candidate = `${baseHandle.slice(0, MAX_HANDLE_BASE_LENGTH)}-${this.randomBase36(6)}`;
      }
    }

    throw new Error('Failed to create channel handle');
  }

  deriveBaseHandle(email: string): string {
    const localPart = (email.trim().split('@')[0] ?? '').split('+')[0] ?? '';
    const ascii = localPart
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9._-]/g, '')
      .replace(/([._-])[._-]+/g, '$1')
      .replace(/^[._-]+|[._-]+$/g, '')
      .slice(0, MAX_HANDLE_BASE_LENGTH)
      .replace(/[._-]+$/g, '');

    if (ascii.length < 3 || RESERVED_HANDLES.has(ascii)) {
      return `user-${this.randomBase36(6)}`;
    }

    return ascii;
  }

  private randomBase36(length: number): string {
    let result = '';
    while (result.length < length) {
      result += randomBytes(4).readUInt32BE(0).toString(36);
    }
    return result.slice(0, length);
  }

  private isHandleUniqueViolation(error: unknown): boolean {
    if (!(error instanceof QueryFailedError)) {
      return false;
    }
    const driverError = error.driverError as
      | { code?: string; detail?: string }
      | undefined;
    return (
      driverError?.code === '23505' &&
      (driverError.detail?.includes('(handle)') ?? false)
    );
  }
}
