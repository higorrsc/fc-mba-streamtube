# next-frontend — Architecture, Environment, Testing & `figma-design-to-code` Guide

## Environment Startup Verification

**Default behavior:** starting the environment means starting **only the container** — **never** start the Next.js dev server (`npm run dev`) unless the user explicitly asks to run/serve the project (e.g., "rode o projeto", "suba o servidor", "run the app").

After starting the container, always confirm it is up before proceeding (commands run from `next-frontend/`, or with `-f next-frontend/compose.yaml` from the repo root):

```bash
docker compose ps   # next-frontend must show status "running"
```

The base image's command is `tail -f /dev/null` (`Dockerfile.dev`), so the container stays alive **without** booting Next. The dev server is only started on demand via `docker compose exec`.

If the dev server has been started, verify it actually serves before claiming success:

```bash
curl -I http://localhost:3001   # expect HTTP/1.1 200 OK
```

Only start the Next.js dev server (`npm run dev`) when the user **explicitly** asks to run the application — never as part of "start the environment".

## Development Environment

This project runs inside Docker (`next-frontend/compose.yaml`, `Dockerfile.dev` with `node:26.13.0-slim`). Always use the container for development:

```bash
# Start container (from next-frontend/)
docker compose up -d

# Install dependencies (first time only)
docker compose exec next-frontend npm install

# Run the dev server (Turbopack)
docker compose exec next-frontend npm run dev
```

Services:

- `next-frontend` — Next.js App Router (`node:26.13.0-slim`, workdir `/home/node/app`, volume `.:/home/node/app`), container port `3000` mapped to host port `3001` (`http://localhost:3001`)
- `extra_hosts` (`host.docker.internal:host-gateway`) — allows server-side code inside `next-frontend` to reach host-exposed services (e.g., `nestjs-api` on `http://host.docker.internal:3000`)

All verification and teardown commands run on the **host machine**:

```bash
# Verify Next.js is running
curl -I http://localhost:3001

# Check container logs
docker compose logs next-frontend

# Tear down the environment
docker compose down
```

## Commands

**Strict rule:** every `npm`, `npx`, `node`, `tsc`, and `eslint` command runs **inside the container**, never on the host. Running on the host risks Node version divergence (`node:26.13.0-slim` in container) and produces results that do not reflect the container environment.

### Container-only commands (always prefix with `docker compose exec next-frontend`)

```bash
npm run dev                              # Dev server with Turbopack (run in background)
npm run build                            # Production build to .next/
npm run start                            # Run production server (run in background)

npx tsc --noEmit                         # Type-check (required before declaring a task done)
npm run lint                             # eslint (core-web-vitals + typescript)
npm test                                 # Vitest — unit & integration (vitest run)
npm run test:watch                       # Vitest watch mode (run in background)
npm run openapi:types                    # Regenerate lib/api/schema.d.ts from ../nestjs-project/openapi.json
npx shadcn@latest add <component>        # Add a shadcn primitive — respects components.json
```

### Host-only commands (Docker / connectivity probes)

```bash
docker compose ps
docker compose logs next-frontend
curl -I http://localhost:3001
```

**E2E tests run on the host (not inside any container).** Run them with `npx playwright test`:

```bash
# Run all E2E tests
npx playwright test

# Run a specific test file
npx playwright test tests/smoke.e2e.spec.ts

# Open the HTML report after a run
npx playwright show-report
```

## Long-running Processes

Commands that never exit (`npm run dev`, `npm run start`, `npm run test:watch`, and any other persistent process) must be run **in background** — otherwise the agent blocks indefinitely waiting for the process to return. After starting the dev server in background, validate with `curl -I http://localhost:3001`.

## Architecture & Configuration

