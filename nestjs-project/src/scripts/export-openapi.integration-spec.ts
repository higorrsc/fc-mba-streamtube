import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { exportOpenApi } from './export-openapi.js';

describe('exportOpenApi (integration)', () => {
  let tempDir: string;
  const originalNodeEnv = process.env.NODE_ENV;
  const originalSwaggerEnabled = process.env.SWAGGER_ENABLED;

  beforeEach(async () => {
    tempDir = await mkdtemp(join(tmpdir(), 'openapi-export-'));
  });

  afterEach(async () => {
    await rm(tempDir, { recursive: true, force: true });
    process.env.NODE_ENV = originalNodeEnv;
    if (originalSwaggerEnabled === undefined) {
      delete process.env.SWAGGER_ENABLED;
    } else {
      process.env.SWAGGER_ENABLED = originalSwaggerEnabled;
    }
  });

  it('writes a valid OpenAPI JSON document with paths and components without binding an HTTP port', async () => {
    const outputPath = join(tempDir, 'openapi.json');

    const document = await exportOpenApi(outputPath);
    const raw = await readFile(outputPath, 'utf8');
    const parsed = JSON.parse(raw) as Record<string, unknown>;

    expect(parsed).toHaveProperty('openapi');
    expect(parsed).toHaveProperty('paths');
    expect(parsed).toHaveProperty('components');
    expect(document.paths).toHaveProperty('/auth/login');
    expect(document.paths).toHaveProperty('/health');

    const registerOp = document.paths['/auth/register']?.post;
    expect(registerOp?.requestBody).toBeDefined();
    expect(registerOp?.responses).toHaveProperty('201');
    expect(registerOp?.responses).toHaveProperty('400');
    expect(registerOp?.responses).toHaveProperty('409');
    expect(registerOp?.responses).toHaveProperty('429');

    const loginOp = document.paths['/auth/login']?.post;
    expect(loginOp?.responses).toHaveProperty('401');
    expect(loginOp?.responses).toHaveProperty('403');

    const meOp = document.paths['/auth/me']?.get;
    expect(meOp?.security).toContainEqual({ access_token: [] });

    const logoutOp = document.paths['/auth/logout']?.post;
    expect(logoutOp?.security).toContainEqual({ access_token: [] });

    expect(document.components?.schemas).toHaveProperty('ApiErrorEnvelope');
    expect(document.components?.schemas).toHaveProperty('RegisterDto');
    expect(document.components?.schemas).toHaveProperty('AuthUserResponseDto');
  });

  it('exports openapi.json even when NODE_ENV=production and SWAGGER_ENABLED=false', async () => {
    process.env.NODE_ENV = 'production';
    process.env.SWAGGER_ENABLED = 'false';
    const outputPath = join(tempDir, 'openapi-prod.json');

    await exportOpenApi(outputPath);
    const raw = await readFile(outputPath, 'utf8');
    const parsed = JSON.parse(raw) as Record<string, unknown>;

    expect(parsed).toHaveProperty('openapi');
    expect(parsed).toHaveProperty('paths');
  });
});
