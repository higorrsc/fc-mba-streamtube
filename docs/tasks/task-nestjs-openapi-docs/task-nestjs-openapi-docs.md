---
kind: task
name: task-nestjs-openapi-docs
test_specs_aware: true
sources_mtime:
  docs/tasks/task-nestjs-openapi-docs/context.md: "2026-12-09 11:03:00.008462126 -0300"
  docs/tasks/task-nestjs-openapi-docs/library-refs.md: "2026-12-09 10:29:42.548888466 -0300"
  docs/decisions/technical-decisions-nestjs-openapi-docs.md: "2026-12-09 10:57:00.436533351 -0300"
  docs/decisions/technical-decisions-auth-backend.md: "2026-12-09 09:45:39.181454355 -0300"
  docs/phases/phase-02-auth-backend/context.md: "2026-12-09 09:53:35.441348414 -0300"
---

# NestJS OpenAPI Docs

## Objective

Decisões pendentes de documentação OpenAPI no NestJS: exportação de openapi.json para contrato FE↔BE, política de exposição por ambiente e interface de visualização.

---

## Step Implementations

### SI-1 — Configurar `SWAGGER_ENABLED` e exposição condicional do Swagger UI (`/docs` e `/docs-json`)

**Description:** Validar `SWAGGER_ENABLED` via `zod` e configurar o `DocumentBuilder` + `SwaggerModule.setup('docs', ...)` no bootstrap do NestJS com exposição condicional ao ambiente (`NODE_ENV !== 'production'` ou `SWAGGER_ENABLED=true`).

**Technical actions:**

1. Atualizar `nestjs-project/src/config/env.validation.ts` para validar `SWAGGER_ENABLED` via `zod` como boolean/string opcional com default derivado de `NODE_ENV !== 'production'` (per `nestjs-openapi-docs/TD-02`).
2. Atualizar `nestjs-project/.env.example` e `nestjs-project/.env.test` documentando `SWAGGER_ENABLED` (per `nestjs-openapi-docs/TD-02`).
3. Criar helper `nestjs-project/src/config/swagger.config.ts` com `createSwaggerConfig()` (`DocumentBuilder`) e `setupSwagger(app)` (`SwaggerModule.createDocument(app, config)` + `SwaggerModule.setup('docs', app, documentFactory)`), mantendo a Swagger UI padrão do `@nestjs/swagger` (per `nestjs-openapi-docs/TD-03`) e alinhado com `### API Contracts → GET /docs` e `GET /docs-json`.
4. Invocar `setupSwagger(app)` em `nestjs-project/src/main.ts` somente quando `NODE_ENV !== 'production'` ou `SWAGGER_ENABLED === true` (per `nestjs-openapi-docs/TD-02`).

**Tests:**

| Artifact             | Layer                                                                     | Test file                                             |
| -------------------- | ------------------------------------------------------------------------- | ----------------------------------------------------- |
| `env.validation.ts`  | Unit: default de `SWAGGER_ENABLED` por `NODE_ENV` e parsing explícito     | `nestjs-project/src/config/env.validation.spec.ts`    |
| `GET /docs` / `-json`| E2E: `200` em dev / `SWAGGER_ENABLED=true` e `404` em `production` padrão | `nestjs-project/test/swagger.e2e-spec.ts`             |

**Dependencies:** none

**Acceptance criteria:**

- `GET /docs` com `NODE_ENV !== 'production'` retorna `200` com `Content-Type: text/html` servindo a Swagger UI padrão
- `GET /docs-json` com `NODE_ENV !== 'production'` retorna `200` com `Content-Type: application/json` contendo o documento OpenAPI 3.x
- `GET /docs` e `GET /docs-json` com `NODE_ENV=production` e `SWAGGER_ENABLED` ausente ou `false` retornam `404`
- `GET /docs` e `GET /docs-json` com `NODE_ENV=production` e `SWAGGER_ENABLED=true` retornam `200`

---

### SI-2 — Criar script de exportação estática de `nestjs-project/openapi.json` e documentar consumo `openapi-typescript`

**Description:** Implementar script CLI no `nestjs-project/` que gera `nestjs-project/openapi.json` via `SwaggerModule.createDocument` sem subir servidor HTTP e documentar a sincronização via `openapi-typescript` para o futuro `next-frontend/`.

**Technical actions:**