- **App Router (`app/`):** Server Components by default (`layout.tsx`, `page.tsx`, `login/page.tsx`); isolate interactive state, `useState`/`useEffect`/refs, browser APIs, and event handlers into `"use client"` leaf components (`components/LoginForm.tsx`). Keep client boundaries as deep in the tree as possible. Prefer Server Components for data loading — keeps payloads small and avoids client-side waterfalls.
- **Strict BFF Model (`app/api/` & `lib/bff/`):** The browser **never** talks to the NestJS API directly. All client traffic flows through same-origin Route Handlers under `app/api/**`, which proxy to the upstream NestJS API server-side. This eliminates CORS, keeps the backend URL out of the client bundle, and provides a single integration surface for MSW-based BFF tests:
  - **From the browser (Client Components):** fetch from same-origin Route Handlers only (e.g., `fetch("/api/videos")` via `bffFetch` in `lib/bff/client.ts`). Direct calls to the NestJS API from the browser are forbidden.
  - **From the server (Route Handlers, RSC, Server Actions):** read the upstream URL from `env.API_BASE_URL` (see `lib/env.ts`) and use `createApiClient` (`lib/api/client.ts`). The Route Handler is the only layer that knows the backend address.
- **OpenAPI Contract — Single Source of Truth:** Every wire shape in `next-frontend/` (Route Handler requests/responses, MSW fixtures, BFF↔component types) is derived from the upstream OpenAPI 3.x spec via generated types. No DTO is hand-duplicated on the frontend; if a shape isn't in `paths` or `components`, it doesn't exist.
  - Contract chain: `../nestjs-project/openapi.json` → `lib/api/schema.d.ts` (generated by `npm run openapi:types`, do not edit manually) → `paths` / `components` → consumers (`lib/api/client.ts` via `openapi-fetch`, `lib/bff/client.ts`, `mocks/http.ts` via `openapi-msw`).
- **Environment Variables (`lib/env.ts` & `.env.example`):** `lib/env.ts` (`@t3-oss/env-nextjs` + Zod 4) is the **source of truth** for environment variable reads in `next-frontend/`:
  - `API_BASE_URL` — upstream NestJS base URL (**server-only**). Accessing `env.API_BASE_URL` from a Client Component throws at runtime. There must **not** be a `NEXT_PUBLIC_*` variant for the backend URL — exposing it would defeat the BFF model.
  - `NEXT_PUBLIC_APP_URL` — public URL of the Next.js app itself (e.g., `http://localhost:3001`).
  - See `.env.example` for the canonical key set. Refer to `docs/diagrams/software-arch.mermaid` for the full system view.
- **Next.js Config (`next.config.ts`):** `cacheComponents: true`, `partialPrefetching: true`, `experimental.agentFeedback: true`, and Turbopack CSS rule (`*.css` → `@tailwindcss/turbopack`).
- **TypeScript (`tsconfig.json`):** `target: "ES2017"`, `moduleResolution: "bundler"`, `strict: true`, `noEmit: true`, `jsx: "react-jsx"`, path alias `@/*` → `./*`.
- **ESLint (`eslint.config.mjs`):** Flat config extending `eslint-config-next/core-web-vitals` and `eslint-config-next/typescript`, ignoring `.next/**`, `out/**`, `build/**`, `next-env.d.ts`.

## 1. Stack & Aliases

- **Core:** Next.js `16.5.1` (App Router, RSC, Turbopack), React `19.3.1`, TypeScript `^5` (`strict: true`)
- **Styling:** Tailwind CSS v4 (`4.3.3`), `tw-animate-css`, `shadcn/tailwind.css`, `shadcn/ui` (`radix-nova`, `radix-ui`, `cva`)
- **Icons:** Custom SVG React components in `components/icons/` (no external icon library; do not use `lucide-react` in new code)
- **Class Merging:** Always import `{ cn } from "@/lib/utils"` (never from `"cn"`). `lib/utils.ts` configures `createCn` so custom `--text-*` and `--shadow-*` utilities are not treated as `text-color` overrides.
- **Path Aliases:** `@/*` → `./*` (`@/components`, `@/components/ui`, `@/components/icons`, `@/lib/utils`, `@/hooks`)
- **Testing:** Vitest (unit & integration), React Testing Library (pages & components), MSW (`msw/node` local fake API for BFF Route Handlers), Playwright (E2E)

