> Part of the `testing-guide-next-frontend` skill (see `../SKILL.md`).

# Pages & Layouts (`app/**/page.tsx`, `app/**/layout.tsx`)

## What to test

- **Full rendered route & Server Component composition:** heading, navigation links, metadata/title (where critical), and integration of Server Components with Client Component islands.
- **Async Server Component data fetching & Suspense boundaries:** verified end-to-end in a real Next.js server, never mocked out in `jsdom`.
- **Auth redirects & route protection:** unauthenticated access redirecting to `/login`, authenticated access rendering protected content.

## Layer assignment

| Characteristic                                                                | Unit                                    | Integration (Vitest + RTL)                         | E2E (Playwright)                              |
| ----------------------------------------------------------------------------- | --------------------------------------- | -------------------------------------------------- | --------------------------------------------- |
| Static `layout.tsx` (fonts, HTML shell, metadata)                             | ❌ Skip                                 | ❌ Skip                                            | ✅ Implicitly covered by page E2E             |
| Thin synchronous `page.tsx` composing components                              | ❌ Skip                                 | ⚠️ Optional (only if non-trivial sync composition) | ✅ Primary — smoke / user flow                |
| `async` Server Component `page.tsx` (data fetching, `cookies()`, `headers()`) | ❌ Skip (`jsdom` cannot run async RSCs) | ❌ Skip                                            | ✅ Primary — test against real Next.js server |

## Setup pattern

Test pages via Playwright E2E in `tests/<route>.e2e.spec.ts` using web-first locators (`getByRole`, `getByLabel`, `getByText`) and auto-retrying assertions.

```ts
// tests/login.e2e.spec.ts
import { test, expect } from "@playwright/test";

test.describe("Login Page", () => {
  test("renders sign-in form and navigation links", async ({ page }) => {
    await page.goto("/login");

    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
    await expect(page.getByLabel("Email address")).toBeVisible();
    await expect(page.getByLabel("Password")).toBeVisible();
    await expect(page.getByRole("link", { name: "Sign up" })).toHaveAttribute(
      "href",
      "/signup",
    );
  });
});
```

## When to skip

- Never write unit tests for `app/layout.tsx` or `app/**/page.tsx`.
- Never use `render(await AsyncPage())` in Vitest — it breaks on nested async RSCs, `Suspense` streaming, and `next/headers`.
- Do not test Next.js `<Link>` or `next/font/google` internals.

## Examples from project

- `app/layout.tsx`: Configures `Inter`, `Geist_Mono`, `Metadata`, and `<body>` shell. **Skip** unit/integration tests; covered implicitly by Playwright E2E.
- `app/page.tsx`: Starter home page with static JSX. **Skip** unit/integration tests; cover with E2E once StreamTube home feed is implemented.
- `app/login/page.tsx`: Synchronous Server Component composing `BrandLogo`, `LoginForm`, and `<Link href="/signup">`. Cover via **Playwright E2E** (`tests/login.e2e.spec.ts`); interactive form behavior is covered in `components/__tests__/LoginForm.integration.spec.tsx`.
