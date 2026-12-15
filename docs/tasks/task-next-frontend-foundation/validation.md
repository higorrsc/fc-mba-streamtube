---
kind: task
name: task-next-frontend-foundation
status: clean
issue_count: 0
sources_mtime:
  docs/tasks/task-next-frontend-foundation/context.md: "2026-12-14T13:40:31-03:00"
  docs/decisions/technical-decisions-next-frontend-foundation.md: "2026-12-14T13:39:20-03:00"
issues:
  - id: OQ-1
    status: resolved
    summary: "next-frontend-foundation/TD-01 pending: validação de variáveis de ambiente"
    resolved_by: next-frontend-foundation/TD-01
  - id: OQ-2
    status: resolved
    summary: "next-frontend-foundation/TD-02 pending: catálogo e layout .env do next-frontend"
    resolved_by: next-frontend-foundation/TD-02
  - id: OQ-3
    status: resolved
    summary: "next-frontend-foundation/TD-03 pending: cliente HTTP tipado BFF → NestJS"
    resolved_by: next-frontend-foundation/TD-03
  - id: OQ-4
    status: resolved
    summary: "next-frontend-foundation/TD-04 pending: tipagem Componentes → BFF"
    resolved_by: next-frontend-foundation/TD-04
  - id: OQ-5
    status: resolved
    summary: "next-frontend-foundation/TD-05 pending: arquitetura base MSW e handlers OpenAPI"
    resolved_by: next-frontend-foundation/TD-05
---

# task-next-frontend-foundation — Validation

## Findings

### Inconsistencies

_None._

### Ambiguities

_None._

### Missing Decisions

_None._

### Inherited Constraint Conflicts

_None._

### Unresolved Open Questions

_None._

### UI Coverage Gaps

_None._

## Resolved Issues

- **OQ-1** _(resolved_by next-frontend-foundation/TD-01)_ — Decidido Option A (`@t3-oss/env-nextjs` + `zod` em `lib/env.ts`).
- **OQ-2** _(resolved_by next-frontend-foundation/TD-02)_ — Decidido Option A (`next-frontend/.env` + `.env.example` com `API_BASE_URL` server-only e `NEXT_PUBLIC_APP_URL`).
- **OQ-3** _(resolved_by next-frontend-foundation/TD-03)_ — Decidido Option A (`openapi-fetch` com `createClient<paths>`).
- **OQ-4** _(resolved_by next-frontend-foundation/TD-04)_ — Decidido Option A (módulos `lib/bff/*.ts` derivando tipos de `openapi-typescript` + `bffFetch`).
- **OQ-5** _(resolved_by next-frontend-foundation/TD-05)_ — Decidido Option A (`openapi-msw` + handlers modulares por domínio + `msw/node` global no Vitest).
