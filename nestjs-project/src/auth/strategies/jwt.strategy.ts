import { Inject, Injectable } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import type { Request } from 'express';
import { Strategy } from 'passport-jwt';
import authConfig from '../../config/auth.config.js';
import { AUTH_COOKIES } from '../auth.constants.js';
import type { AuthenticatedUser } from '../decorators/current-user.decorator.js';

export interface JwtAccessPayload {
  sub: string;
  email: string;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    @Inject(authConfig.KEY)
    authCfg: ConfigType<typeof authConfig>,
  ) {
    super({
      jwtFromRequest: (req: Request): string | null =>
        (req?.cookies?.[AUTH_COOKIES.ACCESS_TOKEN] as string | undefined) ??
        null,
      ignoreExpiration: false,
      secretOrKey: authCfg.jwtAccessSecret,
    });
  }

  validate(payload: JwtAccessPayload): AuthenticatedUser {
    return {
      userId: payload.sub,
      email: payload.email,
    };
  }
}
