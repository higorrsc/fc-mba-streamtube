---
kind: phase
name: phase-02-auth-frontend
test_specs_aware: true
sources_mtime:
  docs/phases/phase-02-auth-frontend/context.md: "2026-12-14 19:37:33.451233035 -0300"
  docs/phases/phase-02-auth-frontend/library-refs.md: "2026-12-14 19:35:00.958715969 -0300"
  docs/decisions/technical-decisions-auth-frontend.md: "2026-12-14 19:33:53.327253198 -0300"
  docs/decisions/technical-decisions-next-frontend-foundation.md: "2026-12-14 14:26:11.825635192 -0300"
  docs/decisions/technical-decisions-nestjs-openapi-docs.md: "2026-12-09 11:31:46.384088731 -0300"
  docs/project-plan.md: "2026-12-03 09:26:15.839114877 -0300"
  docs/inventories/screen-inventory-phase-02-auth-frontend.md: "2026-12-14 19:37:14.987234211 -0300"
---

# Phase 02 — Cadastro, Login e Gerenciamento de Conta (Frontend)

## Objective

Implementar as telas de cadastro, login, confirmação de conta e recuperação de senha no `next-frontend/` com ponte BFF para cookies `httpOnly`, gerenciamento de sessão no cliente, validação com `react-hook-form` + `zod` e suíte E2E em Playwright integrando frontend, `nestjs-api` e Mailpit.

---

## Step Implementations

### SI-02.0.1 — Infra: install batch shadcn primitives

**Description:** Instalar shadcn primitives via CLI registry; commitar arquivos gerados em `components/ui/`.

**Technical actions:**

1. Rodar `docker compose exec next-frontend npx shadcn@latest add checkbox` — gera `components/ui/checkbox.tsx`.
2. Inspecionar `git diff app/globals.css` (garantir cores hex-only sem `.dark` ou `oklch(...)` conforme `next-frontend/AGENTS.md`) e commitar `components/ui/checkbox.tsx`.

**Tests:** _(empty — Infra)_

**Dependencies:** none

**Acceptance criteria:**

- `next-frontend/components/ui/checkbox.tsx` existe e compila com `npx tsc --noEmit`
- `next-frontend/app/globals.css` mantém apenas cores hexadecimais sem `.dark` ou `oklch(...)`

---

### SI-02.0.2 — Tests shadcn batch (checkbox.tsx)

**Description:** Testes de integração para o primitive `checkbox.tsx` instalado em `SI-02.0.1` — variantes, acessibilidade, `data-slot` e eventos de clique/teclado.

**Technical actions:**

1. Criar `next-frontend/components/ui/__tests__/checkbox.integration.spec.tsx` cobrindo estados `checked`, `unchecked`, `disabled`, atributos ARIA e alternância via clique/espaço.

**Tests:**

| Artifact | Layer | Test file |
| -------- | ----- | --------- |
| `checkbox.tsx` | Integration per `testing-guide-next-frontend` § "UI Primitives" — variantes, a11y, `data-slot`, event handlers | `next-frontend/components/ui/__tests__/checkbox.integration.spec.tsx` |

**Dependencies:** SI-02.0.1

**Acceptance criteria:**

- `Checkbox` alterna estado `aria-checked` ao clicar e ao pressionar espaço
- `Checkbox` com `disabled` não dispara `onCheckedChange`

---

### SI-02.0.3 — Custom-ui: icon-button.tsx

**Description:** Criar `next-frontend/components/ui/icon-button.tsx` conforme UI Contract — primitive sob `components/ui/` não disponível no shadcn registry.

**Technical actions:**

1. Criar `next-frontend/components/ui/icon-button.tsx` usando `{ cn } from "@/lib/utils"`, suporte a `asChild` (para uso com Next.js `<Link>`), `aria-label` obrigatório e focus ring do DS.

**Tests:**

| Artifact | Layer | Test file |
| -------- | ----- | --------- |
| `icon-button.tsx` | Integration per `testing-guide-next-frontend` § "UI Primitives" — variantes, a11y, `asChild`, estados disabled | `next-frontend/components/ui/__tests__/icon-button.integration.spec.tsx` |

**Dependencies:** none

**Acceptance criteria:**

- `IconButton` renderiza com `aria-label` acessível e aplica `focus-visible` ring do DS
- `IconButton` com `asChild` delega props para o elemento filho (ex.: `<Link>`) sem envolver em `<button>` adicional

---

### SI-02.0.4 — Custom-business simple group: back-link

**Description:** Criar componente de navegação client-side `back-link.tsx` para retorno entre rotas de autenticação.

**Technical actions:**

1. Criar `next-frontend/components/auth/back-link.tsx` usando Next.js `<Link>` com ícone SVG customizado em `components/icons/` e `aria-label` configurável.

**Tests:**

| Artifact | Layer | Test file |
| -------- | ----- | --------- |
| `back-link.tsx` | Integration per `testing-guide-next-frontend` § "Client Components" — renderização, `href` e `aria-label` | `next-frontend/components/auth/__tests__/back-link.integration.spec.tsx` |

**Dependencies:** none

**Acceptance criteria:**

- `BackLink` renderiza um link `<a href="...">` com o destino e `aria-label` informados

---

### SI-02.0.5 — Custom-business complex: password-visibility-toggle

**Description:** Criar `next-frontend/components/auth/password-visibility-toggle.tsx` — componente client-side com toggle de visibilidade de senha conforme UI Contract (`/signup`).

**Technical actions:**

1. Criar `next-frontend/components/auth/password-visibility-toggle.tsx` (`"use client"`) expondo `visible`, `onToggle`, ícones SVG em `components/icons/` e `aria-label` dinâmico (`Show password` / `Hide password`).

**Tests:**

| Artifact | Layer | Test file |
| -------- | ----- | --------- |
| `password-visibility-toggle.tsx` | Integration per `testing-guide-next-frontend` § "Client Components" baseline | `next-frontend/components/auth/__tests__/password-visibility-toggle.integration.spec.tsx` |
| `password-visibility-toggle.tsx` | Integration: toggle state e atualização de `aria-label` / `aria-pressed` | (same file) |

**Dependencies:** none

**Acceptance criteria:**

- Clicar no botão dispara `onToggle` e alterna `aria-pressed` e `aria-label` entre estados visível e oculto

---

### SI-02.0.6 — Custom-business complex: password-strength-meter

**Description:** Criar `next-frontend/components/auth/password-strength-meter.tsx` — indicador client-side de força de senha com cálculo de score e helper text.

**Technical actions:**

1. Criar `next-frontend/components/auth/password-strength-meter.tsx` calculando nível de força puramente sobre a string `password` (sem alterar regras de validação do backend em `auth-backend/TD-14`) e renderizando barras visuais + texto auxiliar.

**Tests:**

| Artifact | Layer | Test file |
| -------- | ----- | --------- |
| `password-strength-meter.tsx` | Integration per `testing-guide-next-frontend` § "Client Components" baseline | `next-frontend/components/auth/__tests__/password-strength-meter.integration.spec.tsx` |
| `password-strength-meter.tsx` | Integration: cálculo de score e transição de rótulos (fraca → média → forte) | (same file) |

**Dependencies:** none

**Acceptance criteria:**

- `PasswordStrengthMeter` atualiza o nível exibido e as barras ativas conforme o comprimento e variedade de caracteres da senha informada

---

### SI-02.0.7 — Custom-business complex: terms-checkbox

**Description:** Criar `next-frontend/components/auth/terms-checkbox.tsx` — composição de `Checkbox` com links de Terms of Service / Privacy Policy e estado de erro inline.

**Technical actions:**

1. Criar `next-frontend/components/auth/terms-checkbox.tsx` (`"use client"`) compondo `components/ui/checkbox.tsx`, `<Label>` e links inertes/placeholder para `/terms` e `/privacy`, com suporte a `checked`, `onCheckedChange` e `error`.

**Tests:**

| Artifact | Layer | Test file |
| -------- | ----- | --------- |
| `terms-checkbox.tsx` | Integration per `testing-guide-next-frontend` § "Client Components" baseline | `next-frontend/components/auth/__tests__/terms-checkbox.integration.spec.tsx` |
| `terms-checkbox.tsx` | Integration: alternância de estado local e exibição de mensagem de erro | (same file) |

**Dependencies:** SI-02.0.1

**Acceptance criteria:**

- `TermsCheckbox` alterna o aceite ao clicar no checkbox ou no label e exibe a mensagem de erro quando `error` é informado

---

### SI-02.1 — Infra: instalar dependências de formulários e Playwright

