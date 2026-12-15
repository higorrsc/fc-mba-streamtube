> Part of the `testing-guide-next-frontend` skill (see `../SKILL.md`).

# External Systems Strategy

`next-frontend` does not own a database or message broker directly; its external boundaries are the backend API (`nestjs-api`), browser session/cookies, and static assets.

| External System                                     | Layer              | Strategy                                                               | Implementation / Notes                                                                                                                                                              |
| --------------------------------------------------- | ------------------ | ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`nestjs-api`** (from BFF Route Handlers & Client) | Vitest Integration | **Fake (`msw/node` + `openapi-msw`)**                                  | Intercept outbound HTTP requests via `mocks/http.ts`, `mocks/handlers/`, and `mocks/server.ts`. Never hit live `nestjs-api` (`http://host.docker.internal:3000`).                   |
| **`nestjs-api`** (from Playwright E2E)              | Playwright E2E     | **Fake (server-side `msw/node` via `instrumentation.ts`)**             | Real browser → real Next.js RSC & `/api/**` Route Handlers → upstream `nestjs-api` faked server-side when `MSW_ENABLED=true`. Never use `page.route()` to intercept `/api/**`.       |
| **Browser Cookies / Session (`next/headers`)**      | Vitest Integration | **Fake / Mock (`vi.mock`)**                                            | Mock `cookies()` and `headers()` from `next/headers` or pass `NextRequest` headers when testing BFF Route Handlers or Server Actions.                                               |
| **Browser Cookies (`iron-session`)**                | Playwright E2E     | **Real (Browser Context)**                                             | Real `iron-session` cookies are set by `/api/**` Route Handlers in Playwright E2E so auth/session flows are genuinely tested end-to-end.                                            |

---

## Shared MSW (`msw/node` + `openapi-msw`) Architecture

Per `next-frontend/AGENTS.md` §7, Vitest and Playwright E2E share the exact same `mocks/` upstream handler set:

```ts
// mocks/http.ts
import { createOpenApiHttp } from "openapi-msw";
import { env } from "@/lib/env";
import type { paths } from "@/lib/api/schema";

export const http = createOpenApiHttp<paths>({ baseUrl: env.API_BASE_URL });
```

```ts
// mocks/handlers.ts
import type { RequestHandler } from "msw";
import { domainHandlers } from "./handlers/index";

export const handlers: RequestHandler[] = [...domainHandlers];
```

```ts
// mocks/server.ts
import { setupServer } from "msw/node";
import { handlers } from "./handlers";

export const server = setupServer(...handlers);
```

### Vitest vs. E2E Lifecycle

- **Vitest (`vitest.setup.ts`):** Starts `server.listen({ onUnhandledRequest: "error" })` in `beforeAll`, calls `server.resetHandlers()` in `afterEach`, and `server.close()` in `afterAll`. Any unhandled `fetch` fails the test immediately.
- **Playwright E2E (`instrumentation.ts`):** When `NEXT_RUNTIME === "nodejs"` and `MSW_ENABLED === "true"`, `register()` dynamically imports `mocks/server.ts` and calls `server.listen({ onUnhandledRequest: "bypass" })`. Per-scenario outcomes use small, reserved trigger fixtures in `mocks/handlers/` (e.g., `email: "conflict@example.com"` → `409`) that do not collide with Vitest fixture values.
