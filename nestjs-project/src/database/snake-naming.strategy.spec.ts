import { SnakeNamingStrategy } from './snake-naming.strategy.js';

describe('SnakeNamingStrategy', () => {
  const strategy = new SnakeNamingStrategy();

  it('converts PascalCase class names to snake_case table names', () => {
    expect(strategy.tableName('VideoComment')).toBe('video_comment');
    expect(strategy.tableName('User')).toBe('user');
  });

  it('preserves custom table names when provided', () => {
    expect(strategy.tableName('VideoComment', 'custom_comments')).toBe(
      'custom_comments',
    );
  });

  it('converts camelCase property names to snake_case column names', () => {
    expect(strategy.columnName('createdAt')).toBe('created_at');
    expect(strategy.columnName('userId')).toBe('user_id');
  });

  it('prepends embedded prefixes in snake_case', () => {
    expect(strategy.columnName('streetName', undefined, ['billingAddress'])).toBe(
      'billing_address_street_name',
    );
  });

  it('preserves custom column names when provided', () => {
    expect(strategy.columnName('createdAt', 'created_ts')).toBe('created_ts');
  });

  it('converts relation names to snake_case', () => {
    expect(strategy.relationName('channelOwner')).toBe('channel_owner');
  });

  it('converts joinColumnName to snake_case', () => {
    expect(strategy.joinColumnName('authorUser', 'id')).toBe(
      'author_user_id',
    );
  });

  it('converts joinTableName and joinTableColumnName to snake_case', () => {
    expect(
      strategy.joinTableName('videos', 'tags', 'videoTags', 'videos'),
    ).toBe('videos_video_tags_tags');
    expect(strategy.joinTableColumnName('videos', 'videoId')).toBe(
      'videos_video_id',
    );
  });
});
