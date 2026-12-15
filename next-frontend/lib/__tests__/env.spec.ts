import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("env", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.unstubAllEnvs();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("loads and validates valid server and client URLs", async () => {
    vi.stubEnv("API_BASE_URL", "http://host.docker.internal:3000");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "http://localhost:3001");
    vi.stubEnv("SKIP_ENV_VALIDATION", "");

    const { env } = await import("../env");

    expect(env.API_BASE_URL).toBe("http://host.docker.internal:3000");
    expect(env.NEXT_PUBLIC_APP_URL).toBe("http://localhost:3001");
  });

  it("throws when API_BASE_URL is missing", async () => {
    vi.stubEnv("API_BASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "http://localhost:3001");
    vi.stubEnv("SKIP_ENV_VALIDATION", "");

    await expect(import("../env")).rejects.toThrow(/Invalid environment variables/i);
  });

  it("throws when API_BASE_URL is malformed", async () => {
    vi.stubEnv("API_BASE_URL", "not-a-valid-url");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "http://localhost:3001");
    vi.stubEnv("SKIP_ENV_VALIDATION", "");

    await expect(import("../env")).rejects.toThrow(/Invalid environment variables/i);
  });

  it("throws when NEXT_PUBLIC_APP_URL is malformed", async () => {
    vi.stubEnv("API_BASE_URL", "http://host.docker.internal:3000");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "invalid-url");
    vi.stubEnv("SKIP_ENV_VALIDATION", "");

    await expect(import("../env")).rejects.toThrow(/Invalid environment variables/i);
  });

  it("skips validation when SKIP_ENV_VALIDATION is set", async () => {
    vi.stubEnv("API_BASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "");
    vi.stubEnv("SKIP_ENV_VALIDATION", "1");

    const { env } = await import("../env");

    expect(env).toBeDefined();
  });
});
