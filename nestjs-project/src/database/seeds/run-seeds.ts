import { pathToFileURL } from 'node:url';
import { NestFactory } from '@nestjs/core';
import { DataSource } from 'typeorm';
import { AppModule } from '../../app.module.js';
import type { Seeder } from './seeder.interface.js';

const registeredSeeders: Seeder[] = [];

export async function runSeeds(
  seeders: Seeder[] = registeredSeeders,
): Promise<void> {
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn', 'log'],
  });

  try {
    const dataSource = app.get(DataSource);
    for (const seeder of seeders) {
      await seeder.run(dataSource);
    }
  } finally {
    await app.close();
  }
}

const isEntryPoint =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isEntryPoint) {
  await runSeeds();
}
