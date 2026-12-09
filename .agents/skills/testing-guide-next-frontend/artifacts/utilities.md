> Part of the `testing-guide-next-frontend` skill (see `../SKILL.md`).

# Utilities (`lib/*.ts`)

## What to test

- **Configured dependency contracts:** Custom configuration passed to libraries (e.g., `createCn` in `lib/utils.ts` extending `font-size` and `shadow` groups so Tailwind v4 custom tokens like `text-heading-h1` and `shadow-card` are not stripped when combined with `text-foreground` or `shadow-focus-ring`).
- **Pure functions with branching, calculations, or edge cases:** date/duration formatters, URL builders, validation helpers, error mappers.

## Layer assignment

| Characteristic                                           | Unit (Vitest)                                                      | Integration | E2E |
| -------------------------------------------------------- | ------------------------------------------------------------------ | ----------- | --- |
| Configured lib (`createCn` in `lib/utils.ts`)            | ✅ Test real configured instance against conflict/merge edge cases | —           | —   |
| Pure function with branching / formatting / edge cases   | ✅ Test branches, null/empty/boundary inputs                       | —           | —   |
| Single-path passthrough helper (no branching, no config) | ❌ Skip                                                            | —           | —   |

## Setup pattern

Place unit tests in `lib/__tests__/<module>.spec.ts` (runs in fast Node or jsdom environment via Vitest).

```ts
// lib/__tests__/utils.spec.ts
import { describe, it, expect } from "vitest";
import { cn } from "../utils";

describe("cn", () => {
  it("preserves custom font-size tokens alongside text color classes", () => {
    const result = cn("text-heading-h1", "text-foreground");
    expect(result).toContain("text-heading-h1");
    expect(result).toContain("text-foreground");
  });

  it("resolves conflicting custom font-size tokens in favor of the last one", () => {
    const result = cn("text-heading-h1", "text-body-md");
    expect(result).not.toContain("text-heading-h1");
    expect(result).toContain("text-body-md");
  });

  it("preserves custom shadow tokens alongside other utilities", () => {
    const result = cn("shadow-card", "bg-card");
    expect(result).toContain("shadow-card");
    expect(result).toContain("bg-card");
  });
});
```

## When to skip

- Do not test trivial one-line wrappers around standard library functions with no branching and no custom configuration.
- Never mock `cn` — its value is the configured `createCn` class-group contract.

## Examples from project

- `lib/utils.ts`: Configures `createCn` (`cn` `^0.5.2`) with custom `font-size` (`text-display`, `text-heading-h1..h3`, `text-body-lg/md`, `text-caption`, `text-label-md..2xl`, `text-helper`, `text-overlay`) and `shadow` (`shadow-card`, `shadow-drawer-left`, `shadow-button-focus`, `shadow-showcase-card`, `shadow-focus-ring`) groups → **Unit test** (`lib/__tests__/utils.spec.ts`) as a configured dependency contract.
