import type { CookieOptions, Response } from 'express';
import type { AuthConfig } from '../config/auth.config.js';
import { AUTH_COOKIES, COOKIE_PATHS } from './auth.constants.js';

function parseTtlToMs(ttl: string): number {
  const match = /^(\d+)(s|m|h|d)$/.exec(ttl.trim());
  if (!match) {
    return 15 * 60 * 1000;
  }
  const value = Number(match[1]);
  const multipliers: Record<string, number> = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };
  return value * multipliers[match[2]];
}

function baseCookieOptions(authCfg: AuthConfig, path: string): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: authCfg.cookieSecure,
    path,
  };
}

export function setAuthCookies(
  res: Response,
  accessToken: string,
  refreshToken: string,
  authCfg: AuthConfig,
): void {
  res.cookie(AUTH_COOKIES.ACCESS_TOKEN, accessToken, {
    ...baseCookieOptions(authCfg, COOKIE_PATHS.ACCESS_TOKEN),
    maxAge: parseTtlToMs(authCfg.jwtAccessTtl),
  });
  res.cookie(AUTH_COOKIES.REFRESH_TOKEN, refreshToken, {
    ...baseCookieOptions(authCfg, COOKIE_PATHS.REFRESH_TOKEN),
    maxAge: authCfg.refreshTokenTtlDays * 24 * 60 * 60 * 1000,
  });
}

export function clearAuthCookies(res: Response, authCfg: AuthConfig): void {
  res.clearCookie(
    AUTH_COOKIES.ACCESS_TOKEN,
    baseCookieOptions(authCfg, COOKIE_PATHS.ACCESS_TOKEN),
  );
  res.clearCookie(
    AUTH_COOKIES.REFRESH_TOKEN,
    baseCookieOptions(authCfg, COOKIE_PATHS.REFRESH_TOKEN),
  );
}