**Description:** Instalar `react-hook-form`, `@hookform/resolvers` e `@playwright/test` no `next-frontend/` e criar a configuração base do Playwright conforme `auth-frontend/TD-04` e `auth-frontend/TD-06`.

**Technical actions:**

1. Rodar `docker compose exec next-frontend npm install react-hook-form @hookform/resolvers` (reutilizando `zod` v4 já instalado; per `auth-frontend/TD-04`).
2. Rodar `docker compose exec next-frontend npm install -D @playwright/test` (per `auth-frontend/TD-06`).
3. Criar `next-frontend/playwright.config.ts` apontando `baseURL` para `http://localhost:3001` (sem `webServer` gerenciando o container, conforme `next-frontend/AGENTS.md` § 7) e diretório `tests/`.

**Tests:** _(empty — Infra)_

**Dependencies:** none

**Acceptance criteria:**

- `next-frontend/package.json` lista `react-hook-form` e `@hookform/resolvers` em `dependencies` e `@playwright/test` em `devDependencies`
- `next-frontend/playwright.config.ts` compila com `npx tsc --noEmit` dentro do container

---

### SI-02.2 — BFF Auth Route Handlers, ponte de cookies e refresh single-flight

**Description:** Implementar os Route Handlers `app/api/auth/*`, a reescrita de `Set-Cookie` (`Path=/auth` → `Path=/api/auth`), o refresh single-flight em `bffFetch` (`auth-frontend/TD-01`) e os handlers tipados `openapi-msw` em `mocks/handlers/auth.ts`.

**Technical actions:**

1. Criar `next-frontend/lib/bff/auth-cookies.ts` com helper que repassa `Set-Cookie` do upstream reescrevendo `Path=/auth` → `Path=/api/auth` (per `### Frontend Runtime → auth-frontend/TD-01`).
2. Atualizar `next-frontend/lib/bff/client.ts` (`bffFetch`) para interceptar `401` com deduplicação single-flight (`inflightRefresh`) chamando `POST /api/auth/refresh` e repetindo a requisição uma vez, excluindo `/api/auth/refresh` e `/api/auth/logout` (per `### Frontend Runtime → auth-frontend/TD-01`).
3. Criar Route Handlers `app/api/auth/{register,login,logout,refresh,me}/route.ts` usando `createApiClient` (`next-frontend-foundation/TD-03`), repassando cookies de entrada e aplicando `auth-cookies.ts` nos `Set-Cookie` de saída (per `### API Contracts` → BFF tier).
4. Criar Route Handlers `app/api/auth/{forgot-password,confirmations,confirmations/resend,password-resets/confirm}/route.ts` encaminhando para `/auth/password-resets`, `/auth/confirmations`, `/auth/confirmations/resend` e `/auth/password-resets/confirm` respectivamente (per `### API Contracts` → BFF tier).
5. Criar `next-frontend/mocks/handlers/auth.ts` com `openapi-msw` tipado contra `paths` de `lib/api/schema.d.ts` e registrar no `mocks/handlers.ts` (com triggers determinísticos para `409 EMAIL_ALREADY_EXISTS`, `401 INVALID_CREDENTIALS`, `403 EMAIL_NOT_CONFIRMED` e `400 VALIDATION_ERROR`, sem colidir com fixtures Vitest; per `next-frontend-foundation/TD-05`).

**Tests:**

| Artifact | Layer | Test file |
| -------- | ----- | --------- |
| `lib/bff/auth-cookies.ts` | Unit: reescrita `Path=/auth` → `Path=/api/auth` preservando flags | `next-frontend/lib/bff/__tests__/auth-cookies.spec.ts` |
| `lib/bff/client.ts` | Unit: single-flight `inflightRefresh` em múltiplos `401` concorrentes e exclusão de `/api/auth/refresh` | `next-frontend/lib/bff/__tests__/client.spec.ts` |
| `app/api/auth/{login,refresh,logout,me,register}/route.ts` | Integration (`msw/node`): chamada direta ao handler + reescrita de `Set-Cookie` + repasse de `ApiErrorEnvelope` | `next-frontend/app/api/auth/__tests__/session-routes.integration.spec.ts` |
| `app/api/auth/{forgot-password,confirmations,confirmations/resend,password-resets/confirm}/route.ts` | Integration (`msw/node`): chamada direta ao handler + status `204`/`400`/`409` | `next-frontend/app/api/auth/__tests__/account-routes.integration.spec.ts` |

**Dependencies:** none

**Acceptance criteria:**

- `POST /api/auth/login` encaminha `LoginDto` para `POST /auth/login`, retorna `200` com `AuthUserResponseDto` e reescreve `Set-Cookie` `Path=/auth` para `Path=/api/auth`
- `POST /api/auth/register` encaminha `RegisterDto` para `POST /auth/register`, retornando `201` ou repassando `409 EMAIL_ALREADY_EXISTS` / `400 VALIDATION_ERROR` no formato `ApiErrorEnvelope`
- `POST /api/auth/forgot-password` encaminha `RequestPasswordResetDto` para `POST /auth/password-resets` e retorna `204`
- Chamadas concorrentes em `bffFetch` que recebem `401` disparam exatamente um `POST /api/auth/refresh` antes de repetir as requisições originais

---

### SI-02.3 — Fronteira de autenticação, `proxy.ts` e `AuthProvider`

**Description:** Implementar a guarda otimista em `next-frontend/proxy.ts` (`auth-frontend/TD-02`) e o gerenciamento de estado de sessão no cliente via `AuthProvider` (`auth-frontend/TD-03`) preservando `cacheComponents: true`.

**Technical actions:**

1. Criar `next-frontend/proxy.ts` verificando presença do cookie `access_token` sem I/O de rede: redirecionar de `AUTH_ROUTES` (`/login`, `/signup`, `/forgot-password`, `/confirm-account`, `/reset-password`) para `/` quando presente, e redirecionar rotas protegidas para `/login?returnTo=...` quando ausente (per `### Frontend Runtime → auth-frontend/TD-02`).
2. Criar `next-frontend/components/auth/auth-provider.tsx` (`"use client"`) expondo `AuthProvider` e `useAuth()` (`{ user, status, refreshSession, clearSession }`), hidratando via `GET /api/auth/me` com `bffFetch` (per `### Frontend Runtime → auth-frontend/TD-03`).
3. Envolver `{children}` em `next-frontend/app/layout.tsx` com `<AuthProvider>` mantendo `app/layout.tsx` como Server Component sem leitura direta de `cookies()` (preservando `cacheComponents: true`).

**Tests:**

| Artifact | Layer | Test file |
| -------- | ----- | --------- |
| `proxy.ts` | Unit: redirecionamentos otimistas por presença de `access_token` e `matcher` | `next-frontend/__tests__/proxy.spec.ts` |
| `components/auth/auth-provider.tsx` | Integration (`msw/node`): hidratação `loading` → `authenticated` (`200`) / `unauthenticated` (`401`) e erro fora do provider | `next-frontend/components/auth/__tests__/auth-provider.integration.spec.tsx` |

**Dependencies:** SI-02.2

**Acceptance criteria:**

- `proxy.ts` redireciona requisições com cookie `access_token` em `/login` ou `/signup` para `/` sem efetuar chamadas HTTP
- `AuthProvider` hidrata `user` e `status: "authenticated"` quando `GET /api/auth/me` retorna `200`, e `status: "unauthenticated"` quando retorna `401`
- `npm run build` conclui sem erros com `cacheComponents: true` ativo

---

### SI-02.4.0 — Audit de drift: Tela de cadastro (`/signup`)

**Description:** Auditar paridade visual e tokens DS da tela de cadastro contra o Figma (`0VBqMKSIEaxkRvnkufiFb0:140:333`) e componentes em disco antes da construção do visual shell.

**Technical actions:**

1. Executar audit de drift comparando `docs/inventories/screen-inventory-phase-02-auth-frontend.md` (`## Screen: Tela de cadastro`), Figma node `140:333` e `components/ui/*` / `components/auth/*` em disco, emitindo `frontend-drift-report.md`.

**Tests:** _(empty — audit-only; the report is the deliverable)_

**Dependencies:** SI-02.0.1, SI-02.0.4, SI-02.0.5, SI-02.0.6, SI-02.0.7

**Acceptance criteria:**

- `frontend-drift-report.md` registra todas as divergências de tokens, espaçamentos e variantes entre o Figma node `140:333` e os componentes DS em disco

---

### SI-02.4a — Tela de cadastro (`/signup`) — visual shell

**Description:** Implementar a casca visual responsiva da tela `/signup` (`app/signup/page.tsx` + `components/auth/signup-form.tsx` visual shell) seguindo os tokens do DS e o Figma node `140:333`.

**Technical actions:**

