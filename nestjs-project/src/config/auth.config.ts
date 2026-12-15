import { registerAs } from '@nestjs/config';

export interface AuthConfig {
  jwtAccessSecret: string;
  jwtAccessTtl: string;
  refreshTokenTtlDays: number;
  emailConfirmationTtlHours: number;
  passwordResetTtlHours: number;
  cookieSecure: boolean;
  frontendUrl: string;
}

export default registerAs(
  'auth',
  (): AuthConfig => ({
    jwtAccessSecret: process.env.JWT_ACCESS_SECRET ?? '',
    jwtAccessTtl: process.env.JWT_ACCESS_TTL ?? '15m',
    refreshTokenTtlDays: Number(process.env.REFRESH_TOKEN_TTL_DAYS ?? 7),
    emailConfirmationTtlHours: Number(
      process.env.EMAIL_CONFIRMATION_TTL_HOURS ?? 24,
    ),
    passwordResetTtlHours: Number(process.env.PASSWORD_RESET_TTL_HOURS ?? 1),
    cookieSecure: process.env.COOKIE_SECURE === 'true',
    frontendUrl: process.env.FRONTEND_URL ?? 'http://localhost:3001',
  }),
);
