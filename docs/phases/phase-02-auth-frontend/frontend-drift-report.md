---
kind: drift-report
phase: phase-02-auth-frontend
plan_mtime: "2026-12-14T20:21:51-03:00"
---

# phase-02-auth-frontend — Drift Report

> **Note:** Audited against `docs/inventories/screen-inventory-phase-02-auth-frontend.md` and DS files on disk (Figma MCP rate limit reached on Starter plan; approved fallback option 2).

## Screen: signup — audited at SI-02.4.0 (2026-12-14)

**Quick scan:** 8 alinhado · 1 drift menor · 1 drift relevante · 1 ausente

- Card (`card.tsx`) → `alinhado`
- BrandLogo (`BrandLogo.tsx`) → `drift menor` (exception)
- Label (`label.tsx`) → `alinhado`
- Input (`input.tsx`) → `alinhado`
- Button (`button.tsx`) → `alinhado`
- AuthFooter (`auth-footer.tsx`) → `componente ausente` (create)
- BackLink (`back-link.tsx`) → `alinhado`
- PasswordVisibilityToggle (`password-visibility-toggle.tsx`) → `alinhado`
- PasswordStrengthMeter (`password-strength-meter.tsx`) → `alinhado`
- TermsCheckbox (`terms-checkbox.tsx`) → `alinhado`
- Checkbox (`checkbox.tsx`) → `drift relevante` (4 changes)

### next-frontend/components/ui/card.tsx — Card

- **Status:** alinhado
- **Decision:** `skip`
- **Prior:** _(none)_

### next-frontend/components/BrandLogo.tsx — BrandLogo

- **Status:** drift menor
- **Decision:** `exception`
  - reason: existing component lives at `components/BrandLogo.tsx` (using `/icons/streamtube-logo.svg` via `next/image`) rather than `components/auth/brand-logo.tsx`; reuse directly without breaking existing callers (`app/login` / `app/page.tsx`).
- **Prior:** _(none)_

### next-frontend/components/ui/label.tsx — Label

- **Status:** alinhado
- **Decision:** `skip`
- **Prior:** _(none)_

### next-frontend/components/ui/input.tsx — Input

- **Status:** alinhado
- **Decision:** `skip`
- **Prior:** _(none)_

### next-frontend/components/ui/button.tsx — Button

- **Status:** alinhado
- **Decision:** `skip`
- **Prior:** _(none)_

### next-frontend/components/auth/auth-footer.tsx — AuthFooter

- **Status:** componente ausente
- **Decision:** `create`
  - source: screen inventory `AuthFooter (2394:2284)` — footer with link to `/login` ("Already have an account? Sign in") and `/signup` ("Don't have an account? Sign up").
- **Prior:** _(none)_

### next-frontend/components/auth/back-link.tsx — BackLink

- **Status:** alinhado
- **Decision:** `skip`
- **Prior:** _(none)_

### next-frontend/components/auth/password-visibility-toggle.tsx — PasswordVisibilityToggle

- **Status:** alinhado
- **Decision:** `skip`
- **Prior:** _(none)_

### next-frontend/components/auth/password-strength-meter.tsx — PasswordStrengthMeter

- **Status:** alinhado
- **Decision:** `skip`
- **Prior:** _(none)_

### next-frontend/components/auth/terms-checkbox.tsx — TermsCheckbox

- **Status:** alinhado
- **Decision:** `skip`
- **Prior:** _(none)_

### next-frontend/components/ui/checkbox.tsx — Checkbox

- **Status:** drift relevante
- **Decision:** `auto-Edit`
  - retune import: `"cn"` → `"@/lib/utils"` (align with `next-frontend` DS convention)
  - drop variant override: `dark:bg-input/30` (conflicts with dual-mode `@media (prefers-color-scheme: dark)` tokens in `globals.css`)
  - drop variant override: `dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40` (conflicts with dual-mode tokens)
  - drop variant override: `dark:data-checked:bg-primary` (conflicts with dual-mode tokens)
- **Prior:** _(none)_


## Screen: login — audited at SI-02.5.0 (2026-12-14)

