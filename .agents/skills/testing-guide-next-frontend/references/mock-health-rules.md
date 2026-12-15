> Part of the `testing-guide-next-frontend` skill (see `../SKILL.md`).

# Mock Health Rules & Boundary Principle

## The Boundary Rule in `next-frontend`

**Mock across system and Next.js runtime boundaries, not within your own component tree.**

| Dependency Type                                                               | In Vitest (Unit / Integration) | Why                                                                                                    |
| ----------------------------------------------------------------------------- | ------------------------------ | ------------------------------------------------------------------------------------------------------ |
| **Outbound HTTP to `nestjs-api`**                                             | **Mock via `msw/node` + `openapi-msw`** | Exercises real `fetch`, headers, status checks, and OpenAPI schema types without hitting a live backend. |
| **Next.js runtime modules (`next/navigation`, `next/headers`, `next/cache`)** | **Mock via `vi.mock`**         | `useRouter`, `cookies()`, `headers()`, and `revalidatePath()` throw outside a Next.js request context. |
| **Configured utilities & styling libs (`cn` in `lib/utils.ts`, `cva`, `env`)**| **Use REAL**                   | `createCn` and `createEnv` encode project-specific contracts; mocking hides real bugs.                 |
| **Child UI primitives (`Button`, `Input`, `Label`, `Card`)**                  | **Use REAL**                   | Mocking child components turns component integration tests into brittle wiring tests.                  |
| **Global `fetch` in BFF Route Handlers / Client Components**                  | **Do NOT mock with `vi.fn()`** | `vi.fn()` bypasses `Request`/`Response` construction and header handling; use `msw/node` instead.      |
| **Global `fetch` in low-level `fetch` wrapper unit tests (`lib/bff/client.ts`, `lib/api/client.ts`)** | **Acceptable (`vi.stubGlobal`)** | When unit testing the `fetch` wrapper itself in isolation, stubbing `fetch` with `vi.unstubAllGlobals()` in `afterEach` is clean and focused. |

---

## Litmus Test

Before adding a `vi.mock(...)`:

1. Can you describe the **observable behavior** this test validates without referencing mock call counts? If not, you are testing wiring, not behavior.
2. Does the test require 3+ mocks to set up? That signals either an oversized component that should be split, or a Server Component flow that belongs in Playwright E2E.

---

## Framework-Specific Mocking Patterns

### `next/navigation` (for Client Components)

```ts
import { vi } from "vitest";

const mockPush = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mockPush,
    replace: vi.fn(),
    prefetch: vi.fn(),
    back: vi.fn(),
  }),
  usePathname: () => "/login",
  useSearchParams: () => new URLSearchParams(),
}));
```

### `next/headers` (for BFF Route Handlers & Server Actions)

```ts
import { vi } from "vitest";

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === "token" ? { name, value: "mock-token" } : undefined,
    set: vi.fn(),
    delete: vi.fn(),
  }),
  headers: async () => new Headers({ "x-forwarded-for": "127.0.0.1" }),
}));
```

Note: In Next.js 16, `cookies()` and `headers()` are `async` functions returning Promises.
