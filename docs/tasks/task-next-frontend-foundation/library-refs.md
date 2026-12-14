---
libs:
  "@t3-oss/env-nextjs":
    version: "latest"
    context7_id: "/t3-oss/t3-env"
    fetched_at: "2026-12-14T13:39:20-03:00"
  zod:
    version: "^4"
    context7_id: "/websites/zod_dev"
    fetched_at: "2026-12-14T13:39:20-03:00"
  "openapi-fetch":
    version: "latest"
    context7_id: "/openapi-ts/openapi-typescript"
    fetched_at: "2026-12-14T13:39:20-03:00"
  "openapi-typescript":
    version: "latest"
    context7_id: "/openapi-ts/openapi-typescript"
    fetched_at: "2026-12-14T13:39:20-03:00"
  "openapi-msw":
    version: "latest"
    context7_id: "/christoph-fricke/openapi-msw"
    fetched_at: "2026-12-14T13:39:20-03:00"
  msw:
    version: "^2"
    context7_id: "/websites/mswjs_io"
    fetched_at: "2026-12-14T13:39:20-03:00"
  vitest:
    version: "^4"
    context7_id: "/websites/vitest_dev"
    fetched_at: "2026-12-14T13:39:20-03:00"
sources_mtime:
  docs/decisions/technical-decisions-next-frontend-foundation.md: "2026-12-14T13:39:20-03:00"
---

# Library References — task-next-frontend-foundation

### @t3-oss/env-nextjs

- Source: `/t3-oss/t3-env`
- Use `createEnv` from `@t3-oss/env-nextjs` with `zod` schemas for `server` and `client` (`NEXT_PUBLIC_*` prefix enforced at type level).
- For Next.js >= 13.4.4 (including Next.js 16), use `experimental__runtimeEnv` listing only `client` variables so `server` secrets are never bundled to the client:

```ts
import { createEnv } from "@t3-oss/env-nextjs";
import * as z from "zod";

export const env = createEnv({
  server: {
    API_BASE_URL: z.url(),
  },
  client: {
    NEXT_PUBLIC_APP_URL: z.url(),
  },
  experimental__runtimeEnv: {
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
  },
});
```

### zod

- Source: `/websites/zod_dev`
- `z.object(...)` defines strict schemas; `z.url()` validates WHATWG-compatible URLs (including `http://localhost:3001` and `http://host.docker.internal:3000`, whereas `z.httpUrl()` requires a public domain regex and would reject `localhost` / single-label Docker hostnames).
- Use `z.url()` (not `z.httpUrl()`) for local/Docker URLs like `http://host.docker.internal:3000` and `http://localhost:3001`.

### openapi-typescript

- Source: `/openapi-ts/openapi-typescript`
- CLI generates TypeScript definitions (`paths`, `components`, `operations`) from static OpenAPI JSON:
  `npx openapi-typescript ../nestjs-project/openapi.json -o ./lib/api/schema.d.ts`

### openapi-fetch

- Source: `/openapi-ts/openapi-typescript`
- Companion typed client over native `fetch` consuming generated `paths`:

```ts
import createClient from "openapi-fetch";
import type { paths } from "./schema";

const client = createClient<paths>({ baseUrl: env.API_BASE_URL });
const { data, error, response } = await client.GET("/auth/me");
```

- Returns `{ data, error, response }` where `data` is populated on `2xx` and `error` on `4xx`/`5xx`/`default`.

### openapi-msw

- Source: `/christoph-fricke/openapi-msw`
- `createOpenApiHttp<paths>({ baseUrl })` wraps MSW's `http` with full type inference from `openapi-typescript` `paths`:

```ts
import { createOpenApiHttp } from "openapi-msw";
import type { paths } from "@/lib/api/schema";

export const http = createOpenApiHttp<paths>({ baseUrl: env.API_BASE_URL });
```

- Supports `http.get`, `http.post`, `http.put`, `http.patch`, `http.delete`, plus `http.untyped` for non-OpenAPI routes.

### msw

- Source: `/websites/mswjs_io`
- Node integration via `setupServer(...handlers)` from `msw/node`.
- Vitest `setupFiles` lifecycle:

```ts
import { beforeAll, afterEach, afterAll } from "vitest";
import { server } from "./mocks/server";

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());
```

### vitest

- Source: `/websites/vitest_dev`
- Supports `test.projects` in `vitest.config.ts` to run BFF/Node tests (`environment: "node"`) and Component/DOM tests (`environment: "jsdom"`) in the same test suite, inheriting root `setupFiles` and `resolve.alias`.