**Quick scan:** 5 alinhado · 1 drift menor · 0 drift relevante · 0 ausente

- Card (`card.tsx`) → `alinhado`
- BrandLogo (`BrandLogo.tsx`) → `drift menor` (exception)
- Label (`label.tsx`) → `alinhado`
- Input (`input.tsx`) → `alinhado`
- Button (`button.tsx`) → `alinhado`
- AuthFooter (`auth-footer.tsx`) → `alinhado`

### next-frontend/components/ui/card.tsx — Card

- **Status:** alinhado
- **Decision:** `skip`
- **Prior:** "skip at SI-02.4.0 honored"

### next-frontend/components/BrandLogo.tsx — BrandLogo

- **Status:** drift menor
- **Decision:** `exception`
  - reason: existing component lives at `components/BrandLogo.tsx` (using `/icons/streamtube-logo.svg` via `next/image`) rather than `components/auth/brand-logo.tsx` / `components/icons/streamtube-icon.tsx`; reuse directly without breaking existing callers (`app/login` / `app/page.tsx`).
- **Prior:** "exception at SI-02.4.0 — 'existing component lives at components/BrandLogo.tsx rather than components/auth/brand-logo.tsx'"

### next-frontend/components/ui/label.tsx — Label

- **Status:** alinhado
- **Decision:** `skip`
- **Prior:** "skip at SI-02.4.0 honored"

### next-frontend/components/ui/input.tsx — Input

- **Status:** alinhado
- **Decision:** `skip`
- **Prior:** "skip at SI-02.4.0 honored"

### next-frontend/components/ui/button.tsx — Button

- **Status:** alinhado
- **Decision:** `skip`
- **Prior:** "skip at SI-02.4.0 honored"

### next-frontend/components/auth/auth-footer.tsx — AuthFooter

- **Status:** alinhado
- **Decision:** `skip`
- **Prior:** "create at SI-02.4.0 honored"


## Screen: forgot-password — audited at SI-02.6.0 (2026-12-14)

**Quick scan:** 6 alinhado · 1 drift menor · 0 drift relevante · 0 ausente

- Card (`card.tsx`) → `alinhado`
- IconButton (`icon-button.tsx`) → `alinhado`
- BrandLogo (`BrandLogo.tsx`) → `drift menor` (exception)
- Label (`label.tsx`) → `alinhado`
- Input (`input.tsx`) → `alinhado`
- Button (`button.tsx`) → `alinhado`
- AuthFooter (`auth-footer.tsx`) → `alinhado`

### next-frontend/components/ui/card.tsx — Card

- **Status:** alinhado
- **Decision:** `skip`
- **Prior:** "skip at SI-02.4.0 honored"

### next-frontend/components/ui/icon-button.tsx — IconButton

- **Status:** alinhado
- **Decision:** `skip`
- **Prior:** _(none)_

### next-frontend/components/BrandLogo.tsx — BrandLogo

- **Status:** drift menor
- **Decision:** `exception`
  - reason: existing component lives at `components/BrandLogo.tsx` (using `/icons/streamtube-logo.svg` via `next/image`) rather than `components/auth/brand-logo.tsx`; reuse directly without breaking existing callers (`app/login` / `app/page.tsx`).
- **Prior:** "exception at SI-02.4.0 — 'existing component lives at components/BrandLogo.tsx rather than components/auth/brand-logo.tsx'"

### next-frontend/components/ui/label.tsx — Label

- **Status:** alinhado
- **Decision:** `skip`
- **Prior:** "skip at SI-02.4.0 honored"

### next-frontend/components/ui/input.tsx — Input

- **Status:** alinhado
- **Decision:** `skip`
- **Prior:** "skip at SI-02.4.0 honored"

### next-frontend/components/ui/button.tsx — Button

- **Status:** alinhado
- **Decision:** `skip`
- **Prior:** "skip at SI-02.4.0 honored"

### next-frontend/components/auth/auth-footer.tsx — AuthFooter

- **Status:** alinhado
- **Decision:** `skip`
- **Prior:** "create at SI-02.4.0 honored"
