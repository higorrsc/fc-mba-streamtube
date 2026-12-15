---
name: testing-guide-next-frontend
description: >
  Testing guide for next-frontend. Reference this skill when planning features,
  implementing code, creating tests, or reviewing changes in next-frontend.
  Covers what to test, at which layer, and how to set up each test —
  organized by artifact type.
  Triggers on: planning next-frontend features, implementing next-frontend features,
  writing tests for next-frontend, reviewing next-frontend code, reviewing next-frontend tests,
  what should I test in next-frontend, how to test next-frontend, next-frontend test guide.
---

## 0. Purpose

This guide helps you decide **what to test**, at **which layer**, and **how to set up tests** for each type of artifact in `next-frontend`. When working on a specific artifact type, read the corresponding guide in `artifacts/` for the complete recipe. Supporting references (external system strategies, mock rules, file conventions, gotchas) are in `references/`.

Artifact types covered: client components, Server Component pages and layouts, UI primitives, presentational components and icons, utilities & API/BFF clients, MSW mock infrastructure, and BFF route handlers. For anticipated types not yet in the project, see `artifacts/future-types.md`.

## 1. Testability Foundations

Next.js App Router separates code into **Server Components**, **Client Components**, and **BFF Route Handlers**, each with distinct runtime boundaries:

- **Two-project Vitest architecture (`vitest.config.ts`):** Vitest runs a `node` project (`app/api`, `lib`, `mocks`) and a `jsdom` project (`components`), sharing `vitest.setup.ts` (`@testing-library/jest-dom/vitest` + `mocks/server.ts` lifecycle). Placing a test in the matching folder automatically selects its runtime.
- **Why async Server Components aren't unit tested in Vitest:** React 19 `async` Server Components and server-only APIs (`cookies()`, `headers()`) cannot execute natively in `jsdom`. Keep `page.tsx` and `layout.tsx` thin — fetch/compose on the server and pass data to `"use client"` leaf components. Test interactive behavior in Client Components (Vitest + RTL) and full server-rendered flows in Playwright E2E.
- **Why BFF Route Handlers use direct invocation + MSW:** Route Handlers (`app/api/**/route.ts`) are standard Web `Request` → `Response` async functions. Importing `GET`/`POST` directly in Vitest (`node` project) and intercepting outbound `nestjs-api` calls with `msw/node` + `openapi-msw` (`mocks/http.ts`) tests real header parsing, status mapping, and error handling without starting an HTTP server or hitting a live backend.
- **Configured dependency contracts:** When you configure a library (`createCn` in `lib/utils.ts` extending Tailwind v4 `font-size` and `shadow` groups, `createEnv` in `lib/env.ts` with `@t3-oss/env-nextjs` + Zod, `createApiClient` in `lib/api/client.ts` with `openapi-fetch`, or `cva` variants in `components/ui/button.tsx`), that configuration is a contract. Test the real configured behavior — mocking it hides real bugs.
- **Mock boundary principle in `next-frontend`:** Mock across system and Next.js runtime boundaries (`nestjs-api` via `msw/node`, `next/navigation`, `next/headers`), not internal child components or configured utilities. In Playwright E2E, `instrumentation.ts` runs `mocks/server.ts` server-side (`MSW_ENABLED=true`) so real `/api/**` Route Handlers and `iron-session` cookies execute against a fake `nestjs-api` — never use `page.route()` to bypass `/api/**`.
- **Pragmatic philosophy:** Focus on business logic, interactive client state, API/BFF/env contracts, and critical user journeys. Skip static markup, thin Radix/shadcn wrappers, and framework routing/styling guarantees.

## 2. Testing Criteria

### Worth testing

