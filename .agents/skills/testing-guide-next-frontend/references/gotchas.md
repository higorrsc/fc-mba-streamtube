> Part of the `testing-guide-next-frontend` skill (see `../SKILL.md`).

# Stack-Specific Gotchas & Pitfalls

## 1. React 19 + Next.js 16 Async Server Components in Vitest

- **Pitfall:** Attempting `render(await MyAsyncPage())` in Vitest + `jsdom`. It fails as soon as the page renders nested async RSCs, `<Suspense>` streaming, or calls `cookies()`/`headers()`.
- **Fix:** Keep `page.tsx` thin, extract interactive logic into `"use client"` components (tested with Vitest + RTL), and test full RSC pages with Playwright E2E.

## 2. Next.js 16 Async `params`, `cookies()`, and `headers()`

- **Pitfall:** Passing a plain object `{ params: { id: "1" } }` to a dynamic Route Handler or calling synchronous `cookies().get(...)` in tests.
- **Fix:** In Next.js 16, `params` in Route Handlers is a `Promise` (`{ params: Promise.resolve({ id: "1" }) }`), and `cookies()`/`headers()` from `next/headers` are `async`.

## 3. Tailwind CSS v4 + `cn` (`lib/utils.ts`)

- **Pitfall:** Importing `cn` from `"cn"` directly instead of `"@/lib/utils"`, or mocking `cn` in tests.
- **Fix:** `lib/utils.ts` uses `createCn` to register custom `--text-*` (`text-heading-h1`, `text-body-md`, etc.) and `--shadow-*` (`shadow-card`, `shadow-focus-ring`, etc.) groups. Without `@/lib/utils`, `cn("text-heading-h1", "text-foreground")` treats `text-heading-h1` as a color and drops it.

## 4. `next/image` and `next/font/google` in Vitest

- **Pitfall:** Components using `<Image priority />` (e.g., `BrandLogo.tsx`) or layouts importing `next/font/google` can emit React DOM warnings (`priority` boolean attribute) or fail in `jsdom` if not handled.
- **Fix:** If `<Image>` causes warnings in Client Component tests, stub `next/image` minimally in `vitest.setup.ts` to strip Next-only props (`priority`, `fill`, `placeholder`) before rendering `<img>`. Do not unit test `app/layout.tsx` (`next/font/google`).

## 5. MSW `onUnhandledRequest: "error"`

- **Pitfall:** Leaving `onUnhandledRequest` at its default (`"bypass"`) lets unexpected real network requests escape during tests, causing slow hangs or false passes.
- **Fix:** Always configure `server.listen({ onUnhandledRequest: "error" })` in `vitest.setup.ts` so any unmocked `fetch` fails loudly.

## 6. Playwright Against `next dev` vs `next start`

- **Pitfall:** Running Playwright E2E tests against `next dev` (Turbopack HMR) causes intermittent timeouts while routes compile on-the-fly.
- **Fix:** Configure Playwright's `webServer` to run `npm run build && npm run start` (or test against a built production server), and use web-first assertions (`await expect(locator).toBeVisible()`) instead of `page.waitForTimeout()`.

## 7. Docker Container Networking & Host Execution

- **Pitfall:** Running `npx vitest` or `npx tsc` on the host machine (different Node version than `node:26.13.0-slim`), or using `localhost:3000` inside container code to reach `nestjs-api`.
- **Fix:** Always run commands via `docker compose exec next-frontend ...`. In server-side `next-frontend` code, reach `nestjs-api` via `http://host.docker.internal:3000` (configured in `compose.yaml` `extra_hosts`).
