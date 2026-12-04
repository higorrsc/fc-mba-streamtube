import { Module } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ChannelsModule } from '../channels/channels.module.js';
import authConfig from '../config/auth.config.js';
import { UsersModule } from '../users/users.module.js';
import { AuthController } from './auth.controller.js';
import { RefreshToken } from './entities/refresh-token.entity.js';
import { UserToken } from './entities/user-token.entity.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { AuthPasswordResetService } from './services/auth-password-reset.service.js';
import { AuthRegistrationService } from './services/auth-registration.service.js';
import { AuthSessionService } from './services/auth-session.service.js';
import { PasswordService } from './services/password.service.js';
import { RefreshTokensService } from './services/refresh-tokens.service.js';
import { UserTokensService } from './services/user-tokens.service.js';
import { JwtStrategy } from './strategies/jwt.strategy.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([UserToken, RefreshToken]),
    UsersModule,
    ChannelsModule,
    PassportModule,
    JwtModule.registerAsync({
      inject: [authConfig.KEY],
      useFactory: (auth: ConfigType<typeof authConfig>) => ({
        secret: auth.jwtAccessSecret,
        signOptions: {
          expiresIn: auth.jwtAccessTtl as `${number}${'s' | 'm' | 'h' | 'd'}`,
        },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    JwtStrategy,
    JwtAuthGuard,
    PasswordService,
    UserTokensService,
    AuthRegistrationService,
    RefreshTokensService,
    AuthSessionService,
    AuthPasswordResetService,
  ],
  exports: [
    JwtModule,
    JwtAuthGuard,
    PasswordService,
    UserTokensService,
    RefreshTokensService,
  ],
})
export class AuthModule {}
