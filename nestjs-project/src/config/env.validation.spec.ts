import { validationSchema } from './env.validation.js';

describe('env validationSchema', () => {
  const validEnv = {
    DB_HOST: 'db',
    DB_USER: 'streamtube',
    DB_PASSWORD: 'streamtube',
    DB_NAME: 'streamtube',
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
      });
    }
  });

  it('coerces numeric PORT and DB_PORT from strings', () => {
    const result = validationSchema.safeParse({
      ...validEnv,
      NODE_ENV: 'test',
      PORT: '4000',
      DB_PORT: '5433',
      DB_SCHEMA: 'custom',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.PORT).toBe(4000);
      expect(result.data.DB_PORT).toBe(5433);
      expect(result.data.NODE_ENV).toBe('test');
      expect(result.data.DB_SCHEMA).toBe('custom');
    }
  });

  it.each(['DB_HOST', 'DB_USER', 'DB_PASSWORD', 'DB_NAME'] as const)(
    'fails when required %s is missing',
    (missingKey) => {
      const env = { ...validEnv };
      delete env[missingKey];

      const result = validationSchema.safeParse(env);
      expect(result.success).toBe(false);
    },
  );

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
});