1. Aplicar decisões de `frontend-drift-report.md` e executar fluxo `figma-design-to-code` (`get_design_context` + `get_screenshot` para `0VBqMKSIEaxkRvnkufiFb0:140:333`) traduzindo tokens para `app/globals.css`.
2. Criar `next-frontend/app/signup/page.tsx` (Server Component) e `next-frontend/components/auth/signup-form.tsx` (`"use client"` shell) compondo `Card`, `BackLink`, `BrandLogo`, `Label`, `Input`, `PasswordVisibilityToggle`, `PasswordStrengthMeter`, `TermsCheckbox`, `Button` ("Create account") e `AuthFooter`.

**Tests:** _(empty — shell smoke-gated by build AC; Unit tests live in SI-Xb; E2E in /plan-test-specs spec)_

**Dependencies:** SI-02.4.0 + SI-02.0.1, SI-02.0.4, SI-02.0.5, SI-02.0.6, SI-02.0.7

**Acceptance criteria:**

- Rota `/signup` renderiza o layout completo (Card, BackLink, BrandLogo, campos Full Name, Email, Password + strength meter, Confirm Password, TermsCheckbox, SubmitButton e AuthFooter) com paridade visual ao Figma
- `npx tsc --noEmit` e `npm run build` passam sem erros

---

### SI-02.4b — Tela de cadastro (`/signup`) — lógica & wiring

**Test Specs:** see `next-frontend/specs/signup.plan.md`
**UI Contract:** see `## Technical Specifications` → `### UI Contracts` → `#### Screen: Tela de cadastro`

**Description:** Conectar `SignupForm` ao `react-hook-form` + `zod` (`auth-frontend/TD-04`) e ao endpoint `POST /api/auth/register` (`### API Contracts` → BFF tier), tratando estados de loading, sucesso e mapeamento de erros.

**Technical actions:**

1. Definir schema Zod v4 (`z.email()`, `password` min 8 max 128 sem `trim()`, `confirmPassword` match, `termsAccepted === true`) e ligar `useForm` + `zodResolver` em `components/auth/signup-form.tsx` (per `auth-frontend/TD-04` e `auth-backend/TD-14`).
2. Conectar `onSubmit` a `bffFetch` → `POST /api/auth/register` enviando `RegisterDto` (`{ email, password }`), exibindo estado `loading` via `formState.isSubmitting` e mensagem de sucesso inline orientando confirmar o e-mail.
3. Mapear `ApiErrorEnvelope`: `409 EMAIL_ALREADY_EXISTS` no campo `email` (com link para `/login`), `400 VALIDATION_ERROR` nos campos e `429`/5xx em `root.serverError` (`role="alert"`).
4. Criar `next-frontend/components/auth/__tests__/signup-form.integration.spec.tsx` (Vitest + RTL + `msw/node`).

**Tests:**

| Artifact | Layer | Test file |
| -------- | ----- | --------- |
| `components/auth/signup-form.tsx` | Integration (`msw/node`): validação client-side, toggles de visibilidade, strength meter, submit `201`, `409 EMAIL_ALREADY_EXISTS` e `400 VALIDATION_ERROR` | `next-frontend/components/auth/__tests__/signup-form.integration.spec.tsx` |

**Dependencies:** SI-02.4a, SI-02.1, SI-02.2

**Acceptance criteria:**

- Submeter `/signup` com dados inválidos exibe erros inline por campo sem disparar `POST /api/auth/register`
- Submeter `/signup` com dados válidos desabilita o botão em `loading`, envia `{ email, password }` para `POST /api/auth/register` e exibe confirmação inline no `201`
- Resposta `409 EMAIL_ALREADY_EXISTS` exibe erro inline no campo `email` com link para `/login`

---

### SI-02.5.0 — Audit de drift: Tela de login (`/login`)

**Description:** Auditar paridade visual e tokens DS da tela de login contra o Figma (`0VBqMKSIEaxkRvnkufiFb0:138:179`) e componentes existentes em disco (`components/LoginForm.tsx` e `components/ui/*`).

**Technical actions:**

1. Executar audit de drift comparando `docs/inventories/screen-inventory-phase-02-auth-frontend.md` (`## Screen: Tela de login`), Figma node `138:179` e `components/LoginForm.tsx` / `components/ui/*` em disco, emitindo `frontend-drift-report.md`.

**Tests:** _(empty — audit-only; the report is the deliverable)_

**Dependencies:** none

**Acceptance criteria:**

- `frontend-drift-report.md` registra todas as divergências entre o Figma node `138:179` e os componentes DS em disco

---

### SI-02.5a — Tela de login (`/login`) — visual shell

**Description:** Implementar/atualizar a casca visual responsiva da tela `/login` (`app/login/page.tsx` + `components/auth/login-form.tsx`) alinhada ao Figma node `138:179` e aos componentes DS existentes.

**Technical actions:**

1. Aplicar decisões de `frontend-drift-report.md` e executar fluxo `figma-design-to-code` (`get_design_context` + `get_screenshot` para `0VBqMKSIEaxkRvnkufiFb0:138:179`).
2. Criar/atualizar `next-frontend/app/login/page.tsx` (Server Component) e `next-frontend/components/auth/login-form.tsx` (`"use client"` shell) compondo `Card`, `BrandLogo` (`StreamtubeIcon`), `Label`, `Input`, link `"Forgot password?"` → `/forgot-password`, `Button` ("Sign in") e `AuthFooter` ("Sign up" → `/signup`).

**Tests:** _(empty — shell smoke-gated by build AC; Unit tests live in SI-Xb; E2E in /plan-test-specs spec)_

**Dependencies:** SI-02.5.0

**Acceptance criteria:**

- Rota `/login` renderiza Card, BrandLogo, inputs Email e Password, link para `/forgot-password`, SubmitButton "Sign in" e AuthFooter com link para `/signup`
- `npx tsc --noEmit` e `npm run build` passam sem erros

---

### SI-02.5b — Tela de login (`/login`) — lógica & wiring

**Test Specs:** see `next-frontend/specs/login.plan.md`
**UI Contract:** see `## Technical Specifications` → `### UI Contracts` → `#### Screen: Tela de login`

**Description:** Conectar `LoginForm` ao `react-hook-form` + `zod` (`auth-frontend/TD-04`), ao `POST /api/auth/login`, ao `useAuth()` (`auth-frontend/TD-03`) e ao fluxo inline de reenvio em `403 EMAIL_NOT_CONFIRMED` (`auth-frontend/TD-05`).

**Technical actions:**

1. Definir schema Zod v4 (`z.email()`, `password` required max 128 sem `trim()`) e ligar `useForm` + `zodResolver` em `components/auth/login-form.tsx` (per `auth-frontend/TD-04`).
2. Conectar `onSubmit` a `bffFetch` → `POST /api/auth/login` (`LoginDto`), chamar `refreshSession()` de `useAuth()` no `200` e redirecionar para `returnTo` (validado como rota interna) ou `/`.
3. Mapear `ApiErrorEnvelope`: `401 INVALID_CREDENTIALS` em `root.serverError`, `403 EMAIL_NOT_CONFIRMED` exibindo alert com ação inline `"Resend confirmation email"` → `POST /api/auth/confirmations/resend` (per `auth-frontend/TD-05`), e `400`/`429`.
4. Criar `next-frontend/components/auth/__tests__/login-form.integration.spec.tsx` (Vitest + RTL + `msw/node`).

**Tests:**

| Artifact | Layer | Test file |
| -------- | ----- | --------- |
| `components/auth/login-form.tsx` | Integration (`msw/node`): validação client-side, login `200` + `refreshSession`, `401 INVALID_CREDENTIALS` e fluxo `403 EMAIL_NOT_CONFIRMED` + reenvio | `next-frontend/components/auth/__tests__/login-form.integration.spec.tsx` |

**Dependencies:** SI-02.5a, SI-02.1, SI-02.2, SI-02.3

**Acceptance criteria:**

- Submeter `/login` com credenciais válidas chama `POST /api/auth/login`, atualiza `AuthProvider` e redireciona para `returnTo` ou `/`
- Resposta `401 INVALID_CREDENTIALS` exibe alerta genérico sem vazar existência do e-mail
- Resposta `403 EMAIL_NOT_CONFIRMED` exibe alerta com botão que dispara `POST /api/auth/confirmations/resend` e confirma o reenvio

---

### SI-02.6.0 — Audit de drift: Tela de solicitação de recuperação de senha (`/forgot-password`)

**Description:** Auditar paridade visual e tokens DS da tela de recuperação de senha contra o Figma (`0VBqMKSIEaxkRvnkufiFb0:140:289`) e componentes em disco.

**Technical actions:**

