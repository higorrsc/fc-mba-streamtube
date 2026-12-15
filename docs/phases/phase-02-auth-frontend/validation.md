---
kind: phase
name: phase-02-auth-frontend
status: clean
issue_count: 0
sources_mtime:
  docs/phases/phase-02-auth-frontend/context.md: "2026-12-14 19:37:33.451233035 -0300"
  docs/decisions/technical-decisions-auth-frontend.md: "2026-12-14 19:33:53.327253198 -0300"
  docs/project-plan.md: "2026-12-03 09:26:15.839114877 -0300"
  docs/decisions/technical-decisions-auth-backend.md: "2026-12-09 09:45:39.181454355 -0300"
issues:
  - id: OQ-1
    status: resolved
    summary: "auth-frontend/TD-01 pending — Ponte de cookies httpOnly (Path=/auth) no BFF"
    resolved_by: auth-frontend/TD-01
  - id: OQ-2
    status: resolved
    summary: "auth-frontend/TD-02 pending — Fronteira de auth, proteção de rotas e hidratação"
    resolved_by: auth-frontend/TD-02
  - id: OQ-3
    status: resolved
    summary: "auth-frontend/TD-03 pending — Gerenciamento de estado de sessão no cliente"
    resolved_by: auth-frontend/TD-03
  - id: OQ-4
    status: resolved
    summary: "auth-frontend/TD-04 pending — Biblioteca de formulários e validação client-side"
    resolved_by: auth-frontend/TD-04
  - id: OQ-5
    status: resolved
    summary: "auth-frontend/TD-05 pending — Fluxo de UX na confirmação de conta (/confirm-account)"
    resolved_by: auth-frontend/TD-05
  - id: OQ-6
    status: resolved
    summary: "auth-frontend/TD-06 pending — Estratégia de testes E2E (Playwright) para auth"
    resolved_by: auth-frontend/TD-06
  - id: OQ-7
    status: resolved
    summary: "Inventory OQ: Confirmação de conta sem tela inventariada (de-scoped em 2026-05-14)"
    resolved_by: clarification
  - id: OQ-8
    status: resolved
    summary: "Inventory OQ: Capability Logout sem UI inventariada nesta fase"
    resolved_by: clarification
  - id: OQ-9
    status: resolved
    summary: "Inventory OQ: Tela de redefinição de senha não existe no Figma atual"
    resolved_by: clarification
  - id: OQ-10
    status: resolved
    summary: "Inventory OQ: Links Terms of Service e Privacy Policy apontam para rotas fora de escopo"
    resolved_by: clarification
  - id: OQ-11
    status: resolved
    summary: "Inventory OQ: Signup e Login sem surface de erro/loading/feedback no Figma"
    resolved_by: clarification
  - id: OQ-12
    status: resolved
    summary: "Inventory OQ: Forgot-password AuthFooter exibe link Sign up em vez de Sign in"
    resolved_by: clarification
  - id: OQ-13
    status: resolved
    summary: "Inventory OQ: Forgot-password sem variant de estado de sucesso inline no Figma"
    resolved_by: clarification
  - id: OQ-14
    status: resolved
    summary: "Inventory OQ: Componentes planejados-mas-não-existentes (new) para materializar"
    resolved_by: clarification
advisories: []
---

# phase-02-auth-frontend — Validation

## Findings

### Inconsistencies

_None._

### Ambiguities

_None._

### Missing Decisions

_None._

### Dependency Gaps

_None._

### Inherited Constraint Conflicts

_None._

### Unresolved Open Questions

_None._

### UI Coverage Gaps

_None._

### Capability Consistency

_None._

## Cross-slice Advisories

_None._

## Resolved Issues

- **OQ-1** _(resolved_by auth-frontend/TD-01)_ — `auth-frontend/TD-01` decided as `Option B` (reescrita `Path=/auth` → `Path=/api/auth` no BFF + refresh single-flight em `bffFetch`).
- **OQ-2** _(resolved_by auth-frontend/TD-02)_ — `auth-frontend/TD-02` decided as `Option A` (`proxy.ts` otimista por cookie + hidratação real via `GET /api/auth/me`).
- **OQ-3** _(resolved_by auth-frontend/TD-03)_ — `auth-frontend/TD-03` decided as `Option A` (`AuthProvider` leve com React Context).
- **OQ-4** _(resolved_by auth-frontend/TD-04)_ — `auth-frontend/TD-04` decided as `Option A` (`react-hook-form` + `@hookform/resolvers/zod` + schemas `zod`).
- **OQ-5** _(resolved_by auth-frontend/TD-05)_ — `auth-frontend/TD-05` decided as `Option A` (submissão automática na montagem com `useRef` + reenvio inline).
- **OQ-6** _(resolved_by auth-frontend/TD-06)_ — `auth-frontend/TD-06` decided as `Option A` (Playwright contra `next-frontend` + `nestjs-api` + `mailpit` reais).
- **OQ-7** _(resolved_by clarification)_ — Implementar `/confirm-account` mesmo sem tela no Figma (seguindo o Card padrão do auth e `TD-05`).
- **OQ-8** _(resolved_by clarification)_ — Confirmado que Logout UI fica fora desta fase (sem chrome autenticado ainda; BFF `POST /api/auth/logout` e `useAuth().logout()` ficam prontos para a Fase 04).
- **OQ-9** _(resolved_by clarification)_ — Implementar `/reset-password` mesmo sem tela no Figma (seguindo o Card padrão do auth + `auth-backend/TD-07` e `TD-14`).
- **OQ-10** _(resolved_by clarification)_ — Renderizar links Terms of Service e Privacy Policy como links inertes/placeholders até `/terms` e `/privacy` existirem.
- **OQ-11** _(resolved_by clarification)_ — Inferir surfaces de erro/loading/feedback no implement seguindo padrão shadcn `FormMessage` + `Alert` + loading no `Button`.
- **OQ-12** _(resolved_by clarification)_ — Implementar `AuthFooter` em `/forgot-password` como `"Sign in"` (voltar ao login, UX usual).
- **OQ-13** _(resolved_by clarification)_ — Inferir estado de sucesso inline no implement (caixa de confirmação dentro do mesmo Card em `/forgot-password`).
- **OQ-14** _(resolved_by clarification)_ — Materializar todos os 9 componentes planejados `(new)` nesta fase (`signup-form`, `login-form`, `forgot-password-form`, `back-link`, `password-visibility-toggle`, `password-strength-meter`, `terms-checkbox`, `checkbox`, `icon-button`).
