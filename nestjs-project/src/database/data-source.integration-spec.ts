import { DataSource, type DataSourceOptions } from 'typeorm';
import dataSource from './data-source.js';

describe('TypeORM DataSource (integration)', () => {
  let testDataSource: DataSource;

  beforeAll(async () => {
    testDataSource = new DataSource({
      ...(dataSource.options as DataSourceOptions & { type: 'postgres' }),
      database: process.env.DB_NAME ?? 'streamtube_test',
      entities: [],
      migrations: [],
    });
    await testDataSource.initialize();
  });

  afterAll(async () => {
    if (testDataSource?.isInitialized) {
      await testDataSource.destroy();
    }
  });

  it('connects to streamtube_test and verifies schema and migrations table', async () => {
    expect(testDataSource.isInitialized).toBe(true);

    const [{ current_database, current_schema }] = await testDataSource.query<
      Array<{ current_database: string; current_schema: string }>
    >('SELECT current_database(), current_schema()');

    expect(current_database).toBe('streamtube_test');
    expect(current_schema).toBe(process.env.DB_SCHEMA ?? 'public');

    await testDataSource.showMigrations();

    const [tableCheck] = await testDataSource.query<
      Array<{ migrations_table: string | null }>
    >("SELECT to_regclass('public.migrations') AS migrations_table");

    expect(tableCheck.migrations_table).toBe('migrations');
  });
});
