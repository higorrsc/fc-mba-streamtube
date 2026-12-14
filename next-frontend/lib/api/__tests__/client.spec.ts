import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("createApiClient", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("API_BASE_URL", "http://host.docker.internal:3000");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "http://localhost:3001");
    vi.stubEnv("SKIP_ENV_VALIDATION", "");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("sends requests to env.API_BASE_URL and forwards custom headers", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const request = input instanceof Request ? input : new Request(input);
      expect(request.url).toBe("http://host.docker.internal:3000/health");
      expect(request.headers.get("cookie")).toBe("access_token=abc");

      return new Response(JSON.stringify({ status: "ok" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    const { createApiClient } = await import("../client");
    const client = createApiClient({ headers: { cookie: "access_token=abc" } });

    const { data, error, response } = await client.GET("/health");

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(response.status).toBe(200);
    expect(error).toBeUndefined();
    expect(data).toEqual({ status: "ok" });
  });

  it("populates error and leaves data undefined on non-2xx responses", async () => {
    const fetchMock = vi.fn(async () => {
      return new Response(
        JSON.stringify({
          statusCode: 503,
          code: "SERVICE_UNAVAILABLE",
          message: "Database unavailable",
          timestamp: "2026-12-14T00:00:00.000Z",
          path: "/health",
        }),
        {
          status: 503,
          headers: { "content-type": "application/json" },
        },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    const { createApiClient } = await import("../client");
    const client = createApiClient();

    const { data, error, response } = await client.GET("/health");

    expect(response.status).toBe(503);
    expect(data).toBeUndefined();
    expect(error).toMatchObject({
      statusCode: 503,
      code: "SERVICE_UNAVAILABLE",
    });
  });
});
