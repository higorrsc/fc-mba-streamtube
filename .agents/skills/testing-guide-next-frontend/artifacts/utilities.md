> Part of the `testing-guide-next-frontend` skill (see `../SKILL.md`).

# Utilities, Env & API/BFF Clients (`lib/*.ts`, `lib/api/*.ts`, `lib/bff/*.ts`)

## What to test

- **Configured dependency contracts:** Custom configuration passed to libraries — e.g., `createCn` in `lib/utils.ts` extending Tailwind v4 `font-size` and `shadow` groups, and `createEnv` in `lib/env.ts` (`@t3-oss/env-nextjs` + Zod URL validation and `SKIP_ENV_VALIDATION`).
- **Low-level fetch wrappers & response branching:** `bffFetch` in `lib/bff/client.ts` (200 JSON `{ data, response }`, `204 No Content` skipping `.json()`, 4xx/5xx `{ error: ApiErrorEnvelope, response }`) and `createApiClient` in `lib/api/client.ts` (`env.API_BASE_URL`, forwarded headers, error mapping).
- **Pure functions with branching, calculations, or edge cases:** Date/duration formatters, URL builders, validation helpers, error mappers.

## Layer assignment

| Characteristic                                           | Unit (Vitest `node` project)                                       | Integration | E2E |
| -------------------------------------------------------- | ------------------------------------------------------------------ | ----------- | --- |
| Configured lib (`createCn` in `lib/utils.ts`, `lib/env.ts`) | ✅ Test real configured instance against valid/invalid/edge cases | —           | —   |
| Low-level `fetch` wrappers (`bffFetch`, `createApiClient`) | ✅ Test response/error/header branching (with `vi.stubGlobal("fetch", ...)` or MSW) | — | — |
| Pure function with branching / formatting / edge cases   | ✅ Test branches, null/empty/boundary inputs                       | —           | —   |
| Single-path passthrough helper (no branching, no config) | ❌ Skip                                                            | —           | —   |

## Setup pattern

Place unit tests in `lib/__tests__/<module>.spec.ts` (or `lib/<subpkg>/__tests__/<module>.spec.ts`). Vitest's `node` project picks up `lib/**/*.spec.ts`.

For modules that evaluate `process.env` at import time (`lib/env.ts`, `lib/api/client.ts`), reset modules and stub env vars per test:

```ts
// lib/__tests__/env.spec.ts
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("env", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.unstubAllEnvs();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("throws when API_BASE_URL is malformed", async () => {
    vi.stubEnv("API_BASE_URL", "not-a-valid-url");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "http://localhost:3001");
    vi.stubEnv("SKIP_ENV_VALIDATION", "");

    await expect(import("../env")).rejects.toThrow(/Invalid environment variables/i);
  });
});
```

For `cn` (`lib/utils.ts`), test the real configured function directly:

```ts
// lib/__tests__/utils.spec.ts
import { describe, it, expect } from "vitest";
import { cn } from "../utils";

describe("cn", () => {
  it("preserves custom font-size tokens alongside text color classes", () => {
    const result = cn("text-heading-h1", "text-foreground");
    expect(result).toContain("text-heading-h1");
    expect(result).toContain("text-foreground");
  });
});
```

## When to skip

- Do not test trivial one-line re-exports (`lib/bff/index.ts`) or generated types (`lib/api/schema.d.ts`).
- Never mock `cn` or `env` schema validation — their value is the configured contract.

## Examples from project

- `lib/env.ts`: Validates `API_BASE_URL` and `NEXT_PUBLIC_APP_URL` via `@t3-oss/env-nextjs` + Zod → **Unit test** (`lib/__tests__/env.spec.ts`).
- `lib/api/client.ts`: Wraps `openapi-fetch` `createClient<paths>` with `env.API_BASE_URL` and custom headers → **Unit test** (`lib/api/__tests__/client.spec.ts`).
- `lib/bff/client.ts`: Handles `200`, `204`, and `ApiErrorEnvelope` responses → **Unit test** (`lib/bff/__tests__/client.spec.ts`).
- `lib/utils.ts`: Configures `createCn` (`cn` `^0.5.2`) with custom `font-size` and `shadow` groups → **Unit test** (`lib/__tests__/utils.spec.ts`).
