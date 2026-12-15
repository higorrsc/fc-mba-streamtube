---
libs:
  "react-hook-form":
    version: "^7.x"
    context7_id: "/react-hook-form/documentation"
    fetched_at: "2026-12-14T19:34:00-03:00"
  "@hookform/resolvers":
    version: "^5.x"
    context7_id: "/react-hook-form/resolvers"
    fetched_at: "2026-12-14T19:34:00-03:00"
  "zod":
    version: "^4.6.7"
    context7_id: "/websites/zod_dev"
    fetched_at: "2026-12-14T19:34:00-03:00"
  "@playwright/test":
    version: "^1.x"
    context7_id: "/websites/playwright_dev"
    fetched_at: "2026-12-14T19:34:00-03:00"
sources_mtime:
  docs/decisions/technical-decisions-auth-frontend.md: "2026-12-14 19:33:53.327253198 -0300"
---

# Library Refs — phase-02-auth-frontend

### react-hook-form

- `useForm<TFormValues>({ resolver: zodResolver(schema), defaultValues })` manages field state, `formState.errors`, and `formState.isSubmitting` (`isSubmitting` stays `true` only while the `async` promise returned by `onSubmit` is pending).
- `handleSubmit(onSubmit)` does not swallow errors thrown inside `onSubmit`; wrap async BFF calls in `try/catch` or check error responses and call `setError('root.serverError', { type, message })` or `setError('<field>', { type: 'server', message })` to surface `ApiErrorEnvelope` messages and mark `isSubmitSuccessful: false`.

### @hookform/resolvers

- Import `zodResolver` from `@hookform/resolvers/zod`.
- Supports both Zod 3 (`_def`) and Zod 4 (`_zod`) automatically via runtime feature detection.
- When the Zod schema uses defaults/transforms, pin input/output generics explicitly on `useForm<z.input<typeof schema>, unknown, z.output<typeof schema>>({ resolver: zodResolver(schema) })`.

### zod

- Installed in `next-frontend/package.json`: `"zod": "^4.6.7"`.
- **Zod v4 breaking/deprecated API:** `z.string().email()` is deprecated in Zod v4 — use top-level `z.email()` instead.
- Chainable string length constraints remain `z.string().min(8).max(128)` (note: do **not** call `.trim()` on passwords per `auth-backend/TD-14`).

### @playwright/test

- Configure `playwright.config.ts` with `use: { baseURL }` and `webServer: { command: 'npm run start', url: '...', reuseExistingServer: !process.env.CI }` (run against production build per `testing-guide-next-frontend`).
- `context.request` shares cookie storage with the `BrowserContext`, allowing tests to inspect/verify `httpOnly` cookies or query external HTTP APIs (such as Mailpit's HTTP API for confirmation and reset links) alongside browser `page.goto()` flows.
