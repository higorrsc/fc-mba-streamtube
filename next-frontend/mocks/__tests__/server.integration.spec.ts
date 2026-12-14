import { describe, expect, it } from "vitest";
import { createApiClient } from "@/lib/api/client";
import { http } from "@/mocks/http";
import { server } from "@/mocks/server";

describe("MSW server integration", () => {
  it("intercepts OpenAPI-typed requests when a handler is registered via server.use", async () => {
    server.use(
      http.get("/health", ({ response }) => {
        return response(200).json({ status: "ok", details: {} });
      }),
    );

    const client = createApiClient();
    const { data, error, response } = await client.GET("/health");

    expect(response.status).toBe(200);
    expect(error).toBeUndefined();
    expect(data).toEqual({ status: "ok", details: {} });
  });

  it("rejects unhandled requests due to onUnhandledRequest: 'error'", async () => {
    const client = createApiClient();

    await expect(client.GET("/health")).rejects.toThrow();
  });
});
