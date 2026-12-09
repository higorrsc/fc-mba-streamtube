> Part of the `testing-guide-next-frontend` skill (see `../SKILL.md`).

# External Systems Strategy

`next-frontend` does not own a database or message broker directly; its external boundaries are the backend API (`nestjs-api`), browser session/cookies, and static assets.

| External System                                     | Layer              | Strategy                        | Implementation / Notes                                                                                                                                                 |
| --------------------------------------------------- | ------------------ | ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`nestjs-api`** (from BFF Route Handlers & Client) | Vitest Integration | **Fake (`msw/node`)**           | Intercept outbound HTTP requests via `mocks/handlers.ts` and `mocks/server.ts`. Never hit live `nestjs-api` (`http://host.docker.internal:3000`).                      |
| **`nestjs-api`** (from Playwright E2E)              | Playwright E2E     | **Fake (`page.route()` / MSW)** | Use `page.route()` (or MSW) for fast, deterministic frontend E2E tests. Reserve live `nestjs-api` container calls only for explicit full-stack smoke suites if needed. |
| **Browser Cookies / Session (`next/headers`)**      | Vitest Integration | **Fake / Mock (`vi.mock`)**     | Mock `cookies()` and `headers()` from `next/headers` in `vitest.setup.ts` or per-test when testing BFF Route Handlers or Server Actions.                               |
| **Browser Cookies / `localStorage`**                | Playwright E2E     | **Real (Browser Context)**      | Use real browser storage and Playwright `storageState` to persist authenticated sessions across E2E specs without repeating UI login.                                  |

---

## MSW (`msw/node`) Setup Pattern

Per `next-frontend/AGENTS.md` §2 & §7, place MSW files in `mocks/`:

```ts
// mocks/handlers.ts
import { http, HttpResponse } from "msw";

const API_BASE =
  process.env.NESTJS_API_URL ?? "http://host.docker.internal:3000";

export const handlers = [
  http.post(`${API_BASE}/auth/login`, async () => {
    return HttpResponse.json({
      accessToken: "mock-jwt-token",
      user: { id: "user-1", email: "user@example.com" },
    });
  }),
];
```

```ts
// mocks/server.ts
import { setupServer } from "msw/node";
import { handlers } from "./handlers";

export const server = setupServer(...handlers);
```

Lifecycle hooks in `vitest.setup.ts`:

```ts
import { beforeAll, afterEach, afterAll } from "vitest";
import { server } from "./mocks/server";

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());
```

Using `onUnhandledRequest: "error"` guarantees tests fail immediately if code makes an unmocked outbound HTTP request.
