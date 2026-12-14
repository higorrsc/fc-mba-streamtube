import { afterEach, describe, expect, it, vi } from "vitest";
import { bffFetch, type ApiErrorEnvelope } from "../index";

describe("bffFetch", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns { data, response } with error undefined on 200 JSON responses", async () => {
    const fetchMock = vi.fn(
      async (_input: RequestInfo | URL, init?: RequestInit) => {
        expect(init?.headers).toMatchObject({
          "Content-Type": "application/json",
          "x-custom": "value",
        });

        return new Response(JSON.stringify({ id: "user-1" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      },
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await bffFetch<{ id: string }>("/api/auth/me", {
      headers: { "x-custom": "value" },
    });

    expect(result.response.status).toBe(200);
    expect(result.error).toBeUndefined();
    expect(result.data).toEqual({ id: "user-1" });
  });

  it("returns { data: undefined, response } on 204 No Content without failing JSON parsing", async () => {
    const fetchMock = vi.fn(async () => new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await bffFetch<void>("/api/auth/logout", { method: "POST" });

    expect(result.response.status).toBe(204);
    expect(result.error).toBeUndefined();
    expect(result.data).toBeUndefined();
  });

  it("returns { error: ApiErrorEnvelope, response } on 4xx/5xx responses", async () => {
    const envelope: ApiErrorEnvelope = {
      statusCode: 400,
      error: "VALIDATION_ERROR",
      message: ["email must be an email"],
    };
    const fetchMock = vi.fn(
      async () =>
        new Response(JSON.stringify(envelope), {
          status: 400,
          headers: { "content-type": "application/json" },
        }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await bffFetch<{ id: string }>("/api/auth/register", {
      method: "POST",
    });

    expect(result.response.status).toBe(400);
    expect(result.data).toBeUndefined();
    expect(result.error).toEqual(envelope);
  });

  it("deduplicates concurrent 401 responses into a single POST /api/auth/refresh and retries once", async () => {
    let refreshed = false;
    let refreshCalls = 0;

    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      if (input === "/api/auth/refresh") {
        refreshCalls += 1;
        await new Promise((resolve) => setTimeout(resolve, 10));
        refreshed = true;
        return new Response(null, { status: 204 });
      }

      if (!refreshed) {
        return new Response(
          JSON.stringify({
            statusCode: 401,
            error: "UNAUTHORIZED",
            message: "Expired token",
          }),
          { status: 401, headers: { "content-type": "application/json" } },
        );
      }

      return new Response(JSON.stringify({ ok: true, path: input }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    const [resA, resB] = await Promise.all([
      bffFetch<{ ok: boolean; path: string }>("/api/auth/me"),
      bffFetch<{ ok: boolean; path: string }>("/api/videos"),
    ]);

    expect(refreshCalls).toBe(1);
    expect(resA.response.status).toBe(200);
    expect(resA.data).toEqual({ ok: true, path: "/api/auth/me" });
    expect(resB.response.status).toBe(200);
    expect(resB.data).toEqual({ ok: true, path: "/api/videos" });
  });

  it("does not trigger refresh recursion on /api/auth/refresh or /api/auth/logout 401", async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            statusCode: 401,
            error: "UNAUTHORIZED",
            message: "Invalid refresh token",
          }),
          { status: 401, headers: { "content-type": "application/json" } },
        ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const refreshRes = await bffFetch<void>("/api/auth/refresh", {
      method: "POST",
    });
    const logoutRes = await bffFetch<void>("/api/auth/logout", {
      method: "POST",
    });

    expect(refreshRes.response.status).toBe(401);
    expect(logoutRes.response.status).toBe(401);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
