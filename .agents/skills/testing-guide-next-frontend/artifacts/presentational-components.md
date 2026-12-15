> Part of the `testing-guide-next-frontend` skill (see `../SKILL.md`).

# Presentational Components & Icons (`components/*.tsx` without `"use client"`, `components/icons/*.tsx`)

## What to test

- **Conditional rendering / branching props** — only when a presentational component renders different states, fallbacks, or formatted values based on props (e.g., optional badge, truncated text, conditional icon).
- **Nothing** when the component is pure static JSX or SVG markup.

## Layer assignment

| Characteristic                                                   | Unit    | Integration (Vitest + RTL)            | E2E |
| ---------------------------------------------------------------- | ------- | ------------------------------------- | --- |
| Static JSX / `<Image>` / SVG icon with no branching              | ❌ Skip | ❌ Skip (covered via parent page/E2E) | —   |
| Presentational component with conditional rendering / formatting | ❌ Skip | ✅ Render with RTL for each branch    | —   |

## Setup pattern

Only create `components/__tests__/<Component>.integration.spec.tsx` when branching exists:

```tsx
// components/__tests__/ConditionalBanner.integration.spec.tsx
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { ConditionalBanner } from "../ConditionalBanner";

describe("ConditionalBanner", () => {
  it("renders fallback text when title is omitted", () => {
    render(<ConditionalBanner />);
    expect(screen.getByText("Untitled")).toBeInTheDocument();
  });
});
```

## When to skip

- Skip all `components/icons/*.tsx` custom SVG components (pure SVG markup accepting `SVGProps`).
- Skip static branding/layout components with no conditionals.
- Never write snapshot tests for static JSX or SVG markup.

## Examples from project

- `components/BrandLogo.tsx`: Renders `/icons/streamtube-logo.svg` via `next/image` and `"StreamTube"` text with no conditional logic (only optional `className`) → **Skip** unit/integration tests; verified via `app/login/page.tsx` Playwright E2E.
