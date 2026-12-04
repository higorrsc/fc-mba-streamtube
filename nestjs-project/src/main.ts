import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import { AppModule } from './app.module.js';
import authConfig, { type AuthConfig } from './config/auth.config.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const { frontendUrl } = app.get<AuthConfig>(authConfig.KEY);

  app.use(cookieParser());
  app.enableCors({
    origin: frontendUrl,
    credentials: true,
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
    }),
  );

  const swaggerConfig = new DocumentBuilder()
    .setTitle('StreamTube API')
    .setDescription('StreamTube video sharing platform API')
    .setVersion('1.0')
    .addCookieAuth('access_token')
    .build();
  const documentFactory = () =>
    SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('docs', app, documentFactory);

  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
