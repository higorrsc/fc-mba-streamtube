> Part of the `testing-guide-next-frontend` skill (see `../SKILL.md`).

# Stack-Specific Gotchas & Pitfalls

## 1. React 19 + Next.js 16 Async Server Components in Vitest

- **Pitfall:** Attempting `render(await MyAsyncPage())` in Vitest + `jsdom`. It fails as soon as the page renders nested async RSCs, `<Suspense>` streaming, or calls `cookies()`/`headers()`.
- **Fix:** Keep `page.tsx` thin, extract interactive logic into `"use client"` components (tested with Vitest + RTL), and test full RSC pages with Playwright E2E.

## 2. React 19 + Vitest 5 + `jsdom` Async & Strict Children Rules

- **Pitfall:** React 19 relies on modern concurrent scheduler timing; `screen.getBy*` immediately after an async interaction can fail, and Vitest 5 strictly rejects un-awaited async assertions. Additionally, React 19 throws `Objects are not valid as a React child` if a mocked component returns a raw object instead of JSX/function.
- **Fix:** Always use `await userEvent...` and `await screen.findBy*` / `await waitFor(...)` for async UI updates, and ensure any mocked component returns valid JSX.

## 3. Next.js 16 Async `params`, `cookies()`, and `headers()`

- **Pitfall:** Passing a plain object `{ params: { id: "1" } }` to a dynamic Route Handler or calling synchronous `cookies().get(...)` in tests.
- **Fix:** In Next.js 16, `params` in Route Handlers is a `Promise` (`{ params: Promise.resolve({ id: "1" }) }`), and `cookies()`/`headers()` from `next/headers` are `async`.

## 4. Module-Level `env` Evaluation (`@t3-oss/env-nextjs`)

- **Pitfall:** `lib/env.ts` validates `process.env` immediately at module import time. Mutating `process.env` or calling `vi.stubEnv(...)` after importing `env` or `createApiClient` has no effect.
- **Fix:** Call `vi.resetModules()` and `vi.stubEnv(...)` in `beforeEach`, then dynamically `await import("../env")` or `await import("../client")` inside the test (and `vi.unstubAllEnvs()` in `afterEach`).

## 5. Tailwind CSS v4 + `cn` (`lib/utils.ts`)

- **Pitfall:** Importing `cn` from `"cn"` directly instead of `"@/lib/utils"`, or mocking `cn` in tests.
- **Fix:** `lib/utils.ts` uses `createCn` to register custom `--text-*` (`text-heading-h1`, `text-body-md`, etc.) and `--shadow-*` (`shadow-card`, `shadow-focus-ring`, etc.) groups. Without `@/lib/utils`, `cn("text-heading-h1", "text-foreground")` treats `text-heading-h1` as a color and drops it.

## 6. Vitest Project Routing (`node` vs `jsdom`)

- **Pitfall:** Putting a component test outside `components/` or a node-only test inside `components/`. `vitest.config.ts` assigns `node` to `app/api`, `lib`, `mocks` and `jsdom` to `components`.
- **Fix:** Follow the colocated directory conventions in `references/file-conventions.md` (and add new folders like `hooks/` to the `jsdom` project in `vitest.config.ts` when introduced).

## 7. MSW `onUnhandledRequest`: `"error"` in Vitest vs. `"bypass"` in `instrumentation.ts`

- **Pitfall:** Copying `onUnhandledRequest: "error"` into `instrumentation.ts`, or leaving `"bypass"` in `vitest.setup.ts`.
- **Fix:** Vitest (`vitest.setup.ts`) uses `"error"` so unmocked `fetch` calls fail loudly; `instrumentation.ts` uses `"bypass"` so Next.js internal requests pass through.

## 8. Playwright Containerized Dev Server Rules

- **Pitfall:** Adding `webServer` to `playwright.config.ts`, running `npx playwright test` without starting the containerized dev server with `MSW_ENABLED=true`, or using `page.route()` to intercept `/api/**`.
- **Fix:** Never add `webServer` to `playwright.config.ts`. Start `MSW_ENABLED=true npm run dev` inside the container, run Playwright on the host targeting `http://localhost:3001`, and let real `/api/**` Route Handlers talk to server-side MSW.