1. Executar audit de drift comparando `docs/inventories/screen-inventory-phase-02-auth-frontend.md` (`## Screen: Tela de solicitação de recuperação de senha`), Figma node `140:289` e `components/ui/*` / `components/auth/*` em disco, emitindo `frontend-drift-report.md`.

**Tests:** _(empty — audit-only; the report is the deliverable)_

**Dependencies:** SI-02.0.3

**Acceptance criteria:**

- `frontend-drift-report.md` registra todas as divergências entre o Figma node `140:289` e os componentes DS em disco

---

### SI-02.6a — Tela de solicitação de recuperação de senha (`/forgot-password`) — visual shell

**Description:** Implementar a casca visual responsiva da tela `/forgot-password` (`app/forgot-password/page.tsx` + `components/auth/forgot-password-form.tsx`) alinhada ao Figma node `140:289`.

**Technical actions:**

1. Aplicar decisões de `frontend-drift-report.md` e executar fluxo `figma-design-to-code` (`get_design_context` + `get_screenshot` para `0VBqMKSIEaxkRvnkufiFb0:140:289`).
2. Criar `next-frontend/app/forgot-password/page.tsx` (Server Component) e `next-frontend/components/auth/forgot-password-form.tsx` (`"use client"` shell) compondo `Card`, `IconButton` (`arrow_back` → `/login`), `BrandLogo`, `Label`, `Input` email, `Button` ("Send reset link") e `AuthFooter`.

**Tests:** _(empty — shell smoke-gated by build AC; Unit tests live in SI-Xb; E2E in /plan-test-specs spec)_

**Dependencies:** SI-02.6.0 + SI-02.0.3

**Acceptance criteria:**

- Rota `/forgot-password` renderiza Card, IconButton de voltar para `/login`, BrandLogo, input Email, SubmitButton "Send reset link" e AuthFooter
- `npx tsc --noEmit` e `npm run build` passam sem erros

---

### SI-02.6b — Tela de solicitação de recuperação de senha (`/forgot-password`) — lógica & wiring

**Test Specs:** see `next-frontend/specs/forgot-password.plan.md`
**UI Contract:** see `## Technical Specifications` → `### UI Contracts` → `#### Screen: Tela de solicitação de recuperação de senha`

**Description:** Conectar `ForgotPasswordForm` ao `react-hook-form` + `zod` (`auth-frontend/TD-04`) e ao endpoint `POST /api/auth/forgot-password` (`### API Contracts` → BFF tier), exibindo confirmação inline sem enumeração (`auth-backend/TD-10`).

**Technical actions:**

1. Definir schema Zod v4 (`z.email()`) e ligar `useForm` + `zodResolver` em `components/auth/forgot-password-form.tsx` (per `auth-frontend/TD-04`).
2. Conectar `onSubmit` a `bffFetch` → `POST /api/auth/forgot-password` (`RequestPasswordResetDto`), exibindo loading via `formState.isSubmitting` e estado de sucesso inline no mesmo `Card` após `204`.
3. Mapear `ApiErrorEnvelope` (`400 VALIDATION_ERROR` no campo `email`, `429` em `root.serverError`).
4. Criar `next-frontend/components/auth/__tests__/forgot-password-form.integration.spec.tsx` (Vitest + RTL + `msw/node`).

**Tests:**

| Artifact | Layer | Test file |
| -------- | ----- | --------- |
| `components/auth/forgot-password-form.tsx` | Integration (`msw/node`): validação de e-mail, submit `204` com estado de sucesso inline e tratamento de `400`/`429` | `next-frontend/components/auth/__tests__/forgot-password-form.integration.spec.tsx` |

**Dependencies:** SI-02.6a, SI-02.1, SI-02.2

**Acceptance criteria:**

- Submeter `/forgot-password` com e-mail válido chama `POST /api/auth/forgot-password` e exibe confirmação inline neutra após `204`
- Submeter com e-mail inválido exibe erro inline sem disparar requisição ao BFF

---

### SI-02.7 — Fluxo de confirmação de conta (`/confirm-account`) e redefinição de senha (`/reset-password`)

**Description:** Implementar as rotas de destino dos links de e-mail (`/confirm-account?token=...` e `/reset-password?token=...`, per `auth-backend/TD-07` e `auth-frontend/TD-05`) usando o DS existente (`Card`, `BrandLogo`, `Input`, `Button`) e `react-hook-form` + `zod`.

**Technical actions:**

1. Criar `next-frontend/app/confirm-account/page.tsx` e `next-frontend/components/auth/confirm-account-view.tsx` (`"use client"`) com disparo automático único no mount via `useRef` em `useEffect` para `POST /api/auth/confirmations` (`ConfirmAccountDto`, per `auth-frontend/TD-05`).
2. Tratar estados de `/confirm-account`: loading, sucesso `204` com CTA para `/login`, token ausente/`400`/`409` com formulário inline de reenvio → `POST /api/auth/confirmations/resend` (per `auth-frontend/TD-05`).
3. Criar `next-frontend/app/reset-password/page.tsx` e `next-frontend/components/auth/reset-password-form.tsx` (`"use client"`) com `react-hook-form` + `zod` (`password` min 8 max 128 sem `trim()`, `confirmPassword` match) enviando `{ token, password }` para `POST /api/auth/password-resets/confirm` (`ConfirmPasswordResetDto`, per `auth-frontend/TD-04` e `auth-backend/TD-14`).
4. Criar testes de integração `confirm-account-view.integration.spec.tsx` e `reset-password-form.integration.spec.tsx` (Vitest + RTL + `msw/node`).

**Tests:**

| Artifact | Layer | Test file |
| -------- | ----- | --------- |
| `components/auth/confirm-account-view.tsx` | Integration (`msw/node`): disparo único no mount (`useRef`), sucesso `204` e reenvio após `409`/`400` | `next-frontend/components/auth/__tests__/confirm-account-view.integration.spec.tsx` |
| `components/auth/reset-password-form.tsx` | Integration (`msw/node`): validação de senha, submit `204` e erro de token expirado/inválido (`400`) | `next-frontend/components/auth/__tests__/reset-password-form.integration.spec.tsx` |

**Dependencies:** SI-02.1, SI-02.2, SI-02.3

**Acceptance criteria:**

- Acessar `/confirm-account?token=<valid>` dispara `POST /api/auth/confirmations` exatamente uma vez (mesmo sob React StrictMode) e exibe confirmação com link para `/login`
- Erro `409` ou `400` em `/confirm-account` exibe formulário inline de reenvio chamando `POST /api/auth/confirmations/resend`
- Submeter `/reset-password?token=<valid>` com nova senha válida chama `POST /api/auth/password-resets/confirm` e exibe confirmação com link para `/login`

---

### SI-02.8 — Suíte E2E Playwright para fluxos de autenticação com `nestjs-api` e Mailpit

**Description:** Implementar a suíte E2E em Playwright (`auth-frontend/TD-06`) validando os fluxos reais de cadastro, confirmação via Mailpit, login, proteção de rotas via `proxy.ts` e recuperação de senha contra `next-frontend` + `nestjs-api`.

**Technical actions:**

1. Criar helper `next-frontend/tests/helpers/mailpit.ts` consultando a API HTTP do Mailpit (`context.request`) para extrair links de `/confirm-account?token=...` e `/reset-password?token=...` (per `auth-frontend/TD-06` e `auth-backend/TD-11`).
2. Criar `next-frontend/tests/auth-signup-confirm.e2e.spec.ts` cobrindo cadastro em `/signup` → e-mail no Mailpit → confirmação em `/confirm-account` → login em `/login` e redirecionamento para `/`.
3. Criar `next-frontend/tests/auth-password-reset.e2e.spec.ts` cobrindo solicitação em `/forgot-password` → link no Mailpit → redefinição em `/reset-password` → login com a nova senha.
4. Criar `next-frontend/tests/auth-session-proxy.e2e.spec.ts` validando persistência de sessão após reload e redirecionamento de usuário autenticado em `/login` e `/signup` pelo `proxy.ts`.

**Tests:**

| Artifact | Layer | Test file |
| -------- | ----- | --------- |
| Fluxo cadastro + confirmação | E2E (Playwright): `/signup` → Mailpit → `/confirm-account` → `/login` | `next-frontend/tests/auth-signup-confirm.e2e.spec.ts` |
| Fluxo recuperação de senha | E2E (Playwright): `/forgot-password` → Mailpit → `/reset-password` → `/login` | `next-frontend/tests/auth-password-reset.e2e.spec.ts` |
| Sessão & guarda `proxy.ts` | E2E (Playwright): reload autenticado + redirect em `/login` e `/signup` | `next-frontend/tests/auth-session-proxy.e2e.spec.ts` |