1. Criar `nestjs-project/src/scripts/export-openapi.ts` inicializando `NestFactory.create(AppModule, { logger: false })`, reutilizando `createSwaggerConfig()` de `nestjs-project/src/config/swagger.config.ts` e `SwaggerModule.createDocument(app, config)` para gravar `nestjs-project/openapi.json` e encerrar com `await app.close()` sem abrir porta HTTP (per `nestjs-openapi-docs/TD-01`).
2. Adicionar script `"openapi:export"` em `nestjs-project/package.json` executando `export-openapi.ts` (per `nestjs-openapi-docs/TD-01`).
3. Documentar o fluxo de exportação de `nestjs-project/openapi.json` e o comando consumidor `npx openapi-typescript ../nestjs-project/openapi.json -o src/types/api.d.ts` (para uso quando `next-frontend/` for inicializado, alinhado com `### Frontend Runtime → nestjs-openapi-docs/TD-01`).

**Tests:**

| Artifact             | Layer                                                                                    | Test file                                                   |
| -------------------- | ---------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| `export-openapi.ts`  | Integration: gera `openapi.json` válido (`openapi`, `paths`, `components`) sem bind HTTP | `nestjs-project/src/scripts/export-openapi.integration-spec.ts` |

**Dependencies:** SI-1 — reutiliza `createSwaggerConfig()` criado em `SI-1`

**Acceptance criteria:**

- Executar `npm run openapi:export` em `nestjs-project/` gera `nestjs-project/openapi.json` válido sem iniciar servidor HTTP em porta de rede
- `nestjs-project/openapi.json` contém as chaves `openapi`, `paths` e `components` refletindo os controllers e DTOs registrados no `AppModule`
- `nestjs-project/openapi.json` é gerado com sucesso mesmo quando `NODE_ENV=production` e `SWAGGER_ENABLED=false`

---

### SI-3 (amendment of SI-2) — Decorar controllers e DTOs com `@nestjs/swagger` e regenerar `openapi.json`

**Description:** Adicionar decorators explícitos do `@nestjs/swagger` (`@ApiTags`, `@ApiOperation`, `@ApiResponse`, `@ApiProperty`, `@ApiCookieAuth`, `@ApiExtraModels`) nos controllers e DTOs do `nestjs-project` e regenerar `nestjs-project/openapi.json` com parâmetros de request, schemas de response, erros (`ApiErrorEnvelope`) e status codes completos.

**Technical actions:**

1. Decorar os DTOs em `nestjs-project/src/auth/dto/*.dto.ts` e `nestjs-project/src/common/openapi/api-error-envelope.dto.ts` com `@ApiProperty` / `@ApiPropertyOptional` (exemplos, formatos, limites `minLength`/`maxLength`, `enum` e descrições — per `nestjs-openapi-docs/TD-01` Revision `2026-12-09` e `auth-backend/TD-13`, `auth-backend/TD-14`).
2. Decorar `nestjs-project/src/auth/auth.controller.ts` com `@ApiTags('auth')`, `@ApiOperation`, `@ApiBody` (quando aplicável), `@ApiResponse` para cada status code de sucesso (`200`, `201`, `204`) e erro (`400`, `401`, `403`, `409`, `429` referenciando `ApiErrorEnvelopeDto`), e `@ApiCookieAuth('access_token')` nos endpoints autenticados (`POST /auth/logout`, `GET /auth/me`) (per `nestjs-openapi-docs/TD-01` Revision `2026-12-09` e `auth-backend/TD-12`).
3. Decorar `nestjs-project/src/health/health.controller.ts` e `nestjs-project/src/app.controller.ts` com `@ApiTags`, `@ApiOperation` e `@ApiResponse` para seus respectivos status codes (`200`, `503`) (per `nestjs-openapi-docs/TD-01` Revision `2026-12-09`).
4. Executar `npm run openapi:export` em `nestjs-project/` para regenerar `nestjs-project/openapi.json` com os novos schemas e respostas detalhadas (per `nestjs-openapi-docs/TD-01`).

**Tests:**

| Artifact             | Layer                                                                                                              | Test file                                                       |
| -------------------- | ------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------- |
| `export-openapi.ts`  | Integration: `openapi.json` contém `requestBody`, schemas de `response`, `ApiErrorEnvelopeDto` e `security` cookie | `nestjs-project/src/scripts/export-openapi.integration-spec.ts` |

**Dependencies:** SI-2 — estende o artefato `nestjs-project/openapi.json` gerado em `SI-2`

**Acceptance criteria:**

