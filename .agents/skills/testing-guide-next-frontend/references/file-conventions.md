> Part of the `testing-guide-next-frontend` skill (see `../SKILL.md`).

# File Conventions & Execution

## Directory & Naming Conventions (per `next-frontend/AGENTS.md` §7)

The file suffix is a contract: it drives the runner (Vitest vs. Playwright), where the file lives, and what external I/O is allowed inside it.

| Scope                                | Tooling                        | Location                                    | File Naming                                                   |
| ------------------------------------ | ------------------------------ | ------------------------------------------- | ------------------------------------------------------------- |
| **Unit**                             | Vitest (`node` / `jsdom`)      | `__tests__/` colocated next to the artifact | `*.spec.ts` (or `*.spec.tsx` for JSX)                         |
| **Component / Page Integration**     | Vitest + React Testing Library | `__tests__/` colocated next to the artifact | `*.integration.spec.ts` (or `*.integration.spec.tsx` for JSX) |
| **BFF Route Handlers (Integration)** | Vitest + MSW (`msw/node`)      | `__tests__/` colocated next to `route.ts`   | `*.integration.spec.ts`                                       |
| **End-to-End (E2E)**                 | Playwright                     | `next-frontend/tests/` (project root)       | `*.e2e.spec.ts`                                               |
| **MSW Fake API**                     | MSW (`msw/node` + `openapi-msw`) | `next-frontend/mocks/`                    | `http.ts`, `handlers.ts`, `server.ts`, `handlers/*.ts`        |

### Examples

- `lib/__tests__/env.spec.ts`
- `lib/api/__tests__/client.spec.ts`
- `lib/bff/__tests__/client.spec.ts`
- `mocks/__tests__/server.integration.spec.ts`
- `components/__tests__/LoginForm.integration.spec.tsx`
- `components/ui/__tests__/button.integration.spec.tsx`
- `app/api/auth/login/__tests__/route.integration.spec.ts`
- `tests/login.e2e.spec.ts`

---

## Vitest Configuration (`vitest.config.ts` & `vitest.setup.ts`)

Vitest `^5.1.2` is configured with `@vitejs/plugin-react`, `@/*` path alias resolution, `vitest.setup.ts` (`@testing-library/jest-dom/vitest` + `mocks/server.ts`), and **two projects**:

- **`node` (`environment: "node"`):** `app/api/**/*.spec.ts`, `app/api/**/*.integration.spec.ts`, `lib/**/*.spec.ts`, `lib/**/*.integration.spec.ts`, `mocks/**/*.spec.ts`, `mocks/**/*.integration.spec.ts`
- **`jsdom` (`environment: "jsdom"`):** `components/**/*.spec.{ts,tsx}`, `components/**/*.integration.spec.{ts,tsx}`

---

## Execution Rules (Docker vs. Host)

Per `next-frontend/AGENTS.md`:

- **Vitest, TypeScript, ESLint, Build** run **inside the `next-frontend` Docker container**:
  ```bash
  # Run all Vitest tests
  docker compose exec next-frontend npm test

  # Run a single Vitest file
  docker compose exec next-frontend npm test -- lib/__tests__/env.spec.ts

  # Full verification before finishing a task
  docker compose exec next-frontend sh -c "npx tsc --noEmit && npm run lint && npm test && npm run build"
  ```
- **Playwright E2E** runs **on the host** targeting the containerized dev server (`http://localhost:3001`) started with `MSW_ENABLED=true`:
  ```bash
  # 1. Ensure container is up & start dev server with MSW enabled
  docker compose up -d
  docker compose exec -d next-frontend sh -c "MSW_ENABLED=true npm run dev"
  curl --retry 15 --retry-delay 2 --retry-connrefused -I http://localhost:3001

  # 2. Run Playwright on the host
  npx playwright test
  ```

---

## Coverage Philosophy: Pragmatic

- Focus tests on business logic, interactive client behavior, API/BFF/env contracts, configured utilities, and critical user flows.
- Do **not** chase arbitrary percentage targets by writing tests for static Server Components, thin `shadcn/ui` wrappers, or SVG icons.