**Dependencies:** SI-02.4b, SI-02.5b, SI-02.6b, SI-02.7

**Acceptance criteria:**

- `npx playwright test tests/auth-signup-confirm.e2e.spec.ts` completa cadastro, confirmação via Mailpit e login com sucesso
- `npx playwright test tests/auth-password-reset.e2e.spec.ts` completa solicitação, redefinição via Mailpit e login com a nova senha
- `npx playwright test tests/auth-session-proxy.e2e.spec.ts` confirma persistência de sessão e redirecionamento de rotas públicas de auth quando autenticado

---

## Technical Specifications

### API Contracts

> _BFF tier — frontend-exposed contract. The browser calls the FE-facing route; the route proxies the upstream per `next-frontend/AGENTS.md` (`app/api/**` → `env.API_BASE_URL` via `createApiClient`)._

#### POST /api/auth/register (SI-02.1)

**forwards-to:** `POST /auth/register` _(derived: project contract source)_

**Request headers:**

- Content-Type: application/json _(derived: project contract source)_

**Request body:** `RegisterDto` _(derived: project contract source — fields per source; not re-spelled to avoid duplication)_

**Response 201 (FE-facing):** `AuthUserResponseDto` (`{ id, email, channel }`) — pass-through _(derived: project contract source)_

**Error responses (FE-facing):**

- 400 `VALIDATION_ERROR`: pass-through `ApiErrorEnvelope` _(derived: project contract source)_
- 409 `EMAIL_ALREADY_EXISTS`: pass-through `ApiErrorEnvelope` _(derived: project contract source)_
- 415 `Content-Type must be application/json`: pass-through `ApiErrorEnvelope` _(derived: project contract source)_
- 429 `Rate limit exceeded (5 requests / 60s)`: pass-through `ApiErrorEnvelope` _(derived: project contract source)_

---

#### POST /api/auth/login (SI-02.1)

**forwards-to:** `POST /auth/login` _(derived: project contract source)_

**Request headers:**

- Content-Type: application/json _(derived: project contract source)_

**Request body:** `LoginDto` _(derived: project contract source — fields per source; not re-spelled to avoid duplication)_

**Response 200 (FE-facing):** `AuthUserResponseDto` (`{ id, email, channel }`) — pass-through _(derived: project contract source)_

**Set-Cookie / session side-effect:** repassa os cookies `httpOnly` `access_token` (`Path=/`) e `refresh_token` reescrevendo `Path=/auth` → `Path=/api/auth` no `Set-Cookie` _(per auth-frontend/TD-01)_

**Error responses (FE-facing):**

- 400 `VALIDATION_ERROR`: pass-through `ApiErrorEnvelope` _(derived: project contract source)_
- 401 `INVALID_CREDENTIALS`: pass-through `ApiErrorEnvelope` _(derived: project contract source)_
- 403 `EMAIL_NOT_CONFIRMED`: pass-through `ApiErrorEnvelope` _(derived: project contract source)_
- 415 `Content-Type must be application/json`: pass-through `ApiErrorEnvelope` _(derived: project contract source)_
- 429 `Rate limit exceeded (5 requests / 60s)`: pass-through `ApiErrorEnvelope` _(derived: project contract source)_

---

#### POST /api/auth/forgot-password (SI-02.1)

**forwards-to:** `POST /auth/password-resets` _(derived: project contract source)_

**Request headers:**

- Content-Type: application/json _(derived: project contract source)_

**Request body:** `RequestPasswordResetDto` _(derived: project contract source — fields per source; not re-spelled to avoid duplication)_

**Response 204 (FE-facing):** No content — pass-through _(derived: project contract source)_

**Error responses (FE-facing):**

- 400 `VALIDATION_ERROR`: pass-through `ApiErrorEnvelope` _(derived: project contract source)_
- 415 `Content-Type must be application/json`: pass-through `ApiErrorEnvelope` _(derived: project contract source)_
- 429 `Rate limit exceeded (3 requests / 60s)`: pass-through `ApiErrorEnvelope` _(derived: project contract source)_

---

#### POST /api/auth/confirmations (SI-02.1)

**forwards-to:** `POST /auth/confirmations` _(derived: project contract source)_

**Request headers:**

- Content-Type: application/json _(derived: project contract source)_

**Request body:** `ConfirmAccountDto` _(derived: project contract source — fields per source; not re-spelled to avoid duplication)_

**Response 204 (FE-facing):** No content — pass-through _(derived: project contract source)_

**Error responses (FE-facing):**

- 400 `VALIDATION_ERROR`: pass-through `ApiErrorEnvelope` _(derived: project contract source)_
- 409: Invalid, expired, or already used confirmation token — pass-through `ApiErrorEnvelope` _(derived: project contract source)_
- 415 `Content-Type must be application/json`: pass-through `ApiErrorEnvelope` _(derived: project contract source)_
- 429 `Rate limit exceeded (10 requests / 60s)`: pass-through `ApiErrorEnvelope` _(derived: project contract source)_

---

#### POST /api/auth/confirmations/resend (SI-02.1)

**forwards-to:** `POST /auth/confirmations/resend` _(derived: project contract source)_

**Request headers:**

- Content-Type: application/json _(derived: project contract source)_

**Request body:** `ResendConfirmationDto` _(derived: project contract source — fields per source; not re-spelled to avoid duplication)_

**Response 204 (FE-facing):** No content — pass-through _(derived: project contract source)_

**Error responses (FE-facing):**

- 400 `VALIDATION_ERROR`: pass-through `ApiErrorEnvelope` _(derived: project contract source)_
- 415 `Content-Type must be application/json`: pass-through `ApiErrorEnvelope` _(derived: project contract source)_
- 429 `Rate limit exceeded (3 requests / 60s)`: pass-through `ApiErrorEnvelope` _(derived: project contract source)_

---

#### POST /api/auth/password-resets/confirm (SI-02.1)

**forwards-to:** `POST /auth/password-resets/confirm` _(derived: project contract source)_

**Request headers:**

- Content-Type: application/json _(derived: project contract source)_

**Request body:** `ConfirmPasswordResetDto` _(derived: project contract source — fields per source; not re-spelled to avoid duplication)_

**Response 204 (FE-facing):** No content — pass-through _(derived: project contract source)_

**Error responses (FE-facing):**

- 400: Validation failed or invalid/expired reset token — pass-through `ApiErrorEnvelope` _(derived: project contract source)_
- 415 `Content-Type must be application/json`: pass-through `ApiErrorEnvelope` _(derived: project contract source)_
- 429 `Rate limit exceeded (5 requests / 60s)`: pass-through `ApiErrorEnvelope` _(derived: project contract source)_

---

#### POST /api/auth/refresh (SI-02.1)

**forwards-to:** `POST /auth/refresh` _(derived: project contract source)_

**Request headers:**

- Content-Type: application/json _(derived: project contract source)_
- Cookie: repasse de `refresh_token` recebido do browser _(per auth-frontend/TD-01)_

**Response 204 (FE-facing):** No content — pass-through _(derived: project contract source)_

**Set-Cookie / session side-effect:** repassa `Set-Cookie` de `access_token` (`Path=/`) e `refresh_token` rotacionado reescrevendo `Path=/auth` → `Path=/api/auth` _(per auth-frontend/TD-01)_

**Error responses (FE-facing):**

- 401: Missing, invalid, expired, or reused refresh token — pass-through `ApiErrorEnvelope` _(derived: project contract source)_
- 415 `Content-Type must be application/json`: pass-through `ApiErrorEnvelope` _(derived: project contract source)_
- 429 `Rate limit exceeded (20 requests / 60s)`: pass-through `ApiErrorEnvelope` _(derived: project contract source)_

---

#### POST /api/auth/logout (SI-02.1)

**forwards-to:** `POST /auth/logout` _(derived: project contract source)_

**Request headers:**

- Content-Type: application/json _(derived: project contract source)_
- Cookie: repasse de `access_token` e `refresh_token` _(per auth-frontend/TD-01)_

**Response 204 (FE-facing):** No content — pass-through _(derived: project contract source)_

**Set-Cookie / session side-effect:** repassa `Set-Cookie` de limpeza dos cookies reescrevendo `Path=/auth` → `Path=/api/auth` _(per auth-frontend/TD-01)_

**Error responses (FE-facing):**

- 415 `Content-Type must be application/json`: pass-through `ApiErrorEnvelope` _(derived: project contract source)_

---

#### GET /api/auth/me (SI-02.1)

**forwards-to:** `GET /auth/me` _(derived: project contract source)_

**Request headers:**

- Cookie: repasse de `access_token` _(per auth-frontend/TD-01)_

