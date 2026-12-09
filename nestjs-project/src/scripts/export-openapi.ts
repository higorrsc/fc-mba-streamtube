import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NestFactory } from '@nestjs/core';
import { type OpenAPIObject, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from '../app.module.js';
import { createSwaggerConfig } from '../config/swagger.config.js';

export async function exportOpenApi(
  outputPath = resolve(process.cwd(), 'openapi.json'),
): Promise<OpenAPIObject> {
  const app = await NestFactory.create(AppModule, { logger: false });

  try {
    const document = SwaggerModule.createDocument(app, createSwaggerConfig());
    await writeFile(outputPath, `${JSON.stringify(document, null, 2)}\n`, 'utf8');
    return document;
  } finally {
    await app.close();
  }
}

const isMain =
  process.argv[1] !== undefined &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  await exportOpenApi();
}