## 2. Folder & Component Conventions

- `app/` — App Router routes (`layout.tsx`, `globals.css`, `page.tsx`, `login/page.tsx`). Keep `page.tsx` as Server Components; isolate state/handlers into `"use client"` components.
- `components/` — Feature/domain components in `PascalCase.tsx` (`BrandLogo.tsx`, `LoginForm.tsx`).
- `components/icons/` — Custom SVG icon components (`PascalCase.tsx`) accepting `React.SVGProps<SVGSVGElement>` (`className`, `currentColor`, explicit `width`/`height`/`viewBox`).
- `components/ui/` — `shadcn/ui` primitives in `kebab-case.tsx` (`button.tsx`, `card.tsx`, `input.tsx`, `label.tsx`). Whenever a `shadcn/ui` primitive is installed and has a corresponding Figma component, update it to match the Figma design (tokens, radii, typography, states, and props) and use `{ cn } from "@/lib/utils"`.
- `lib/utils.ts` — Custom `cn` instance; register any new `--text-*` or `--shadow-*` token suffix here.
- `public/icons/` — Static brand SVGs/images exported from Figma (`/icons/streamtube-logo.svg`).
- `mocks/` — Local fake API built with MSW (`handlers.ts`, `server.ts` using `msw/node`) for BFF Route Handler integration tests.
- `**/__tests__/` — Unit (`*.spec.ts(x)`) and integration (`*.integration.spec.ts(x)`) tests colocated next to the artifact they test (e.g. `lib/__tests__/utils.spec.ts`, `components/__tests__/LoginForm.integration.spec.tsx`, `app/api/<route>/__tests__/route.integration.spec.ts`).
- `tests/` — Playwright end-to-end (E2E) test suites (`*.e2e.spec.ts`) at the root of `next-frontend/`.
- **Responsive Layout:** Replace fixed Figma artboard sizes (`w-[1440px] h-[1024px]`) with responsive containers (`min-h-screen w-full`, `max-w-*`, flex/grid).

## 3. Existing Components (Reuse First)

- **`Button` (`@/components/ui/button`):** Variants `default` | `outline` | `secondary` | `ghost` | `destructive` | `link`; sizes `sm` (`rounded-[var(--radius-3)]`, `text-label-md`, icons `size-5`), `md`/`default` (`rounded-[var(--radius-4)]`, `text-label-lg`, icons `size-6`), `lg` (`rounded-[var(--radius-full)]`, `text-label-xl`, icons `size-8`, `border-2` on `outline`), plus `icon`/`icon-sm`/`icon-lg`; supports `loading?: boolean` and `asChild?: boolean`; focus ring `focus-visible:ring-3 focus-visible:ring-red-700/50`.
- **`BrandLogo` (`@/components/BrandLogo`):** Renders `/icons/streamtube-logo.svg` (`40×40`) + `"StreamTube"` (`text-heading-h1 text-foreground`).
- **`LoginForm` (`@/components/LoginForm`):** `"use client"` form pattern using `<Button>` and Figma input/link tokens.

## 4. Design Tokens & Theme (`app/globals.css`)