**Response 200 (FE-facing):** `AuthUserResponseDto` (`{ id, email, channel }`) — pass-through _(derived: project contract source)_

**Error responses (FE-facing):**

- 401: Missing or invalid `access_token` cookie — pass-through `ApiErrorEnvelope` _(derived: project contract source)_

---

#### Validation Rules — BFF Auth Forms

- `email`: string, required, valid email format, max 255 (`RegisterDto`, `LoginDto`, `RequestPasswordResetDto`, `ResendConfirmationDto`)
- `password`: string, required, min 8, max 128, sem `trim()` (`RegisterDto`, `ConfirmPasswordResetDto`; em `LoginDto` max 128)
- `token`: string, required (`ConfirmAccountDto`, `ConfirmPasswordResetDto`)

### UI Contracts

#### Screen: Tela de cadastro

**Route:** `/signup`
**Figma:** <https://www.figma.com/design/0VBqMKSIEaxkRvnkufiFb0/?node-id=140-333> (node `0VBqMKSIEaxkRvnkufiFb0:140:333`)
**Purpose:** "Cadastro de usuário com e-mail e senha"

**Auth requirement:** Anonymous _(rota pública de autenticação; usuários autenticados são redirecionados pelo `proxy.ts` otimista per `auth-frontend/TD-02`)_

**Rendering strategy:** Server Component (`app/signup/page.tsx`) envolvendo Client Component leaf (`components/auth/signup-form.tsx`) _(per `auth-frontend/TD-02` e `next-frontend/AGENTS.md`)_

**Reused DS components:**

- `components/ui/card.tsx` — Container auth card
- `components/auth/brand-logo.tsx` — Inclui `components/icons/streamtube-icon.tsx`
- `components/ui/label.tsx` — FormLabel ("Full Name", "Email address", "Password", "Confirm Password")
- `components/ui/input.tsx` — Controlado via `react-hook-form` (`auth-frontend/TD-04`)
- `components/ui/button.tsx` — SubmitButton "Create account" (`loading` state via `formState.isSubmitting`)
- `components/auth/auth-footer.tsx` — Inclui link "Sign in" → `/login` (nav client-side)
- `components/auth/back-link.tsx (new)` — Navegação client-side (Next.js `<Link>`)
- `components/auth/password-visibility-toggle.tsx (new)` — Toggle de `type` password/text client-side
- `components/auth/password-strength-meter.tsx (new)` — Opera apenas sobre input client-side
- `components/auth/terms-checkbox.tsx (new)` — Estado checkbox local; validado por Zod (`auth-frontend/TD-04`)
- `components/ui/checkbox.tsx (new)` — Primitive DS ainda não autorada

**Server-connected components:**

- `SignupForm` — verbs: Cadastrar novo usuário com e-mail e senha | endpoint: `POST /api/auth/register` (§API Contracts → BFF tier — see for `forwards-to` + request/response/projection) | reuse: `components/auth/signup-form.tsx (new)`
- `SubmitButton "Create account"` — verbs: Cadastrar novo usuário com e-mail e senha | endpoint: `POST /api/auth/register` (§API Contracts → BFF tier) | reuse: `components/ui/button.tsx`

**Behaviors:**

_Rendered states:_

- Loading: `<Button loading disabled>` durante `isSubmitting`; inputs permanecem bloqueados ou preservam estado até resposta do BFF
- Empty: not applicable (formulário inicializado vazio)
- Success: exibe mensagem inline orientando verificar o e-mail para ativar a conta (com link para `/login`) _(criação do canal e envio do e-mail ocorrem server-side)_
- Error: erros de validação inline abaixo do campo e alert `root.serverError` no topo/rodapé do formulário (mapeamento abaixo)

_Interactions:_

- `PasswordVisibilityToggle` click → alterna `type="password"` / `type="text"` no campo Password e Confirm Password independentemente
- `Password` input change → atualiza `<PasswordStrengthMeter>` e helper text em tempo real no cliente
- `TermsCheckboxRow` click → alterna aceite dos termos e habilita validação Zod no submit
- `BackArrow` / `AuthFooter` "Sign in" click → navegação client-side via Next.js `<Link>`

**Error Catalog → UX mapping:**

| errorCode (from §API Contracts) | UX treatment                                                                    |
| ------------------------------- | ------------------------------------------------------------------------------- |
| `VALIDATION_ERROR`              | Inline form field error abaixo do campo correspondente (`setError`)             |
| `EMAIL_ALREADY_EXISTS`          | Inline error no campo `email` com CTA/link para `/login`                        |
| `429` (rate limit)              | Alert de formulário (`root.serverError`) orientando aguardar e tentar novamente |
| `INTERNAL_SERVER_ERROR`         | Alert genérico (`root.serverError`) sem expor detalhes internos                 |

**Client-side validation mirror:** _(source: §API Contracts → Validation Rules — BFF Auth Forms + campos UI de `/signup`)_

- `email`: string, required, valid email format, max 255
- `password`: string, required, min 8, max 128, sem `trim()`
- `confirmPassword`: UI-only, deve coincidir com `password`
- `termsAccepted`: UI-only, `true` obrigatório

**Accessibility notes:**

- Associar `<Label htmlFor>` aos inputs, usar `aria-invalid` e `aria-describedby` nos campos com erro, `role="alert"` no banner de erro do formulário e `aria-label` nos botões de `PasswordVisibilityToggle`

---

#### Screen: Tela de login

**Route:** `/login`
**Figma:** <https://www.figma.com/design/0VBqMKSIEaxkRvnkufiFb0/?node-id=138-179> (node `0VBqMKSIEaxkRvnkufiFb0:138:179`)
**Purpose:** "Login e controle de sessão do usuário"

**Auth requirement:** Anonymous _(rota pública de autenticação; usuários autenticados são redirecionados pelo `proxy.ts` otimista per `auth-frontend/TD-02`)_

**Rendering strategy:** Server Component (`app/login/page.tsx`) envolvendo Client Component leaf (`components/auth/login-form.tsx`) _(per `auth-frontend/TD-02` e `next-frontend/AGENTS.md`)_

**Reused DS components:**

- `components/ui/card.tsx` — Container auth card
- `components/auth/brand-logo.tsx` — Composta de `StreamtubeIcon` + wordmark
- `components/icons/streamtube-icon.tsx` — Sub-componente do `BrandLogo`
- `components/ui/label.tsx` — FormLabel ("Email address", "Password")
- `components/ui/input.tsx` — Controlado via `react-hook-form` (`auth-frontend/TD-04`)
- `components/ui/button.tsx` — SubmitButton "Sign in"
- `components/auth/auth-footer.tsx` — Link interno "Sign up" → `/signup` (nav client-side)

**Server-connected components:**

- `LoginForm` — verbs: Autenticar usuário com e-mail e senha e iniciar sessão | endpoint: `POST /api/auth/login` (§API Contracts → BFF tier — see for `forwards-to` + request/response/projection) | reuse: `components/auth/login-form.tsx (new)`
- `SubmitButton "Sign in"` — verbs: Autenticar usuário com e-mail e senha e iniciar sessão | endpoint: `POST /api/auth/login` (§API Contracts → BFF tier) | reuse: `components/ui/button.tsx`

**Behaviors:**

_Rendered states:_

- Loading: `<Button loading disabled>` durante `isSubmitting`
- Empty: not applicable (formulário inicializado vazio)
- Success: atualiza `AuthProvider` (`refreshSession` / `user`) e redireciona para `returnTo` (ou `/`)
- Error: alert `root.serverError` (ou CTA inline de reenvio em `EMAIL_NOT_CONFIRMED` per `auth-frontend/TD-05`)

_Interactions:_

- `Link "Forgot password?"` click → navegação client-side para `/forgot-password`
- `AuthFooter` "Sign up" click → navegação client-side para `/signup`
- `EMAIL_NOT_CONFIRMED` CTA click → dispara `POST /api/auth/confirmations/resend` para o e-mail informado (`auth-frontend/TD-05`)

**Error Catalog → UX mapping:**

| errorCode (from §API Contracts) | UX treatment                                                                                                      |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `VALIDATION_ERROR`              | Inline form field error abaixo do campo correspondente                                                            |
| `INVALID_CREDENTIALS`           | Alert `root.serverError` com mensagem genérica ("Invalid email or password")                                      |
| `EMAIL_NOT_CONFIRMED`           | Alert com ação inline "Resend confirmation email" → `POST /api/auth/confirmations/resend` (`auth-frontend/TD-05`) |
| `429` (rate limit)              | Alert `root.serverError` orientando aguardar antes de tentar novamente                                            |

**Client-side validation mirror:** _(source: §API Contracts → Validation Rules — BFF Auth Forms)_

