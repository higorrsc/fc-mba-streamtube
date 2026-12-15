# phase-02-auth-frontend — Progress

**Status:** in_progress
**SIs:** 21/21 completed

### SI-02.0.1 — Infra: install batch shadcn primitives

- **Status:** completed
- **Tests:** no tests
- **Observations:** none

### SI-02.0.2 — Tests shadcn batch (checkbox.tsx)

- **Status:** completed
- **Tests:** 4 passing
- **Observations:**
  - Used `fireEvent` with explicit `afterEach(cleanup)` instead of `@testing-library/user-event` (not installed in `package.json`).

### SI-02.0.3 — Custom-ui: icon-button.tsx

- **Status:** completed
- **Tests:** 4 passing
- **Observations:** none

### SI-02.0.4 — Custom-business simple group: back-link

- **Status:** completed
- **Tests:** 2 passing
- **Observations:** none

### SI-02.0.5 — Custom-business complex: password-visibility-toggle

- **Status:** completed
- **Tests:** 4 passing
- **Observations:** none

### SI-02.0.6 — Custom-business complex: password-strength-meter

- **Status:** completed
- **Tests:** 2 passing
- **Observations:** none

### SI-02.0.7 — Custom-business complex: terms-checkbox

- **Status:** completed
- **Tests:** 3 passing
- **Observations:** none

### SI-02.1 — Infra: instalar dependências de formulários e Playwright

- **Status:** completed
- **Tests:** no tests
- **Observations:**
  - Installed `react-hook-form`, `@hookform/resolvers`, and `@playwright/test` with `--legacy-peer-deps` due to `vitest@5.1.2` `peerOptional` `@types/node@"^22.0.0 || >=24.0.0"` vs `@types/node@^20` in `package.json`.

### SI-02.2 — BFF Auth Route Handlers, ponte de cookies e refresh single-flight

- **Status:** completed
- **Tests:** 18 passing
- **Observations:** none

### SI-02.3 — Fronteira de autenticação, `proxy.ts` e `AuthProvider`

- **Status:** completed
- **Tests:** 7 passing
- **Observations:**
  - Guarded `env.API_BASE_URL` in `mocks/http.ts` when `typeof window !== "undefined"` so `vitest.setup.ts` can load `mocks/server.ts` in `jsdom` tests.
  - Added `"__tests__/**/*.spec.ts"` to the `node` project `include` list in `vitest.config.ts`.

### SI-02.4.0 — Audit de drift: Tela de cadastro (`/signup`)

- **Status:** completed
- **Tests:** no tests
- **Observations:**
  - Audited against `screen-inventory-phase-02-auth-frontend.md` and DS files on disk (Figma MCP Starter plan rate limit reached; user approved option 2).

### SI-02.4a — Tela de cadastro (`/signup`) — visual shell

- **Status:** completed
- **Tests:** no tests
- **Observations:** none

### SI-02.4b — Tela de cadastro (`/signup`) — lógica & wiring

- **Status:** completed
- **Tests:** 8 passing (5 integration + 3 Playwright E2E)
- **Observations:**
  - Added `ResizeObserver` polyfill in `vitest.setup.ts` for Radix `Checkbox` in `jsdom`.
  - Scoped Tailwind v4 scanning in `app/globals.css` (`source("../app")` + `@source "../components"`) to avoid scanning `AGENTS.md` doc snippet `rounded-[var(--radius-*)]`.
  - Created `instrumentation.ts` and `tests/fixtures.ts` for server-side MSW in Playwright E2E and installed Chromium on host.

### SI-02.5.0 — Audit de drift: Tela de login (`/login`)

- **Status:** completed
- **Tests:** no tests
- **Observations:**
  - Audited against `screen-inventory-phase-02-auth-frontend.md` and DS files on disk (Figma MCP Starter plan rate limit reached).

### SI-02.5a — Tela de login (`/login`) — visual shell

- **Status:** completed
- **Tests:** no tests
- **Observations:**
  - Fixed pre-existing `onUnhandledRequest` → `onUnhandledFrame` in `next-frontend/instrumentation.ts` (from `SI-02.4b`) so `tsc --noEmit` and `npm run build` pass.
  - Legacy `next-frontend/components/LoginForm.tsx` is no longer imported by `app/login/page.tsx` (kept untouched as out-of-scope).

### SI-02.5b — Tela de login (`/login`) — lógica & wiring

- **Status:** completed
- **Tests:** 8 passing (5 integration + 3 Playwright E2E)
- **Observations:**
  - Wrapped `<LoginForm />` in `<Suspense>` in `next-frontend/app/login/page.tsx` for `useSearchParams()` compatibility with Next.js 16 `cacheComponents`.

### SI-02.6.0 — Audit de drift: Tela de solicitação de recuperação de senha (`/forgot-password`)

- **Status:** completed
- **Tests:** no tests
- **Observations:**
  - Audited against `screen-inventory-phase-02-auth-frontend.md` and DS files on disk (Figma MCP Starter plan rate limit reached).

### SI-02.6a — Tela de solicitação de recuperação de senha (`/forgot-password`) — visual shell

- **Status:** completed
- **Tests:** no tests
- **Observations:**
  - Used `AuthFooter` with `"Remember your password?"` / `"Sign in"` → `/login` (resolving the Figma `"Sign up"` copy inconsistency noted in the screen inventory).

### SI-02.6b — Tela de solicitação de recuperação de senha (`/forgot-password`) — lógica & wiring

- **Status:** completed
- **Tests:** 6 passing (4 integration + 2 Playwright E2E)
- **Observations:** none

### SI-02.7 — Fluxo de confirmação de conta (`/confirm-account`) e redefinição de senha (`/reset-password`)

- **Status:** completed
- **Tests:** 7 passing
- **Observations:** none

### SI-02.8 — Suíte E2E Playwright para fluxos de autenticação com `nestjs-api` e Mailpit

- **Status:** completed
- **Tests:** 3 passing (1 session/proxy + 2 live nestjs-api/Mailpit E2E)
- **Observations:** none