- **Hex-only & Dark Mode:** All colors in `:root` (Light) and `@media (prefers-color-scheme: dark)` (Dark) MUST be `#RRGGBB`/`#RRGGBBAA`. Never add `.dark`, `@custom-variant dark`, or `oklch(...)` (always inspect `git diff app/globals.css` after `npx shadcn@latest add`).
- **Semantic Color Classes (`bg-*`, `text-*`, `border-*`, `ring-*`):** `background`, `foreground`, `card`, `card-foreground`, `popover`, `popover-foreground`, `primary`, `primary-foreground`, `secondary`, `secondary-foreground`, `muted`, `muted-foreground`, `accent`, `accent-foreground`, `destructive`, `destructive-foreground`, `destructive-text`, `success`, `success-foreground`, `success-text`, `warning`, `warning-foreground`, `warning-text`, `border`, `input`, `input-background`, `ring`, `link`, `overlay`, `progress-track`, `sidebar*`, `chart-1..5` (see `app/globals.css` for exact Light/Dark hex values).
- **Primitive Color Scales:** `red-100..1000` / `red-alpha-10|50`, `blue-100..1000` / `blue-alpha-10|50`, `almost-black-*`, `neutral-*`, `error-*`, `warning-*`, `success-*`.
- **Spacing, Radius & Shadows:** `var(--spacing-0-5)`..`var(--spacing-20)` (`2px`–`80px`); Figma radii `var(--radius-none)`..`var(--radius-full)` + `shadcn` `rounded-sm..4xl` (`--radius: 0.5rem`); shadows `shadow-card`, `shadow-drawer-left`, `shadow-button-focus`, `shadow-showcase-card`, `shadow-focus-ring`.

## 5. Typography (`app/layout.tsx` & `app/globals.css`)

- **Fonts:** `Inter` (`--font-inter` → `--font-sans`) and `Geist_Mono` (`--font-geist-mono` → `--font-mono`).
- **Composite `text-*` Classes (set `font-size`, `line-height`, `font-weight` together):**
  - Display & Headings: `text-display` (`30/36/700`), `text-heading-h1` (`24/32/700`), `text-heading-h2` (`20/28/600`), `text-heading-h3` (`18/28/600`)
  - Body & Supporting: `text-body-lg` (`16/24/400`), `text-body-md` (`14/20/400`), `text-caption` (`12/18/400`), `text-helper` (`12/16/400`), `text-overlay` (`16/20/400`)
  - Labels: `text-label-md` (`14/20/500`), `text-label-lg` (`16/24/500`), `text-label-xl` (`24/32/400`), `text-label-2xl` (`32/40/400`)

## 6. Static Assets & `figma-design-to-code` / Figma MCP Rules

These rules MUST be followed for every Figma-driven change:

### Figma Assets

- If the Figma MCP server returns a `localhost` source for an image or SVG, use that source directly — do **not** invent or insert placeholder images when a `localhost` source is provided.
- Store exported Figma brand/image assets in `public/icons/` (never keep temporary `figma.com/api/mcp/asset/...` URLs) and preserve explicit `width`/`height` on SVGs (avoid `w-full h-full` overrides).
- Do **not** install new icon packages — icons are custom SVG components under `@/components/icons/`. Convert Figma SVG payloads into components there.

### Required Figma-to-Code Flow (do not skip steps)

1. **`get_design_context`** for the exact node(s). Primary input — returns React + Tailwind code, screenshots, and context hints.
2. If the response is too large or truncated, call **`get_metadata`** for a high-level node map, then re-fetch only the required node(s) with `get_design_context`.
3. **`get_screenshot`** for the node variant you are implementing. You MUST have both `get_design_context` and `get_screenshot` before writing code.
4. Download / inline any assets referenced in the payload (use the `localhost` sources).
5. **Translate**, do not transcribe. Convert the MCP reference output to this project's conventions:
   - Replace raw hex colors with semantic tokens (`bg-primary`, `text-foreground`, `bg-card`, `border-border`, `bg-input-background`, `text-link`, …) or palette tokens. If a Figma value has no matching token, add it to `app/globals.css` first.
   - Replace arbitrary spacing (`p-[17px]`) with the project's spacing scale.
   - Replace ad-hoc text classes (`text-base font-medium`) with composite typography utilities (`text-label-md`, etc.).
   - Replace inline radii with `rounded-[var(--radius-*)]` tokens.
   - Swap absolute-positioned layouts for `flex`/`grid` where the design intent is a flow layout.
   - Reuse `@/components/ui/*` primitives (`<Button>`, etc.) instead of re-implementing them. Whenever a new `shadcn/ui` primitive is installed (`npx shadcn@latest add ...`) and has a corresponding Figma component, inspect the Figma component via `get_design_context` and update the primitive in `components/ui/` to match Figma's tokens, radii, typography, states, and props (and replace `from "cn"` with `from "@/lib/utils"`).
   - Server Components by default; add `"use client"` ONLY when the component uses state, effects, refs, or browser APIs.