- **Client Component interactions** (`components/*.tsx` with `"use client"`) — form state, validation feedback, loading/disabled transitions, conditional rendering, submit/error flows
- **BFF Route Handler contracts** (`app/api/**/route.ts`) — request parsing, status code mapping, error propagation, cookie/header forwarding against `msw/node`
- **API/BFF clients, Env & configured utilities** (`lib/api/client.ts`, `lib/bff/client.ts`, `lib/env.ts`, `lib/utils.ts`) — `env` schema validation, `bffFetch` 204/error envelope branching, `createApiClient` baseUrl/header forwarding, `cn` preserving custom `--text-*` and `--shadow-*` classes
- **MSW mock infrastructure** (`mocks/http.ts`, `mocks/server.ts`) — OpenAPI-typed interception and unhandled-request rejection (`mocks/__tests__/server.integration.spec.ts`)
- **UI primitive custom behavior** (`components/ui/button.tsx`) — custom props with branching logic (`loading` disabling + `aria-busy`, `asChild` Slot delegation)
- **Critical user journeys** (`tests/*.e2e.spec.ts` in Playwright) — authentication flows, navigation between pages, Server Component rendering, form submission end-to-end
- **Boundary & error states** — empty inputs, malformed env vars, network failures (`400`/`401`/`500`/`503` from `nestjs-api`), `204 No Content`

### NOT worth testing

- **Static Server Components & layouts** (`app/page.tsx`, `app/layout.tsx`, `components/BrandLogo.tsx`) — pure JSX composition with no branching; covered by Playwright E2E smoke
- **Thin `shadcn/ui` wrappers** (`card.tsx`, `input.tsx`, `label.tsx`) — pure `cn(...)` class forwarding over Radix/HTML primitives
- **Next.js framework mechanics** — `<Link>` navigation internals, `<Image>` optimization, `next/font` loading, CSS styling/layout
- **Static SVG icons** (`components/icons/*.tsx`) — pure SVG markup without conditional logic
- **Mirror tests** — asserting static text or class lists that duplicate JSX without exercising state or branching
- **Live `nestjs-api` calls in Vitest or Playwright** — upstream API calls must always use shared `mocks/` MSW (`msw/node`)

## 3. Feature Implementation Checklist

When implementing a new feature in `next-frontend`, check each artifact created or modified:

| Artifact created / modified                                          | Required tests                                                                            | Guide                                    |
| -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ---------------------------------------- |
| Client Component (`"use client"`)                                    | Integration: DOM interactions, state, error/loading states (Vitest + RTL)                 | `artifacts/client-components.md`         |
| Page / Layout (`app/**/page.tsx`, `layout.tsx`)                      | E2E: critical flow / smoke (Playwright); skip unit tests                                  | `artifacts/pages-and-layouts.md`         |
| UI Primitive (`components/ui/*.tsx`)                                 | Integration: custom branching props only (e.g., `loading`, `asChild`); skip thin wrappers | `artifacts/ui-primitives.md`             |
| Presentational / Icon (`components/*.tsx`, `components/icons/*.tsx`) | Skip unless branching/conditional props exist                                             | `artifacts/presentational-components.md` |
| Utilities, Env & API/BFF Clients (`lib/**/*.ts`)                     | Unit: branching logic or configured lib contract (`cn`, `env`, `bffFetch`, `apiClient`)   | `artifacts/utilities.md`                 |
| MSW Handlers (`mocks/handlers/*.ts`)                                 | Integration: verify handler contract & unhandled rejection via `mocks/server.ts`          | `artifacts/msw-mocks.md`                 |
| BFF Route Handler (`app/api/**/route.ts`)                            | Integration: direct handler call + `msw/node`                                             | `artifacts/bff-route-handlers.md`        |
| Future types (hooks, actions, `instrumentation.ts`, proxy, boundaries) | See type-specific rules                                                                 | `artifacts/future-types.md`              |

## 4. Artifact Type Testing Guide

When creating or modifying an artifact, read the corresponding guide for the complete recipe:

| Artifact Type           | Identification Pattern                                           | Test Layer(s)                             | Guide                                    |
| ----------------------- | ---------------------------------------------------------------- | ----------------------------------------- | ---------------------------------------- |
| Client Components       | `components/*.tsx` (`"use client"`)                              | Component Integration (Vitest + RTL)      | `artifacts/client-components.md`         |
| Pages & Layouts         | `app/**/page.tsx`, `app/**/layout.tsx`                           | E2E (Playwright) / Sync Page Integration  | `artifacts/pages-and-layouts.md`         |
| UI Primitives           | `components/ui/*.tsx`                                            | Component Integration (custom logic only) | `artifacts/ui-primitives.md`             |
| Presentational & Icons  | `components/*.tsx` (no `"use client"`), `components/icons/*.tsx` | Skip (or Integration if branching)        | `artifacts/presentational-components.md` |
| Utilities & Clients     | `lib/*.ts`, `lib/api/*.ts`, `lib/bff/*.ts`                       | Unit (Vitest `node` project)              | `artifacts/utilities.md`                 |
| MSW Mock Infrastructure | `mocks/*.ts`, `mocks/handlers/*.ts`                              | Integration (Vitest `node` project)       | `artifacts/msw-mocks.md`                 |
| BFF Route Handlers      | `app/api/**/route.ts`                                            | Integration (Vitest + `msw/node`)         | `artifacts/bff-route-handlers.md`        |
| Future Types            | Hooks, actions, `instrumentation.ts`, proxy, boundaries          | Unit / Integration / E2E                  | `artifacts/future-types.md`              |

