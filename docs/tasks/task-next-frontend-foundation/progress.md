# task-next-frontend-foundation — Progress

**Status:** in_progress
**SIs:** 4/5 completed

### SI-1 — Infra: instalar dependências de env, OpenAPI, Vitest e MSW no `next-frontend/`

- **Status:** completed
- **Tests:** no tests
- **Observations:**
  - Installed devDependencies with `--legacy-peer-deps` due to `vitest@5.1.2` `peerOptional @types/node@"^22.0.0 || >=24.0.0"` conflicting with existing `@types/node: "^20"` in `next-frontend/package.json`.

### SI-2 — Configurar layout `.env` e validação de variáveis de ambiente (`lib/env.ts`)

- **Status:** completed
- **Tests:** 5 passing
- **Observations:**
  - Installed `vite` explicitly as a devDependency (`npm install -D --legacy-peer-deps vite`) because `--legacy-peer-deps` in SI-1 skipped `vitest@5`'s `vite` peer dependency.

### SI-3 — Gerar tipos OpenAPI e criar cliente HTTP tipado BFF / Server → NestJS (`lib/api/`)

- **Status:** completed
- **Tests:** 2 passing
- **Observations:**
  - Added read-only volume mount `../nestjs-project/openapi.json:/home/node/nestjs-project/openapi.json:ro` in `next-frontend/compose.yaml` so `npm run openapi:types` can resolve `../nestjs-project/openapi.json` from inside the container.

### SI-4 — Criar base do cliente HTTP tipado Componentes → BFF (`lib/bff/client.ts`)

- **Status:** completed
- **Tests:** 3 passing
- **Observations:** none

### SI-5 — Configurar Vitest e pilares modulares do MSW (`mocks/`)

- **Status:** pending
- **Tests:** pending
- **Observations:** none