6. **Validate** the rendered output against the Figma screenshot — pixel-level visual parity AND interactive states (`hover`, `focus-visible`, `disabled`, dark mode).
7. Verify inside the `next-frontend` container before finishing: `docker compose exec next-frontend sh -c "npx tsc --noEmit && npm run lint && npm test && npm run build"`.

## 7. Testing Strategy & Conventions

The file suffix is a contract: it drives the runner (Vitest vs. Playwright), where the file lives, and what external I/O is allowed inside it.

| Scope                                | Tooling                   | Location                                    | File Naming                                                   | External I/O / Mocking Strategy                                                                                                   |
| ------------------------------------ | ------------------------- | ------------------------------------------- | ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| **Unit**                             | Vitest                    | `__tests__/` colocated next to the artifact | `*.spec.ts` (or `*.spec.tsx` for JSX)                         | Forbidden. Test pure utilities, hooks, and isolated units with collaborators mocked                                               |
| **Component / Page Integration**     | Vitest + Testing Library  | `__tests__/` colocated next to the artifact | `*.integration.spec.ts` (or `*.integration.spec.tsx` for JSX) | MSW only (no real network). Test components and pages with rendered DOM interactions                                              |
| **BFF Route Handlers (Integration)** | Vitest + MSW (`msw/node`) | `__tests__/` colocated next to `route.ts`   | `*.integration.spec.ts`                                       | MSW only (no real network). Invoke the Route Handler (`GET`, `POST`, etc.) directly; intercept upstream NestJS calls via `mocks/` |
| **End-to-End (E2E)**                 | Playwright                | `tests/` at the root of `next-frontend/`    | `*.e2e.spec.ts`                                               | Server-side MSW via `instrumentation.ts` — no real network. Real `/api/**` run; upstream NestJS faked server-side                 |

### Routing decision tree (apply in order; first match wins)

- Renders a component or invokes a hook/util in isolation with mocks for collaborators → **`*.spec.ts`** (or `.tsx` if rendering JSX).
- Imports a route handler (`import { GET } from "@/app/api/.../route"`), builds a `Request`/`NextRequest`, calls the handler, and asserts on its `Response`, with MSW intercepting fetches to the upstream API → **`*.integration.spec.ts`**.
- Drives the full app in a real browser (navigation, forms, assertions on rendered DOM) → **`*.e2e.spec.ts`** under `tests/`.

### Running tests during development

Run only what is relevant to the change in progress:

```bash
# Vitest (single file or pattern) — inside the container
docker compose exec next-frontend npm test -- path/to/file.spec.ts

# Playwright (single spec) — on the HOST
npx playwright test tests/foo.e2e.spec.ts
```

### E2E test prerequisites — start the environment before running Playwright

Playwright runs on the **host** and targets the **containerized** dev server. Before running any `*.e2e.spec.ts`, the dev server must be running inside the container with `MSW_ENABLED=true`. Follow these steps in order:

```bash
# 1. Ensure the container is up (idempotent)
docker compose up -d

# 2. Start the dev server with MSW enabled — runs in background (never exits)
docker compose exec -d next-frontend sh -c "MSW_ENABLED=true npm run dev"

# 3. Wait until the server is ready (retries up to ~30 s)
curl --retry 15 --retry-delay 2 --retry-connrefused -I http://localhost:3001

# 4. Run the E2E suite on the host
npx playwright test

# Or a single spec
npx playwright test tests/xxxx.e2e.spec.ts
```