## 5. Anti-patterns — Do NOT Do This

- ❌ **Unit test async Server Components in Vitest** — `jsdom` cannot run RSC streaming or `next/headers` cleanly; test via Playwright E2E and push logic into Client Components or utilities (see `artifacts/pages-and-layouts.md`)
- ❌ **Call the live `nestjs-api` from Vitest or Playwright tests** — always intercept upstream requests with shared `mocks/` MSW (`msw/node`) (see `artifacts/msw-mocks.md`, `references/external-systems.md`)
- ❌ **Use `page.route()` to intercept `/api/**` in Playwright E2E** — it short-circuits real Next.js BFF Route Handlers; use server-side MSW via `instrumentation.ts` (`MSW_ENABLED=true`) instead (see `references/external-systems.md`)
- ❌ **Mock `cn` or `cva` in component/utility tests** — they are configured dependency contracts; mocking hides Tailwind v4 token-stripping bugs (see `artifacts/utilities.md`)
- ❌ **Unit test thin `shadcn/ui` wrappers or static icons** — `card.tsx`, `input.tsx`, `label.tsx`, and SVG icons have no logic to verify (see `artifacts/ui-primitives.md`, `artifacts/presentational-components.md`)
- ❌ **Mock `global.fetch` in BFF Route Handlers or Client Components** — use `msw/node` (`mocks/server.ts`) so real `Request`/`Response` headers, status codes, and JSON parsing are exercised; `vi.stubGlobal("fetch", ...)` is only for unit testing low-level `fetch` wrappers (`lib/bff/client.ts`, `lib/api/client.ts`) (see `references/mock-health-rules.md`)
- ❌ **Run Vitest on the host or add `webServer` to `playwright.config.ts`** — run Vitest inside the container (`docker compose exec next-frontend npm test`) and run Playwright on the host against the containerized `MSW_ENABLED=true` dev server (see `references/file-conventions.md`, `references/gotchas.md`)

## 6. E2E Terminology Note

Per `next-frontend/AGENTS.md` §7, in this project **E2E** means **browser-based end-to-end tests** using Playwright (`next-frontend/tests/*.e2e.spec.ts`), whereas **BFF Route Handler HTTP tests** are classified under **Integration** (`*.integration.spec.ts` using Vitest + `msw/node`). Note that the backend `nestjs-project` guide uses "E2E" for supertest HTTP-layer tests — do not confuse the two conventions.

## 7. References

| Topic                                                                 | File                              |
| --------------------------------------------------------------------- | --------------------------------- |
| External system mock strategies (`nestjs-api`, cookies/session)       | `references/external-systems.md`  |
| Mock health rules & boundary principle                                | `references/mock-health-rules.md` |
| File naming, directory structure, Docker/host execution               | `references/file-conventions.md`  |
| Stack-specific gotchas & pitfalls (Next.js 16, React 19, Vitest 5)    | `references/gotchas.md`           |

## 8. How to Use This Guide

This guide is organized as a multi-file skill:

- **This file (`SKILL.md`)** — always loaded. Contains core rules, quick reference, and anti-patterns.
- **`artifacts/`** — one file per artifact type. Read the relevant file when creating or modifying that type.
- **`references/`** — supporting content. Read when you need details on mock strategies, file conventions, or pitfalls.

When working on a feature:

1. Check §3 (Feature Implementation Checklist) to identify which artifacts need tests.
2. Read the corresponding `artifacts/*.md` file for the complete testing recipe.
3. Consult `references/` files as needed for mock strategies, conventions, or pitfalls.
