import { validationSchema } from './env.validation.js';

describe('env validationSchema', () => {
  const validEnv = {
    DB_HOST: 'db',
    DB_USER: 'streamtube',
    DB_PASSWORD: 'streamtube',
    DB_NAME: 'streamtube',
    JWT_ACCESS_SECRET: 'super-secret-key',
    FRONTEND_URL: 'http://localhost:3001',
    MAIL_HOST: 'mailpit',
  };

  it('passes with valid required env and applies defaults', () => {
    const result = validationSchema.safeParse(validEnv);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual({
        NODE_ENV: 'development',
        PORT: 3000,
        DB_HOST: 'db',
        DB_PORT: 5432,
        DB_USER: 'streamtube',
        DB_PASSWORD: 'streamtube',
        DB_NAME: 'streamtube',
        DB_SCHEMA: 'public',
        JWT_ACCESS_SECRET: 'super-secret-key',
        JWT_ACCESS_TTL: '15m',
        REFRESH_TOKEN_TTL_DAYS: 7,
        EMAIL_CONFIRMATION_TTL_HOURS: 24,
        PASSWORD_RESET_TTL_HOURS: 1,
        COOKIE_SECURE: false,
        FRONTEND_URL: 'http://localhost:3001',
        MAIL_HOST: 'mailpit',
        MAIL_PORT: 1025,
        MAIL_USER: '',
        MAIL_PASS: '',
        MAIL_FROM: 'noreply@streamtube.local',
        THROTTLE_ENABLED: true,
        THROTTLE_TTL_MS: 60000,
        THROTTLE_LIMIT: 60,
        SWAGGER_ENABLED: true,
      });
    }
  });

  it('coerces numeric and boolean env vars from strings', () => {
    const result = validationSchema.safeParse({
      ...validEnv,
      NODE_ENV: 'test',
      PORT: '4000',
      DB_PORT: '5433',
      DB_SCHEMA: 'custom',
      REFRESH_TOKEN_TTL_DAYS: '14',
      EMAIL_CONFIRMATION_TTL_HOURS: '48',
      PASSWORD_RESET_TTL_HOURS: '2',
      COOKIE_SECURE: 'true',
      MAIL_PORT: '2525',
      MAIL_USER: 'user',
      MAIL_PASS: 'pass',
      THROTTLE_ENABLED: 'false',
      THROTTLE_TTL_MS: '30000',
      THROTTLE_LIMIT: '10',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.PORT).toBe(4000);
      expect(result.data.DB_PORT).toBe(5433);
      expect(result.data.NODE_ENV).toBe('test');
      expect(result.data.DB_SCHEMA).toBe('custom');
      expect(result.data.REFRESH_TOKEN_TTL_DAYS).toBe(14);
      expect(result.data.EMAIL_CONFIRMATION_TTL_HOURS).toBe(48);
      expect(result.data.PASSWORD_RESET_TTL_HOURS).toBe(2);
      expect(result.data.COOKIE_SECURE).toBe(true);
      expect(result.data.MAIL_PORT).toBe(2525);
      expect(result.data.THROTTLE_ENABLED).toBe(false);
      expect(result.data.THROTTLE_TTL_MS).toBe(30000);
      expect(result.data.THROTTLE_LIMIT).toBe(10);
    }
  });

  it.each([
    'DB_HOST',
    'DB_USER',
    'DB_PASSWORD',
    'DB_NAME',
    'JWT_ACCESS_SECRET',
    'FRONTEND_URL',
    'MAIL_HOST',
  ] as const)('fails when required %s is missing', (missingKey) => {
    const env = { ...validEnv };
    delete env[missingKey];

    const result = validationSchema.safeParse(env);
    expect(result.success).toBe(false);
  });

  it('fails when PORT is non-numeric', () => {
    const result = validationSchema.safeParse({
      ...validEnv,
      PORT: 'not-a-number',
    });

    expect(result.success).toBe(false);
  });

  it('fails when NODE_ENV is invalid', () => {
    const result = validationSchema.safeParse({
      ...validEnv,
      NODE_ENV: 'staging',
    });

    expect(result.success).toBe(false);
  });

  it('fails when FRONTEND_URL is not a valid URL', () => {
    const result = validationSchema.safeParse({
      ...validEnv,
      FRONTEND_URL: 'not-a-url',
    });

    expect(result.success).toBe(false);
  });

  it('fails when COOKIE_SECURE or THROTTLE_ENABLED is invalid boolean string', () => {
    expect(
      validationSchema.safeParse({
        ...validEnv,
        COOKIE_SECURE: 'yes',
      }).success,
    ).toBe(false);

    expect(
      validationSchema.safeParse({
        ...validEnv,
        THROTTLE_ENABLED: '1',
      }).success,
    ).toBe(false);
  });

  describe('SWAGGER_ENABLED', () => {
    it('defaults to true when NODE_ENV is development or test', () => {
      const devResult = validationSchema.safeParse({
        ...validEnv,
        NODE_ENV: 'development',
      });
      const testResult = validationSchema.safeParse({
        ...validEnv,
        NODE_ENV: 'test',
      });

      expect(devResult.success).toBe(true);
      expect(testResult.success).toBe(true);
      if (devResult.success && testResult.success) {
        expect(devResult.data.SWAGGER_ENABLED).toBe(true);
        expect(testResult.data.SWAGGER_ENABLED).toBe(true);
      }
    });

    it('defaults to false when NODE_ENV is production', () => {
      const result = validationSchema.safeParse({
        ...validEnv,
        NODE_ENV: 'production',
      });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.SWAGGER_ENABLED).toBe(false);
      }
    });

    it('allows explicit opt-in in production and opt-out in development', () => {
      const prodOptIn = validationSchema.safeParse({
        ...validEnv,
        NODE_ENV: 'production',
        SWAGGER_ENABLED: 'true',
      });
      const devOptOut = validationSchema.safeParse({
        ...validEnv,
        NODE_ENV: 'development',
        SWAGGER_ENABLED: 'false',
      });

      expect(prodOptIn.success).toBe(true);
      expect(devOptOut.success).toBe(true);
      if (prodOptIn.success && devOptOut.success) {
        expect(prodOptIn.data.SWAGGER_ENABLED).toBe(true);
        expect(devOptOut.data.SWAGGER_ENABLED).toBe(false);
      }
    });

    it('fails when SWAGGER_ENABLED is not a valid boolean string', () => {
      const result = validationSchema.safeParse({
        ...validEnv,
        SWAGGER_ENABLED: 'yes',
      });

      expect(result.success).toBe(false);
    });
  });
});
