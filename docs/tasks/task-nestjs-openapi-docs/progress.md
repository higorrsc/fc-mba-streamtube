# task-nestjs-openapi-docs — Progress

**Status:** completed
**SIs:** 3/3 completed

### SI-1 — Configurar `SWAGGER_ENABLED` e exposição condicional do Swagger UI (`/docs` e `/docs-json`)

- **Status:** completed
- **Tests:** 21 passing
- **Observations:** none

### SI-2 — Criar script de exportação estática de `nestjs-project/openapi.json` e documentar consumo `openapi-typescript`

- **Status:** completed
- **Tests:** 2 passing
- **Observations:** none

### SI-3 (amendment of SI-2) — Decorar controllers e DTOs com `@nestjs/swagger` e regenerar `openapi.json`

- **Status:** completed
- **Tests:** 2 passing
- **Observations:**
  - All DTOs in `nestjs-project/src/auth/dto/*.dto.ts` and `nestjs-project/src/common/openapi/api-error-envelope.dto.ts` already carried `@ApiProperty` decorators; SI-3 enriched controller annotations (`app.controller.ts`, `health.controller.ts`, `auth.controller.ts` response descriptions and `@ApiCookieAuth('access_token')` on `logout`) and regenerated `nestjs-project/openapi.json`.
