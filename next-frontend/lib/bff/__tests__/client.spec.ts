import { afterEach, describe, expect, it, vi } from "vitest";
import { bffFetch, type ApiErrorEnvelope } from "../index";

describe("bffFetch", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns { data, response } with error undefined on 200 JSON responses", async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      expect(init?.headers).toMatchObject({
        "Content-Type": "application/json",
        "x-custom": "value",
      });

      return new Response(JSON.stringify({ id: "user-1" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    });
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
});
