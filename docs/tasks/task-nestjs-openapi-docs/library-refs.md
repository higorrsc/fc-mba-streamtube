---
libs:
  "@nestjs/swagger":
    version: "^12.1.3"
    context7_id: "/nestjs/swagger"
    fetched_at: "2026-12-09T10:29:30-03:00"
  "openapi-typescript":
    version: "latest (next-frontend not yet initialized)"
    context7_id: "/openapi-ts/openapi-typescript"
    fetched_at: "2026-12-09T10:29:30-03:00"
  "zod":
    version: "^3.25.76"
    context7_id: "/colinhacks/zod"
    fetched_at: "2026-12-09T10:29:30-03:00"
sources_mtime:
  docs/decisions/technical-decisions-nestjs-openapi-docs.md: "2026-12-09 10:29:05.504896635 -0300"
---

# Library References — task-nestjs-openapi-docs

### @nestjs/swagger

- **Installed version:** `^12.1.3` (NestJS 12, ESM)
- **Context7 ID:** `/nestjs/swagger`
- **Relevant surfaces:**
  - `DocumentBuilder` + `SwaggerModule.createDocument(app, config)` para gerar o objeto `OpenAPIObject` (tanto para runtime em `/docs` / `/docs-json` quanto para exportação estática em `nestjs-project/openapi.json`).
  - `SwaggerModule.setup('docs', app, documentFactory)` para servir a Swagger UI padrão condicional ao ambiente (`NODE_ENV !== 'production'` ou `SWAGGER_ENABLED=true`).
  - Plugin CLI `@nestjs/swagger` já configurado em `nestjs-project/nest-cli.json` (`classValidatorShim: true`, `introspectComments: true`, `esmCompatible: true`).

### openapi-typescript

- **Version:** a ser instalado quando `next-frontend/` for inicializado
- **Context7 ID:** `/openapi-ts/openapi-typescript`
- **Relevant surfaces:**
  - CLI `npx openapi-typescript ../nestjs-project/openapi.json -o src/types/api.d.ts` para gerar tipos TypeScript estáticos a partir de `nestjs-project/openapi.json` sem dependência da API rodando em build time.

### zod

- **Installed version:** `^3.25.76`
- **Context7 ID:** `/colinhacks/zod`
- **Relevant surfaces:**
  - Validação de `SWAGGER_ENABLED` (ex.: boolean/string opcional com default derivado de `NODE_ENV !== 'production'`) em `nestjs-project/src/config/env.validation.ts`.
