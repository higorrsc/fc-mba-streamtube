---
kind: task
name: task-nestjs-openapi-docs
status: clean
issue_count: 0
sources_mtime:
  docs/tasks/task-nestjs-openapi-docs/context.md: "2026-12-09 10:29:57.900884797 -0300"
  docs/decisions/technical-decisions-nestjs-openapi-docs.md: "2026-12-09 10:29:05.504896635 -0300"
issues:
  - id: OQ-1
    status: resolved
    summary: "nestjs-openapi-docs/TD-01 pending: Exportação de openapi.json e sincronização FE↔BE"
    resolved_by: nestjs-openapi-docs/TD-01
  - id: OQ-2
    status: resolved
    summary: "nestjs-openapi-docs/TD-02 pending: Política de exposição do OpenAPI por ambiente"
    resolved_by: nestjs-openapi-docs/TD-02
  - id: OQ-3
    status: resolved
    summary: "nestjs-openapi-docs/TD-03 pending: Interface de visualização (Swagger UI vs Scalar)"
    resolved_by: nestjs-openapi-docs/TD-03
---

# task-nestjs-openapi-docs — Validation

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

- **OQ-1** _(resolved_by nestjs-openapi-docs/TD-01)_ — `nestjs-openapi-docs/TD-01` decidido como Option A (script estático `nestjs-project/openapi.json` + `openapi-typescript`).
- **OQ-2** _(resolved_by nestjs-openapi-docs/TD-02)_ — `nestjs-openapi-docs/TD-02` decidido como Option A (habilitado fora de produção + `SWAGGER_ENABLED`).
- **OQ-3** _(resolved_by nestjs-openapi-docs/TD-03)_ — `nestjs-openapi-docs/TD-03` decidido como Option A (manter Swagger UI padrão do `@nestjs/swagger`).
