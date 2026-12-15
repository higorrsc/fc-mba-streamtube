import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

export function createSwaggerConfig() {
  return new DocumentBuilder()
    .setTitle('StreamTube API')
    .setDescription('StreamTube video sharing platform API')
    .setVersion('1.0')
    .addCookieAuth('access_token')
    .build();
}

export function isSwaggerEnabled(value: boolean | string | undefined): boolean {
  return value === true || value === 'true';
}

export function setupSwagger(app: INestApplication): void {
  const swaggerConfig = createSwaggerConfig();
  const documentFactory = () =>
    SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('docs', app, documentFactory);
}