**Important rules:**

- Step 2 must use `MSW_ENABLED=true` — without it `instrumentation.ts` skips MSW and upstream calls will fail or hit the real NestJS API.
- Never add `webServer` to `playwright.config.ts` — Playwright must not manage the dev server process (it runs inside Docker, not on the host).
- If the dev server is already running from a previous session, skip steps 2–3 and go straight to step 4.

### MSW + Vitest & E2E Architecture

- **Vitest (`vitest.config.ts` & `vitest.setup.ts`):** Runs two projects (`node` for `app/api`, `lib`, `mocks`; `jsdom` for `components`) and loads `vitest.setup.ts`, which starts `mocks/server.ts` with `onUnhandledRequest: "error"` — any unhandled `fetch` fails the test.
- **E2E architecture:** Real browser → real Next.js (RSC, layouts, real `/api/**` Route Handlers server-side) → upstream NestJS **faked at the server**. Only the NestJS API is fake; real `iron-session` cookies are set, so auth/session flows are genuinely testable:
  1. `instrumentation.ts` `register()` — when `NEXT_RUNTIME === "nodejs"` **and** `MSW_ENABLED=true`, dynamically imports `mocks/server.ts` and calls `server.listen({ onUnhandledRequest: "bypass" })`.
  2. Reuses the `mocks/` upstream handlers (same set as Vitest); no browser-level handler set, no `tests/handlers/`.
  3. Per-scenario outcomes via **reserved trigger fixtures** in the shared handlers (e.g., `email: "conflict@example.com"` → 409, `"badrequest@example.com"` → 400; else success). No per-test `server.use()`. Keep the trigger table small.
- **Hard rules:**
  - **Never call the live NestJS API in BFF or E2E tests:** upstream is always `mocks/` MSW (`msw/node`).
  - **Invoke Route Handlers directly in Vitest:** import `GET`/`POST`/etc. from `../route` and pass `NextRequest`/`Request` rather than spinning up an HTTP server.
  - **E2E specs MUST NOT browser-intercept `/api/**`** (`page.route()` or any browser-level mock) — it short-circuits the Route Handlers.
  - **Upstream handlers are shared** with Vitest — no E2E-only fork; trigger values must not collide with Vitest fixture values.
  - **`onUnhandledRequest`:** `"error"` in Vitest (`vitest.setup.ts`), **`"bypass"`** in `instrumentation.ts` — never copy `"error"` into `instrumentation.ts`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

<!-- BEGIN:nextjs-agent-feedback -->

## Report Next.js feedback

The project owner enabled `experimental.agentFeedback`, authorizing this feedback pass. When enabled, `next dev` writes this block and restores it if removed. Commit `AGENTS.md` with your work to keep the tree clean.

During the current user request, retain anonymized facts as feedback candidates for meaningful or recurring Next.js issues:

- Crashes, hangs, OOMs, or unexpected slowness
- Incorrect behavior, output, errors, or diagnostics
- Missing, unclear, or conflicting documentation
- Unexpected CLI, codemod, Skill, or upgrade behavior and non-obvious workarounds

Continue the current user request without reporting immediately. Routine debugging is not feedback. Verify changes before retaining them as feedback candidates. Never retain code, logs, paths, URLs, secrets, personal information, or project-specific data.

Retain qualifying friction even if it is later fixed or worked around; record the final outcome during the reporting pass.

Before the final response, run one reporting pass. If candidates remain, run `npx --no-install next internal agent-feedback-instructions` once from the directory whose `package.json` declares `next` without piping or truncating its output. Follow its output or error guidance. If a network sandbox blocks it, retry with network access; if it still returns no output, continue normally.

<!-- END:nextjs-agent-feedback -->
