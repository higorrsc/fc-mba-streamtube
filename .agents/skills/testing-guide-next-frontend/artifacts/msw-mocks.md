> Part of the `testing-guide-next-frontend` skill (see `../SKILL.md`).

# MSW Mock Infrastructure (`mocks/*.ts`, `mocks/handlers/*.ts`)

## What to test

- **OpenAPI-typed MSW server wiring:** Verify `mocks/server.ts` intercepts outbound `nestjs-api` requests via `mocks/http.ts` (`createOpenApiHttp<paths>({ baseUrl: env.API_BASE_URL })`) and rejects unhandled requests when `onUnhandledRequest: "error"` is active.
- **Shared domain handler contracts:** When adding handlers in `mocks/handlers/` (e.g., auth, videos), verify reserved trigger fixtures return the expected status codes and OpenAPI-compliant payloads without colliding with Vitest defaults.

## Layer assignment

| Characteristic                                  | Unit    | Integration (Vitest `node` project)                | E2E (Playwright)                                     |
| ----------------------------------------------- | ------- | -------------------------------------------------- | ---------------------------------------------------- |
| `mocks/server.ts` + `mocks/http.ts` wiring      | ❌ Skip | ✅ Verify interception + unhandled-request failure | ✅ Exercised server-side via `instrumentation.ts`    |
| Domain handlers (`mocks/handlers/*.ts`)         | ❌ Skip | ✅ Exercised by BFF Route Handler integration tests | ✅ Exercised via reserved trigger fixtures           |

## Setup pattern

Place infrastructure integration tests in `mocks/__tests__/server.integration.spec.ts` (routed to the Vitest `node` project by `vitest.config.ts`).

```ts
// mocks/__tests__/server.integration.spec.ts
import { describe, expect, it } from "vitest";
import { createApiClient } from "@/lib/api/client";
import { http } from "@/mocks/http";
import { server } from "@/mocks/server";

describe("MSW server integration", () => {
  it("intercepts OpenAPI-typed requests registered via server.use", async () => {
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
});
```

## When to skip

- Do not write redundant tests duplicating every field of a static JSON fixture in `mocks/handlers/`.
- Do not create separate E2E-only handler forks — share `mocks/handlers/` between Vitest and `instrumentation.ts` using small, non-colliding trigger fixtures (per `next-frontend/AGENTS.md` §7).

## Examples from project

- `mocks/http.ts`: Configures `createOpenApiHttp<paths>({ baseUrl: env.API_BASE_URL })` from `openapi-msw`.
- `mocks/server.ts` & `mocks/handlers.ts`: Exports `setupServer(...handlers)` from `msw/node` combining `domainHandlers`.
- `mocks/__tests__/server.integration.spec.ts`: Verifies OpenAPI-typed `server.use(http.get(...))` interception and unhandled-request rejection.
