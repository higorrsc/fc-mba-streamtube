> Part of the `testing-guide-next-frontend` skill (see `../SKILL.md`).

# File Conventions & Execution

## Directory & Naming Conventions (per `next-frontend/AGENTS.md` §7)

| Scope                                | Tooling                        | Location                                    | File Naming                                                   |
| ------------------------------------ | ------------------------------ | ------------------------------------------- | ------------------------------------------------------------- |
| **Unit**                             | Vitest                         | `__tests__/` colocated next to the artifact | `*.spec.ts` (or `*.spec.tsx` for JSX)                         |
| **Component / Page Integration**     | Vitest + React Testing Library | `__tests__/` colocated next to the artifact | `*.integration.spec.ts` (or `*.integration.spec.tsx` for JSX) |
| **BFF Route Handlers (Integration)** | Vitest + MSW (`msw/node`)      | `__tests__/` colocated next to `route.ts`   | `*.integration.spec.ts`                                       |
| **End-to-End (E2E)**                 | Playwright                     | `next-frontend/tests/` (project root)       | `*.e2e.spec.ts`                                               |
| **MSW Fake API**                     | MSW (`msw/node`)               | `next-frontend/mocks/`                      | `handlers.ts`, `server.ts`                                    |

### Examples

- `lib/__tests__/utils.spec.ts`
- `components/__tests__/LoginForm.integration.spec.tsx`
- `components/ui/__tests__/button.integration.spec.tsx`
- `app/api/auth/login/__tests__/route.integration.spec.ts`
- `tests/login.e2e.spec.ts`

---

## Recommended Tooling Configuration (When Initializing Test Runner)

`next-frontend` does not yet have Vitest or Playwright installed in `package.json`. When setting them up:

- **Vitest (`vitest.config.ts`):** Use `@vitejs/plugin-react` and `vite-tsconfig-paths` (so `@/*` resolves from `tsconfig.json` without duplicating `paths`), `environment: "jsdom"` by default, and per-file `// @vitest-environment node` docblocks for BFF Route Handlers (`app/api/**/route.ts`).
- **Playwright (`playwright.config.ts`):** Point `testDir` to `"./tests"`, `testMatch` to `**/*.e2e.spec.ts`, and `baseURL` to `"http://localhost:3000"` (inside the container).

---

## Container-Only Execution Rules

Per `next-frontend/AGENTS.md`, **all** `npm`, `npx`, `node`, `tsc`, `eslint`, `vitest`, and `playwright` commands must run inside the `next-frontend` Docker container (`node:26.13.0-slim`):

```bash
# Unit & integration tests
docker compose exec next-frontend npx vitest run

# Playwright E2E tests
docker compose exec next-frontend npx playwright test

# Full verification before finishing a task
docker compose exec next-frontend sh -c "npx tsc --noEmit && npm run lint && npx vitest run && npm run build"
```

---

## Coverage Philosophy: Pragmatic

- Focus tests on business logic, interactive client behavior, BFF API contracts, configured utilities, and critical user flows.
- Do **not** chase arbitrary percentage targets by writing tests for static Server Components, thin `shadcn/ui` wrappers, or SVG icons.
