import { QueryFailedError, type Repository } from 'typeorm';
import { ChannelsService } from './channels.service.js';
import type { Channel } from './entities/channel.entity.js';

describe('ChannelsService (unit)', () => {
  let service: ChannelsService;
  let mockRepo: {
    create: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
    query: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    mockRepo = {
      create: vi.fn((data: Partial<Channel>) => data),
      save: vi.fn(),
      query: vi.fn(),
    };
    service = new ChannelsService(mockRepo as unknown as Repository<Channel>);
  });

  it('strips +tag, normalizes NFD diacritics, lowercases, and keeps valid characters', () => {
    expect(service.deriveBaseHandle('João.Silva+spam@gmail.com')).toBe(
      'joao.silva',
    );
    expect(service.deriveBaseHandle('  María_Pérez-99+news@example.com ')).toBe(
      'maria_perez-99',
    );
  });

  it('collapses consecutive separators and trims leading/trailing separators', () => {
    expect(service.deriveBaseHandle('..foo__bar--baz..@example.com')).toBe(
      'foo_bar-baz',
    );
  });

  it('falls back to user-<6-char base36> when prefix is too short, symbols-only, or reserved', () => {
    expect(service.deriveBaseHandle('+tag@example.com')).toMatch(
      /^user-[a-z0-9]{6}$/,
    );
    expect(service.deriveBaseHandle('!!!@example.com')).toMatch(
      /^user-[a-z0-9]{6}$/,
    );
    expect(service.deriveBaseHandle('ab@example.com')).toMatch(
      /^user-[a-z0-9]{6}$/,
    );
    for (const reserved of ['admin', 'api', 'auth', 'health']) {
      expect(service.deriveBaseHandle(`${reserved}@example.com`)).toMatch(
        /^user-[a-z0-9]{6}$/,
      );
    }
  });

  it('truncates long handles to 43 chars', () => {
    const longLocal = 'a'.repeat(60);
    const derived = service.deriveBaseHandle(`${longLocal}@example.com`);
    expect(derived).toHaveLength(43);
  });

  it('retries up to 5 attempts on handle unique violation and throws after cap', async () => {
    const handleCollision = new QueryFailedError(
      'INSERT INTO channels ...',
      [],
      Object.assign(new Error('duplicate key'), {
        code: '23505',
        detail: 'Key (handle)=(alice) already exists.',
      }),
    );

    mockRepo.save.mockRejectedValue(handleCollision);

    await expect(
      service.createForUser('user-1', 'alice@example.com'),
    ).rejects.toThrow(QueryFailedError);

    expect(mockRepo.save).toHaveBeenCalledTimes(5);
  });

  it('does not retry on non-handle unique violations', async () => {
    const userIdCollision = new QueryFailedError(
      'INSERT INTO channels ...',
      [],
      Object.assign(new Error('duplicate key'), {
        code: '23505',
        detail: 'Key (user_id)=(user-1) already exists.',
      }),
    );

    mockRepo.save.mockRejectedValueOnce(userIdCollision);

    await expect(
      service.createForUser('user-1', 'alice@example.com'),
    ).rejects.toThrow(QueryFailedError);

    expect(mockRepo.save).toHaveBeenCalledTimes(1);
  });
});
