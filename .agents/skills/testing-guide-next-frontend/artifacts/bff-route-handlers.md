> Part of the `testing-guide-next-frontend` skill (see `../SKILL.md`).

# BFF Route Handlers (`app/api/**/route.ts`)

> **Status:** Proactive guide — no `app/api/` routes exist yet in `next-frontend`. Follow this pattern as soon as the first BFF Route Handler is added.

## What to test

- **HTTP contract & status mapping:** `200`/`201` success payloads, `400` malformed request body, `401`/`403` upstream auth failures, `500`/`502` upstream errors from `nestjs-api`.
- **Header & cookie handling:** forwarding auth headers/cookies to `nestjs-api`, setting `Set-Cookie` / `iron-session` cookies on login/logout responses.
- **Dynamic route `params`:** in Next.js 16, `params` is a `Promise<...>` passed as the second handler argument.

## Layer assignment

| Characteristic                         | Unit                                                  | Integration (Vitest + `msw/node`)                                                                   | E2E (Playwright)                  |
| -------------------------------------- | ----------------------------------------------------- | --------------------------------------------------------------------------------------------------- | --------------------------------- |
| BFF Route Handler calling `nestjs-api` | ❌ Skip (`vi.fn()` fetch mocks hide header/JSON bugs) | ✅ Primary — invoke `GET`/`POST` directly with `NextRequest`, intercept `nestjs-api` via `msw/node` | ✅ Covered via full browser flows |

## Setup pattern

Place tests in `app/api/<route>/__tests__/route.integration.spec.ts`. `vitest.config.ts` already routes `app/api/**/*.integration.spec.ts` to the `node` project. Per `next-frontend/AGENTS.md` §7, **invoke the exported handler function directly** and **intercept outbound `nestjs-api` calls with `msw/node`** using `http` from `@/mocks/http` and `server` from `@/mocks/server`.

```ts
// app/api/auth/login/__tests__/route.integration.spec.ts
import { describe, it, expect } from "vitest";
import { NextRequest } from "next/server";
import { http } from "@/mocks/http";
import { server } from "@/mocks/server";
import { POST } from "../route";

describe("POST /api/auth/login", () => {
  it("returns 200 and forwards auth response on valid credentials", async () => {
    const request = new NextRequest("http://localhost:3001/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "user@example.com", password: "secret" }),
    });

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toHaveProperty("user");
  });

  it("propagates 401 when nestjs-api rejects credentials", async () => {
    server.use(
      http.post("/auth/login", ({ response }) => {
        return response(401).json({
          statusCode: 401,
          error: "UNAUTHORIZED",
          message: "Invalid credentials",
        });
      }),
    );

    const request = new NextRequest("http://localhost:3001/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "user@example.com", password: "wrong" }),
    });

    const response = await POST(request);
    expect(response.status).toBe(401);
  });

  // For dynamic routes in Next.js 16:
  // const res = await GET(req, { params: Promise.resolve({ id: "123" }) });
});
```

## When to skip

- Do not write separate unit tests mocking `fetch` with `vi.fn()` — the `msw/node` integration test covers both handler logic and real `fetch` serialization.
- Do not test Next.js internal `NextResponse.json()` serialization mechanics.

## Examples from project

- None yet (`app/api/` not yet created). Planned first usage: BFF `/api/auth/login` integrating `LoginForm.tsx` and `createApiClient` with `nestjs-api` (`/auth/login`).