- `email`: string, required, valid email format, max 255
- `password`: string, required, max 128, sem `trim()`

**Accessibility notes:**

- Seguir padrões DS (`<Label htmlFor>`, `aria-invalid`, `aria-describedby`, `role="alert"` no alerta de erro e feedback de reenvio)

---

#### Screen: Tela de solicitação de recuperação de senha

**Route:** `/forgot-password`
**Figma:** <https://www.figma.com/design/0VBqMKSIEaxkRvnkufiFb0/?node-id=140-289> (node `0VBqMKSIEaxkRvnkufiFb0:140:289`)
**Purpose:** "Recuperação de senha: solicitação via e-mail → link com token → redefinição" — esta tela cobre a etapa de solicitação (envio do link por e-mail).

**Auth requirement:** Anonymous _(rota pública de recuperação de senha)_

**Rendering strategy:** Server Component (`app/forgot-password/page.tsx`) envolvendo Client Component leaf (`components/auth/forgot-password-form.tsx`) _(per `auth-frontend/TD-02` e `next-frontend/AGENTS.md`)_

**Reused DS components:**

- `components/ui/card.tsx` — Container auth card
- `components/ui/icon-button.tsx (new)` — `arrow_back`: nav client-side de volta para `/login`
- `components/auth/brand-logo.tsx` — BrandLogo no topo do card
- `components/ui/label.tsx` — FormLabel ("Email address")
- `components/ui/input.tsx` — Controlado via `react-hook-form` (`auth-frontend/TD-04`)
- `components/ui/button.tsx` — SubmitButton "Send reset link"
- `components/auth/auth-footer.tsx` — Texto exibido no Figma é "Sign up" (provável inconsistência — esperado "Sign in")

**Server-connected components:**

- `ForgotPasswordForm` — verbs: Solicitar envio de e-mail com link de redefinição de senha | endpoint: `POST /api/auth/forgot-password` (§API Contracts → BFF tier — see for `forwards-to` + request/response/projection) | reuse: `components/auth/forgot-password-form.tsx (new)`
- `SubmitButton "Send reset link"` — verbs: Solicitar envio de e-mail com link de redefinição de senha | endpoint: `POST /api/auth/forgot-password` (§API Contracts → BFF tier) | reuse: `components/ui/button.tsx`

**Behaviors:**

_Rendered states:_

- Loading: `<Button loading disabled>` durante `isSubmitting`
- Empty: not applicable
- Success: exibe confirmação inline dentro do mesmo `Card` informando que, se o e-mail existir, o link de redefinição foi enviado (`204`, sem enumeração per `auth-backend/TD-10`)
- Error: erro inline de validação ou alert `root.serverError`

_Interactions:_

- `arrow_back` (`IconButton`) click → navegação client-side para `/login`

**Error Catalog → UX mapping:**

| errorCode (from §API Contracts) | UX treatment                                                           |
| ------------------------------- | ---------------------------------------------------------------------- |
| `VALIDATION_ERROR`              | Inline form field error abaixo do campo `email`                        |
| `429` (rate limit)              | Alert `root.serverError` orientando aguardar antes de tentar novamente |

**Client-side validation mirror:** _(source: §API Contracts → Validation Rules — BFF Auth Forms)_

- `email`: string, required, valid email format, max 255

**Accessibility notes:**

- `aria-label` descritivo no `<IconButton>` de voltar (`"Back to sign in"`), `<Label htmlFor>` no campo de e-mail e `role="status"` / `role="alert"` nos estados inline de sucesso/erro

### Frontend Runtime

#### auth-frontend/TD-01 — Ponte de cookies `httpOnly` (`Path=/auth`) no BFF e estratégia de refresh transparente

**Pattern:** reescrever `Path=/auth` → `Path=/api/auth` no BFF preserva a convenção `app/api/*` de `next-frontend/AGENTS.md`, enquanto o refresh single-flight em `bffFetch` evita corridas de rotação que disparariam `TOKEN_REUSE_DETECTED` (`auth-backend/TD-01`).

**Setup:**

```ts
// next-frontend/lib/bff/auth-cookies.ts & next-frontend/lib/bff/client.ts
const rewritten = setCookieHeader.replace(
  /;\s*Path=\/auth\b/i,
  "; Path=/api/auth",
);

let inflightRefresh: Promise<boolean> | null = null;
async function refreshSessionOnce(): Promise<boolean> {
  if (!inflightRefresh) {
    inflightRefresh = fetch("/api/auth/refresh", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
    })
      .then((res) => res.ok)
      .finally(() => {
        inflightRefresh = null;
      });
  }
  return inflightRefresh;
}
```

**Aplicação:**

- **Adopts the pattern:** todos os Route Handlers em `app/api/auth/*` que recebem `Set-Cookie` do upstream (`login`, `refresh`, `logout`) e todas as chamadas cliente via `bffFetch` em `lib/bff/client.ts` (incluindo `SignupForm`, `LoginForm`, `ForgotPasswordForm` e `AuthProvider`).
- **Excludes / boundaries:**
  - `POST /api/auth/refresh` e `POST /api/auth/logout` — não disparam auto-retry de refresh em `401` dentro de `bffFetch` para evitar loop infinito.

**Migração:**

| File                              | Current behavior                                       | Required change                                                                         | Owning SI |
| --------------------------------- | ------------------------------------------------------ | --------------------------------------------------------------------------------------- | --------- |
| `next-frontend/lib/bff/client.ts` | Chamada `fetch("/api/...")` sem interceptação de `401` | Integrar `refreshSessionOnce()` (single-flight) e retry único após refresh bem-sucedido | SI-02.1   |

**Verificação:**

- **Unit:** `bffFetch` deduplica múltiplas chamadas concorrentes que recebem `401` em um único `POST /api/auth/refresh` (`inflightRefresh`), sem retry recursivo em `/api/auth/refresh`.
- **Integration:** Route Handlers (`POST /api/auth/login`, `POST /api/auth/refresh`, `POST /api/auth/logout`) reescrevem `Set-Cookie` `Path=/auth` → `Path=/api/auth` preservando `HttpOnly` e `SameSite=Lax`.
- **E2E:** login seguido de expiração/rotação de `access_token` mantém sessão válida sem disparar `TOKEN_REUSE_DETECTED`.
- **Regression guards:** chamadas `bffFetch` sem `401` continuam retornando o payload/erro tipado sem overhead adicional.

---

#### auth-frontend/TD-02 — Fronteira de autenticação, proteção de rotas e hidratação de sessão

**Pattern:** segue a arquitetura oficial do Next.js 16 (`proxy.ts` otimista sem I/O + `cacheComponents: true` preservado), evita flash de UI e delega a validação real de sessão (e eventual refresh via `TD-01`) para `GET /api/auth/me`.

**Setup:**

```ts
// next-frontend/proxy.ts
export function proxy(req: NextRequest) {
  const hasSessionCookie = req.cookies.has("access_token");
  const isAuthRoute = AUTH_ROUTES.some((r) =>
    req.nextUrl.pathname.startsWith(r),
  );
  if (hasSessionCookie && isAuthRoute) {
    return NextResponse.redirect(new URL("/", req.url));
  }
  if (!hasSessionCookie && isProtectedRoute(req.nextUrl.pathname)) {
    return NextResponse.redirect(
      new URL(
        `/login?returnTo=${encodeURIComponent(req.nextUrl.pathname)}`,
        req.url,
      ),
    );
  }
  return NextResponse.next();
}
```

**Aplicação:**

- **Adopts the pattern:** todas as rotas em `app/` cobertas por `proxy.ts` (`AUTH_ROUTES`: `/login`, `/signup`, `/forgot-password`, `/confirm-account`, `/reset-password`; e futuras rotas protegidas) + validação real via `GET /api/auth/me` no `AuthProvider`.
- **Excludes / boundaries:**
  - `app/api/**` e assets estáticos (`_next/static`, `_next/image`, `favicon.ico`, `icons/`) — excluídos via `config.matcher` do `proxy.ts`.

**Migração:**

_No existing files require refactor — Setup SI (`SI-02.2`) introduces `next-frontend/proxy.ts` alongside `cacheComponents: true`._

**Verificação:**

- **Unit:** `proxy.ts` redireciona usuário com cookie `access_token` fora de `AUTH_ROUTES` para `/` e usuário sem cookie em rota protegida para `/login?returnTo=...` sem realizar chamadas de rede.
- **Integration:** `cacheComponents: true` permanece compatível durante `npm run build` sem erros de acesso dinâmico a `cookies()` no root layout.
- **E2E:** usuário autenticado acessando `/login` ou `/signup` é redirecionado para `/`.
- **Regression guards:** rotas públicas existentes (`/`) continuam acessíveis para visitantes anônimos.

