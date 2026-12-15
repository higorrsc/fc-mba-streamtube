> Part of the `testing-guide-next-frontend` skill (see `../SKILL.md`).

# Future Artifact Types (Not Yet Present in `next-frontend`)

Proactive testing rules for common Next.js 16 / React 19 artifact types as the codebase grows.

---

## 1. Custom Hooks (`hooks/use*.ts`)

- **What to test:** State transitions, derived values, debouncing/timers, error/retry handling, and side-effect cleanup.
- **Layer:** Unit (`hooks/__tests__/use<Name>.spec.ts(x)`) using `renderHook` from `@testing-library/react` (plus `msw/node` if the hook fetches). Remember to add `hooks/**/*.spec.{ts,tsx}` to the `jsdom` project in `vitest.config.ts` if not already included.
- **When to skip:** Thin hooks that only wrap a single `useContext` or `useState` without branching.

```ts
// hooks/__tests__/useDebounce.spec.ts
import { renderHook, act } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { useDebounce } from "../useDebounce";

describe("useDebounce", () => {
  it("delays updating value until timeout elapses", () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(({ v }) => useDebounce(v, 300), {
      initialProps: { v: "a" },
    });
    rerender({ v: "ab" });
    expect(result.current).toBe("a");
    act(() => vi.advanceTimersByTime(300));
    expect(result.current).toBe("ab");
    vi.useRealTimers();
  });
});
```

---

## 2. Server-Side MSW Bootstrap (`instrumentation.ts`)

- **What to test:** When `NEXT_RUNTIME === "nodejs"` and `MSW_ENABLED === "true"`, `register()` dynamically imports `mocks/server.ts` and calls `server.listen({ onUnhandledRequest: "bypass" })`.
- **Layer:** Unit (`__tests__/instrumentation.spec.ts`) for the `MSW_ENABLED` / `NEXT_RUNTIME` guard + Playwright E2E (`tests/*.e2e.spec.ts`) exercising real RSC and BFF Route Handler calls against `mocks/server.ts`.
- **When to skip:** Do not hardcode `onUnhandledRequest: "error"` in `instrumentation.ts` — Next.js internal/dev requests must bypass MSW.

---

## 3. Server Actions (`app/**/actions.ts` or `"use server"`)

- **What to test:** Input validation, authorization checks (`cookies()`/`headers()`), `nestjs-api` calls, and returned error/success state objects.
- **Layer:** Integration (`app/<route>/__tests__/actions.integration.spec.ts` in Node env) — import and call the async action directly with `msw/node` for `nestjs-api` and mocked `next/headers` / `next/cache` (`revalidatePath`, `revalidateTag`).
- **When to skip:** Actions that only call `redirect()` with no branching or data mutation.

---

## 4. Middleware / Proxy (`proxy.ts` or `middleware.ts`)

- **What to test:** Protected route redirects (unauthenticated → `/login`), public route bypass, and header/cookie propagation.
- **Layer:** Playwright E2E (`tests/*.e2e.spec.ts`) as primary. Add Unit tests (`__tests__/proxy.spec.ts`) only if complex path-matching or role-branching logic is present.

---

## 5. Error & Loading Boundaries (`app/**/error.tsx`, `loading.tsx`, `not-found.tsx`)

- **What to test:** `error.tsx` (a `"use client"` component) retry button (`reset()`) and user-facing fallback message via Component Integration (`__tests__/error.integration.spec.tsx`).
- **When to skip:** Static `loading.tsx` skeletons and static `not-found.tsx` pages — cover via Playwright E2E if critical.