- `nestjs-project/openapi.json` contém `requestBody` com schema referenciado para todos os endpoints `POST /auth/*` que recebem payload
- `nestjs-project/openapi.json` contém respostas documentadas para cada status code de sucesso e erro (incluindo `400`, `401`, `403`, `409`, `429` com schema `ApiErrorEnvelopeDto`)
- `GET /auth/me` e `POST /auth/logout` declaram requisito de segurança `access_token` (`cookie`) no `openapi.json`
- Todos os DTOs em `components.schemas` possuem propriedades tipadas com constraints/exemplos via `@ApiProperty`

---

## Technical Specifications

### API Contracts

> _Exposição condicional ao ambiente (`NODE_ENV !== 'production'` ou `SWAGGER_ENABLED=true`, per `nestjs-openapi-docs/TD-02`), utilizando a Swagger UI padrão do `@nestjs/swagger` (per `nestjs-openapi-docs/TD-03`). Quando desabilitado em produção sem opt-in, as rotas abaixo não são registradas e retornam `404`._

#### GET /docs (SI-1)

**Request headers:**

- None (acesso público de documentação quando habilitado)

**Response 200:**

- Content-Type: `text/html` — Swagger UI interativa servida via `SwaggerModule.setup('docs', app, documentFactory)`

**Error responses:**

- 404 Not Found: quando `NODE_ENV=production` e `SWAGGER_ENABLED` não é `true`

---

#### GET /docs-json (SI-1)

**Request headers:**

- None (acesso público de documentação quando habilitado)

**Response 200:**

- Content-Type: `application/json` — documento OpenAPI 3.x gerado por `SwaggerModule.createDocument(app, config)`

**Error responses:**

- 404 Not Found: quando `NODE_ENV=production` e `SWAGGER_ENABLED` não é `true`

### Frontend Runtime

#### nestjs-openapi-docs/TD-01 — Exportação do artefato `openapi.json` e sincronização de contrato Backend ↔ Frontend

**Pattern:** gerar `nestjs-project/openapi.json` via script e usar `openapi-typescript` no `next-frontend/` garante sincronização de schema e contrato OpenAPI sem exigir a API rodando em builds do frontend, mantendo o artefato gerado dentro do subprojeto produtor.

**Setup:**

```bash
# next-frontend/ (consumidor — aplicar quando next-frontend/ for inicializado)
npx openapi-typescript ../nestjs-project/openapi.json -o src/types/api.d.ts
```

**Aplicação:** aplica-se a todos os futuros clientes HTTP, BFF route handlers e Server/Client Components em `next-frontend/` que consumam endpoints da API NestJS, utilizando os tipos estáticos gerados em `src/types/api.d.ts` a partir de `nestjs-project/openapi.json`.

**Migração:**

_No existing files require refactor — Setup SI is the only application of this pattern in the current phase._

**Verificação:**

- **Unit:** _N/A nesta task (`next-frontend/` ainda não inicializado); geração de `nestjs-project/openapi.json` validada no subprojeto produtor._
- **Integration:** _Script de exportação gera `nestjs-project/openapi.json` válido (JSON parseável com `openapi`, `paths` e `components`) sem exigir servidor HTTP em execução._
- **E2E:** _N/A._
- **Regression guards:** _Suítes existentes de `nestjs-project` (`npm test` e `npm run test:e2e`) continuam passando sem alteração._

---

## Dependency Map

```text
SI-1 (root — Configurar SWAGGER_ENABLED e exposição condicional do Swagger UI)
└── SI-2 — depends on SI-1 (reutiliza createSwaggerConfig() para exportar nestjs-project/openapi.json)
    └── SI-3 (amendment of SI-2) — depends on SI-2 (decora controllers/DTOs e regenera openapi.json)
```

---

## Deliverables

- [ ] SI-1 — Configurar `SWAGGER_ENABLED` e exposição condicional do Swagger UI (`/docs` e `/docs-json`)
- [ ] SI-2 — Criar script de exportação estática de `nestjs-project/openapi.json` e documentar consumo `openapi-typescript`
- [ ] SI-3 (amendment of SI-2) — Decorar controllers e DTOs com `@nestjs/swagger` e regenerar `openapi.json`

**Full test suites:**

- [ ] Backend tests pass (`docker compose exec nestjs-api npm test`)
- [ ] E2E tests pass (`docker compose exec nestjs-api npm run test:e2e`)
- [ ] Type/compilation checks pass (`docker compose exec nestjs-api npx tsc --noEmit`)
- [ ] Lint passes (`docker compose exec nestjs-api npm run lint`)
- [ ] Project builds successfully (`docker compose exec nestjs-api npm run build`)
