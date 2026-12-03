import { runSeeds } from './run-seeds.js';
import type { Seeder } from './seeder.interface.js';

describe('runSeeds (integration)', () => {
  it('bootstraps AppModule against streamtube_test, executes seeders, and closes cleanly', async () => {
    let observedDatabase: string | undefined;

    const testSeeder: Seeder = {
      async run(dataSource) {
        const [result] = await dataSource.query<
          Array<{ current_database: string }>
        >('SELECT current_database()');
        observedDatabase = result.current_database;
      },
    };

    await expect(runSeeds([testSeeder])).resolves.toBeUndefined();
    expect(observedDatabase).toBe('streamtube_test');
  });

  it('completes cleanly with zero registered seeders', async () => {
    await expect(runSeeds([])).resolves.toBeUndefined();
  });
});
