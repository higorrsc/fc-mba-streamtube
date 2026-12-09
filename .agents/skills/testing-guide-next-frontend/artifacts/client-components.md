> Part of the `testing-guide-next-frontend` skill (see `../SKILL.md`).

# Client Components (`components/*.tsx` with `"use client"`)

## What to test

- **User interactions & state transitions:** typing into inputs, toggling controls, submitting forms, loading/disabled states (`isSubmitting`, `aria-busy`, button text changes).
- **Conditional rendering & validation feedback:** error messages, inline validation, empty states, conditional links or sections.
- **Client-side API calls / BFF integration:** when a Client Component calls `/api/...`, verify loading, success, and error states using MSW (`msw/node`).
- **Accessibility semantics:** query by `getByRole`, `getByLabelText`, `getByPlaceholderText` so labels, roles, and `aria-*` attributes are verified implicitly.

## Layer assignment

| Characteristic                                              | Unit                            | Integration (Vitest + RTL)                           | E2E (Playwright)                     |
| ----------------------------------------------------------- | ------------------------------- | ---------------------------------------------------- | ------------------------------------ |
| Interactive form / stateful UI (`useState`, event handlers) | ❌ Skip (test via rendered DOM) | ✅ Primary — render with RTL, drive with `userEvent` | ✅ Critical user flows (e.g., login) |
| Client component calling BFF `/api/*`                       | ❌ Skip                         | ✅ Render with RTL + `msw/node`                      | ✅ Critical user flows               |
| Pure helper logic extracted from component                  | ✅ Test in `lib/` if reusable   | —                                                    | —                                    |

## Setup pattern

Place tests in `components/__tests__/<ComponentName>.integration.spec.tsx`. Prefer `@testing-library/user-event` over `fireEvent` so pointer, focus, and keyboard behavior match real browsers.

```tsx
// components/__tests__/ExampleForm.integration.spec.tsx
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ExampleForm } from "../ExampleForm";

// Only mock next/navigation if the component calls useRouter / usePathname / useSearchParams
const mockPush = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: vi.fn(), prefetch: vi.fn() }),
}));

describe("ExampleForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("disables submit and shows loading state while submitting", async () => {
    const user = userEvent.setup();
    render(<ExampleForm />);

    await user.type(
      screen.getByLabelText(/email address/i),
      "user@example.com",
    );
    await user.type(screen.getByLabelText(/password/i), "secret123");
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    // Assert observable behavior (error banner, redirect, or loading state)
  });
});
```

## When to skip

- Do not assert Tailwind utility classes or layout styling.
- Do not mock child UI primitives (`Button`, `Input`, `Label`) — render the real components.
- Do not test native HTML5 `required`/`type="email"` browser validation in `jsdom` (test custom JS validation and Playwright E2E instead).

## Examples from project

- `components/LoginForm.tsx` (`"use client"`): Manages `email`, `password`, `isSubmitting` state and form submission (`TODO: Integrate with backend /auth/login endpoint`). Test at **Component Integration** (`components/__tests__/LoginForm.integration.spec.tsx`) for input binding, submit/loading state, error display once wired, and **Playwright E2E** (`tests/login.e2e.spec.ts`) for the full login flow.