---

#### auth-frontend/TD-03 — Gerenciamento de estado de sessão no cliente

**Pattern:** um `AuthProvider` nativo com React Context atende toda a Fase 02 sem introduzir `@tanstack/react-query` antes de haver múltiplas queries de dados, mantendo uma API (`useAuth()`) que pode ser migrada internamente no futuro se necessário.

**Setup:**

```tsx
// next-frontend/components/auth/auth-provider.tsx & next-frontend/app/layout.tsx
// AuthContext expõe { user, status: "loading" | "authenticated" | "unauthenticated", refreshSession, clearSession }
// Inicialização no mount via GET /api/auth/me (com refresh transparente via TD-01 em caso de 401)
<AuthProvider>{children}</AuthProvider>
```

**Aplicação:**

- **Adopts the pattern:** `LoginForm` (atualiza sessão após login bem-sucedido) e futuros componentes autenticados consumidores de `useAuth()`.
- **Excludes / boundaries:**
  - `SignupForm` e `ForgotPasswordForm` — fluxos anônimos sem sessão autenticada; não dependem de `useAuth()` para submissão.

**Migração:**

| File                           | Current behavior                                          | Required change                            | Owning SI |
| ------------------------------ | --------------------------------------------------------- | ------------------------------------------ | --------- |
| `next-frontend/app/layout.tsx` | Renderiza `{children}` diretamente sem contexto de sessão | Envolver `{children}` com `<AuthProvider>` | SI-02.2   |

**Verificação:**

- **Unit:** `useAuth()` lança erro explícito quando usado fora de `<AuthProvider>`.
- **Integration:** `AuthProvider` inicia em `status: "loading"`, resolve para `"authenticated"` com `user` quando `GET /api/auth/me` retorna `200`, ou `"unauthenticated"` quando retorna `401` (após tentativa de refresh).
- **E2E:** após login em `/login`, o estado autenticado é refletido na navegação subsequente e preservado ao recarregar a página.
- **Regression guards:** páginas públicas renderizam normalmente enquanto `AuthProvider` hidrata em background.

### UI ↔ API Traceability Matrix

| Verb                                                       | Component          | Screen           | Endpoint (from API Contracts)                                               | TD ref                                                                             |
| ---------------------------------------------------------- | ------------------ | ---------------- | --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Cadastrar novo usuário com e-mail e senha                  | SignupForm         | /signup          | `POST /api/auth/register` → forwards-to `POST /auth/register`               | auth-frontend/TD-01, auth-frontend/TD-04                                           |
| Autenticar usuário com e-mail e senha e iniciar sessão     | LoginForm          | /login           | `POST /api/auth/login` → forwards-to `POST /auth/login`                     | auth-frontend/TD-01, auth-frontend/TD-03, auth-frontend/TD-04, auth-frontend/TD-05 |
| Solicitar envio de e-mail com link de redefinição de senha | ForgotPasswordForm | /forgot-password | `POST /api/auth/forgot-password` → forwards-to `POST /auth/password-resets` | auth-frontend/TD-01, auth-frontend/TD-04                                           |

_Capabilities marked in `## Non-UI / Deferred Capabilities` are excluded from this matrix._

---

## Dependency Map

```text
SI-02.0.1 (root — shadcn checkbox install)
├── SI-02.0.2 — depends on SI-02.0.1 (tests para checkbox.tsx)
└── SI-02.0.7 — depends on SI-02.0.1 (terms-checkbox compõe checkbox.tsx)
SI-02.0.3 (root — icon-button.tsx)
SI-02.0.4 (root — back-link.tsx)
SI-02.0.5 (root — password-visibility-toggle.tsx)
SI-02.0.6 (root — password-strength-meter.tsx)
SI-02.1 (root — instalar react-hook-form, @hookform/resolvers, @playwright/test)
SI-02.2 (root — BFF Auth Route Handlers + cookie Path rewrite + refresh single-flight)
└── SI-02.3 — depends on SI-02.2 (AuthProvider consome GET /api/auth/me)
    └── SI-02.7 — depends on SI-02.1, SI-02.2, SI-02.3 (/confirm-account e /reset-password)
SI-02.4.0 — depends on SI-02.0.1, SI-02.0.4, SI-02.0.5, SI-02.0.6, SI-02.0.7 (audit /signup)
└── SI-02.4a — depends on SI-02.4.0 + SI-02.0.1, SI-02.0.4, SI-02.0.5, SI-02.0.6, SI-02.0.7
    └── SI-02.4b — depends on SI-02.4a, SI-02.1, SI-02.2 (signup lógica & wiring)
SI-02.5.0 (root — audit /login)
└── SI-02.5a — depends on SI-02.5.0
    └── SI-02.5b — depends on SI-02.5a, SI-02.1, SI-02.2, SI-02.3 (login lógica & wiring)
SI-02.6.0 — depends on SI-02.0.3 (audit /forgot-password)
└── SI-02.6a — depends on SI-02.6.0 + SI-02.0.3
    └── SI-02.6b — depends on SI-02.6a, SI-02.1, SI-02.2 (forgot-password lógica & wiring)
SI-02.8 — depends on SI-02.4b, SI-02.5b, SI-02.6b, SI-02.7 (E2E Playwright)
```

---

## Deliverables

- [ ] SI-02.0.1 — Infra: install batch shadcn primitives
- [ ] SI-02.0.2 — Tests shadcn batch (checkbox.tsx)
- [ ] SI-02.0.3 — Custom-ui: icon-button.tsx
- [ ] SI-02.0.4 — Custom-business simple group: back-link
- [ ] SI-02.0.5 — Custom-business complex: password-visibility-toggle
- [ ] SI-02.0.6 — Custom-business complex: password-strength-meter
- [ ] SI-02.0.7 — Custom-business complex: terms-checkbox
- [ ] SI-02.1 — Infra: instalar dependências de formulários e Playwright
- [ ] SI-02.2 — BFF Auth Route Handlers, ponte de cookies e refresh single-flight
- [ ] SI-02.3 — Fronteira de autenticação, `proxy.ts` e `AuthProvider`
- [ ] SI-02.4.0 — Audit de drift: Tela de cadastro (`/signup`)
- [ ] SI-02.4a — Tela de cadastro (`/signup`) — visual shell
- [ ] SI-02.4b — Tela de cadastro (`/signup`) — lógica & wiring
- [ ] SI-02.5.0 — Audit de drift: Tela de login (`/login`)
- [ ] SI-02.5a — Tela de login (`/login`) — visual shell
- [ ] SI-02.5b — Tela de login (`/login`) — lógica & wiring
- [ ] SI-02.6.0 — Audit de drift: Tela de solicitação de recuperação de senha (`/forgot-password`)
- [ ] SI-02.6a — Tela de solicitação de recuperação de senha (`/forgot-password`) — visual shell
- [ ] SI-02.6b — Tela de solicitação de recuperação de senha (`/forgot-password`) — lógica & wiring
- [ ] SI-02.7 — Fluxo de confirmação de conta (`/confirm-account`) e redefinição de senha (`/reset-password`)
- [ ] SI-02.8 — Suíte E2E Playwright para fluxos de autenticação com `nestjs-api` e Mailpit

**Per-screen deliverables:**

- [ ] Screen Tela de cadastro (`/signup`) is routable
- [ ] Screen Tela de cadastro (`/signup`) renders loading, success, and error states
- [ ] Screen Tela de cadastro (`/signup`) passes component tests (per `testing-guide-next-frontend` layers)
- [ ] Screen Tela de login (`/login`) is routable
- [ ] Screen Tela de login (`/login`) renders loading, success, and error states
- [ ] Screen Tela de login (`/login`) passes component tests (per `testing-guide-next-frontend` layers)
- [ ] Screen Tela de solicitação de recuperação de senha (`/forgot-password`) is routable
- [ ] Screen Tela de solicitação de recuperação de senha (`/forgot-password`) renders loading, success, and error states
- [ ] Screen Tela de solicitação de recuperação de senha (`/forgot-password`) passes component tests (per `testing-guide-next-frontend` layers)

**Full test suites:**

- [ ] Type/compilation checks pass (`cd next-frontend && docker compose exec next-frontend npx tsc --noEmit`)
- [ ] Lint passes (`cd next-frontend && docker compose exec next-frontend npm run lint`)
- [ ] Frontend unit & integration tests pass (`cd next-frontend && docker compose exec next-frontend npm test`)
- [ ] Frontend production build passes (`cd next-frontend && docker compose exec next-frontend npm run build`)
- [ ] Frontend E2E tests pass (`cd next-frontend && npx playwright test`)
