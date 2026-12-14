---
kind: task
name: task-next-frontend-foundation
sources_mtime:
  docs/decisions/technical-decisions-next-frontend-foundation.md: "2026-12-14T13:39:20-03:00"
  docs/decisions/technical-decisions-nestjs-openapi-docs.md: "2026-12-09T11:31:46-03:00"
  docs/decisions/technical-decisions-project-foundation.md: "2026-12-09T09:44:32-03:00"
  docs/phases/phase-02-auth-backend/context.md: "2026-12-09T09:53:35-03:00"
  .agents/skills/testing-guide-next-frontend/SKILL.md: "2026-12-09T13:35:58-03:00"
---

# task-next-frontend-foundation — Context

## Scope

> Fundação técnica do next-frontend: organização e validação de variáveis de ambiente, integração tipada com OpenAPI (BFF ↔ NestJS e Componentes ↔ BFF) e arquitetura modular de MSW para testes.

## Decisions Index

| Ref | Source | Scope | Topic | Status | Decision | Libraries | Renders in |
| --- | --- | --- | --- | --- | --- | --- | --- |
| next-frontend-foundation/TD-01 | ad-hoc | Frontend | Validação e organização de variáveis de ambiente no `next-frontend/` | decided | Option A: `@t3-oss/env-nextjs` + `zod` (`lib/env.ts`) com separação `server` / `client` | `@t3-oss/env-nextjs`, `zod` | frontend-runtime |
| next-frontend-foundation/TD-02 | ad-hoc | Repo-wide | Catálogo inicial de variáveis de ambiente e layout `.env` do `next-frontend/` | decided | Option A: `next-frontend/.env` + `.env.example` com `API_BASE_URL` server-only e `NEXT_PUBLIC_APP_URL` | — | — |
| next-frontend-foundation/TD-03 | ad-hoc | Frontend | Cliente HTTP tipado para chamadas BFF / Server → NestJS API (`openapi-typescript`) | decided | Option A: `openapi-fetch` (`createClient<paths>`) sobre os tipos gerados pelo `openapi-typescript` | `openapi-fetch`, `openapi-typescript` | frontend-runtime |
| next-frontend-foundation/TD-04 | ad-hoc | Frontend | Tipagem do contrato e chamadas HTTP Componentes (Client) → BFF (Route Handlers) | decided | Option A: Módulos de contrato/client BFF por domínio (`lib/bff/*.ts`) derivando tipos de `openapi-typescript` + helper `bffFetch` | `openapi-typescript` | frontend-runtime |
| next-frontend-foundation/TD-05 | ad-hoc | Frontend | Arquitetura da base MSW (`mocks/`) e tipagem de handlers OpenAPI nos testes | decided | Option A: `openapi-msw` (`createOpenApiHttp<paths>`) + handlers modulares por domínio (`mocks/handlers/*.ts`) + `msw/node` global no Vitest | `openapi-msw`, `msw`, `vitest`, `openapi-typescript` | frontend-runtime |

_Source files:_

- next-frontend-foundation — `docs/decisions/technical-decisions-next-frontend-foundation.md` (scope_type: ad-hoc, related_phases: [])

## Decisions Detail

### next-frontend-foundation/TD-01

**Recommendation:** `@t3-oss/env-nextjs` + `zod` mantém a consistência com o `zod` já usado no `nestjs-project/` e adiciona proteção nativa contra vazamento de variáveis `server` para o bundle client do Next.js 16.
**Renders in:** frontend-runtime
**Libraries:** @t3-oss/env-nextjs, zod

### next-frontend-foundation/TD-02

**Recommendation:** mantém a URL do `nestjs-api` restrita ao servidor (`API_BASE_URL=http://host.docker.internal:3000`) respeitando a rede Docker e reforçando o isolamento via BFF.
**Libraries:** —

### next-frontend-foundation/TD-03

**Recommendation:** `openapi-fetch` é o par oficial do `openapi-typescript` (`nestjs-openapi-docs/TD-01`), preserva o `fetch` nativo para Next.js 16 e MSW e entrega tipagem ponta-a-ponta com mínimo boilerplate.
**Renders in:** frontend-runtime
**Libraries:** openapi-fetch, openapi-typescript

### next-frontend-foundation/TD-04

**Recommendation:** deriva os tipos do BFF diretamente dos schemas gerados pelo `openapi-typescript`, evitando duplicação de DTOs e padronizando o consumo de `/api/*` e `ApiErrorEnvelope` nos componentes.
**Renders in:** frontend-runtime
**Libraries:** openapi-typescript

### next-frontend-foundation/TD-05

**Recommendation:** `openapi-msw` + handlers modulares por domínio + `msw/node` no `vitest.setup.ts` garante que a API fake tenha exatamente o mesmo contrato tipado do `nestjs-project/openapi.json` e cresça de forma incremental a cada fase.
**Renders in:** frontend-runtime
**Libraries:** openapi-msw, msw, vitest, openapi-typescript

## Inherited Decisions Detail

### auth-backend/TD-01

**Recommendation:** dá revogação real (logout, troca de senha, detecção de roubo de refresh) usando só o PostgreSQL que já existe, e mantém o padrão `@nestjs/jwt` + Passport da skill. A janela de até 15 min do access é aceitável para uma plataforma de vídeo. Valores canônicos: access `15m`, refresh `7d` deslizante (a cada rotação bem-sucedida dentro da mesma `family`).
**Libraries:** @nestjs/jwt, @nestjs/passport, passport, passport-jwt

### auth-backend/TD-02

**Recommendation:** com o frontend em Next.js (SSR/RSC/middleware), cookies `httpOnly` são o único transporte que o servidor do Next lê nativamente e que não expõe o token ao JS. O CSRF fica coberto por `SameSite=Lax` + exigência de `Content-Type: application/json` nas mutações `/auth/*` (incluindo `/auth/refresh` e `/auth/logout`), sem token anti-CSRF. Para testes e2e, o supertest lida bem com `Set-Cookie` com `Secure` condicional ao ambiente.
**Libraries:** cookie-parser

### auth-backend/TD-03

**Recommendation:** argon2id é o padrão atual do OWASP, evita o limite de 72 bytes do bcrypt e tem `needsRehash` pronto. O custo de addon nativo é baixo porque o build acontece dentro do container (`Dockerfile.dev`), onde há prebuilds para linux x64/arm64 (glibc e musl).
**Libraries:** argon2

### auth-backend/TD-04

**Recommendation:** o diagrama C4 já define o e-mail via SMTP, e o `@nestjs-modules/mailer` é a integração Nest idiomática e compatível com Nest 12. O Mailpit dá um ambiente local totalmente containerizado, com UI e API para os testes. A escolha do provedor de produção fica para a Fase 07 sem mudar código.
**Libraries:** @nestjs-modules/mailer, nodemailer, handlebars

### auth-backend/TD-05

**Recommendation:** atende ao requisito sem antecipar a decisão de fila da Fase 03 e mantém o tempo de resposta uniforme (ajuda o TD-10). A perda em restart é mitigada pelo endpoint de reenvio de confirmação e pela nova solicitação de reset. Quando a fila for escolhida na Fase 03, o listener pode virar um producer sem mudar o domínio de auth.
**Libraries:** @nestjs/event-emitter

### auth-backend/TD-06

**Recommendation:** é o padrão do OWASP Forgot Password Cheat Sheet: uso único real, invalidação de pedidos anteriores e hash em repouso, usando só PostgreSQL. Políticas canônicas: confirmação expira em `24h`, reset em `1h`; um reset concluído revoga todos os refresh tokens do usuário (TD-01). Rotina periódica de limpeza de expirados fica fora de escopo da Fase 02.
**Libraries:** —

### auth-backend/TD-07

**Recommendation:** um padrão único para os dois fluxos, sem GET mutável e robusto contra pré-fetch de clientes de e-mail. Antes do frontend existir, o contrato (rotas do frontend + endpoints POST) já fica fixado e testável via e2e.
**Libraries:** —

### auth-backend/TD-08

**Recommendation:** a invariante "todo usuário tem canal" é estrutural para as fases seguintes, e só a transação a garante sem infraestrutura de retry. O SRP continua preservado porque cada módulo cria a própria entidade e só a orquestração fica no serviço de registro.
**Libraries:** —

### auth-backend/TD-09

**Recommendation:** operacionalmente mais simples (só o unique constraint + retry, sem varredura) e a diferença de UX é pequena, já que a Fase 04 permite editar o nickname. As duas opções são equivalentes em segurança; se handles numéricos forem preferidos por estética, a Option A também atende.
**Libraries:** —

### auth-backend/TD-10

**Recommendation:** segue o equilíbrio do OWASP Authentication Cheat Sheet: respostas genéricas onde a enumeração é gratuita (recuperação, login) e explícitas onde esconder destrói a UX sem ganho real (cadastro). Combina com o envio assíncrono do TD-05 para manter tempos de resposta uniformes.
**Libraries:** —

### auth-backend/TD-11

**Recommendation:** o projeto já roda e2e contra o PostgreSQL real em container, e o Mailpit (TD-04) já estará no compose, então a mesma filosofia vale para o e-mail sem caminhos de código exclusivos de teste. O polling é um helper pequeno.
**Libraries:** —

### auth-backend/TD-12

**Recommendation:** mantém o cadastro mínimo `{ email, password }`, preserva YAGNI nas entidades `User` (`id`, `email`, `passwordHash`, `isConfirmed`, `createdAt`, `updatedAt`) e `Channel` (`id`, `userId`, `handle`, `name`, `createdAt`, `updatedAt` — sem `nickname`/`description` até a Fase 04) e fixa o contrato completo de endpoints (`POST /auth/register` → `201`, `POST /auth/confirmations` → `204`, `POST /auth/confirmations/resend` → `204`, `POST /auth/login` → `200`, `POST /auth/refresh` → `204`, `POST /auth/logout` → `204`, `POST /auth/password-resets` → `204`, `POST /auth/password-resets/confirm` → `204`, `GET /auth/me` → `200`) compatível com cookies `httpOnly` (TD-02).
**Libraries:** —

### auth-backend/TD-13

**Recommendation:** padroniza o contrato HTTP de erro entre backend e frontend como `{ statusCode: number, error: string, message: string | string[] }` via `DomainExceptionFilter`, usando códigos estáveis em `SCREAMING_SNAKE_CASE`, `VALIDATION_ERROR` com `string[]` para falhas de `ValidationPipe` (400) e `INTERNAL_SERVER_ERROR` genérico para 500 sem vazamento de detalhes.
**Libraries:** —

### auth-backend/TD-14

**Recommendation:** adota comprimento mínimo de 8 e máximo de 128 caracteres (protegendo `argon2id` contra DoS), sem regras arbitrárias de composição e sem `trim()`, em conformidade com NIST SP 800-63B e OWASP.
**Libraries:** —

### auth-backend/TD-15

**Recommendation:** usa `@nestjs/throttler` em memória com limite global `60/60s` por IP e overrides estritos (`POST /auth/login` `5/60s`, `POST /auth/register` `5/60s`, `POST /auth/password-resets` `3/60s`, `POST /auth/confirmations/resend` `3/60s`, `POST /auth/password-resets/confirm` `5/60s`, `POST /auth/confirmations` `10/60s`, `POST /auth/refresh` `20/60s`), com `THROTTLE_ENABLED=false` opcional em `NODE_ENV=test` e specs dedicadas para `429`.
**Libraries:** @nestjs/throttler

### nestjs-openapi-docs/TD-01

**Recommendation:** gerar `nestjs-project/openapi.json` via script e usar `openapi-typescript` no `next-frontend/` garante sincronização de schema e contrato OpenAPI sem exigir a API rodando em builds do frontend, mantendo o artefato gerado dentro do subprojeto produtor.
**Libraries:** @nestjs/swagger, openapi-typescript

**Revisions:**

- 2026-12-09 — Exigir decorators `@nestjs/swagger` (`@ApiOperation`, `@ApiResponse`, `@ApiProperty`, `@ApiCookieAuth`) nos controllers/DTOs para enriquecer `openapi.json`. Rationale: o `openapi.json` gerado apenas pelo plugin CLI ficou genérico, sem detalhes de parâmetros de request, payloads de response, schemas de erro (`ApiErrorEnvelope`) nem status codes explícitos.

### nestjs-openapi-docs/TD-02

**Recommendation:** desabilitar `/docs` em produção por padrão (`NODE_ENV !== 'production'`) com opt-in via `SWAGGER_ENABLED` oferece segurança por padrão sem atrapalhar o fluxo local em desenvolvimento.
**Libraries:** @nestjs/swagger, zod

### nestjs-openapi-docs/TD-03

**Recommendation:** manter o Swagger UI padrão do `@nestjs/swagger` evita dependências adicionais e atende plenamente às necessidades atuais de documentação e teste local sem custo de manutenção extra.
**Libraries:** @nestjs/swagger

### project-foundation/TD-01

**Recommendation:** os subprojetos rodam em containers Docker isolados e não compartilham código em runtime neste momento; manter diretórios independentes evita atrito de Dockerfiles e lockfiles sem impedir uma migração futura caso surja `packages/*`.
**Libraries:** —

### project-foundation/TD-02

**Recommendation:** um `compose.yaml` único na raiz centraliza `db`, `nestjs-api` e futuros serviços (`next-frontend`, `mailpit`, `minio`, fila) com resolução previsível de rede e variáveis de ambiente, evitando armadilhas de caminhos relativos do `include:`.
**Libraries:** —

### project-foundation/TD-03

**Recommendation:** centralizar `.env` e `.env.example` na raiz mantém `compose.yaml` e `nestjs-api` sincronizados com uma única fonte de verdade para as credenciais do PostgreSQL (`DB_HOST=db` conforme regra de rede Docker do `AGENTS.md`).
**Libraries:** —

### project-foundation/TD-04

**Recommendation:** Zod é suportado nativamente pelo `validationSchema` do `@nestjs/config` no NestJS 12 via Standard Schema, oferece inferência de tipos e coerção limpa (`z.coerce.number()`) sem boilerplate.
**Libraries:** zod, @nestjs/config

### project-foundation/TD-05

**Recommendation:** manter `migrationsRun: false` na API e executar migrations via CLI explícita (`typeorm-ts-node-esm`) segue as melhores práticas de produção e a skill `typeorm`, deixando os testes automatizados responsáveis por preparar seu próprio banco de teste.
**Libraries:** typeorm

### project-foundation/TD-06

**Recommendation:** um runner standalone via `NestFactory.createApplicationContext` em `src/database/seeds/` funciona nativamente com ESM, TypeScript 6 e NestJS 12, além de permitir reutilizar repositórios e serviços do domínio nas fases seguintes.
**Libraries:** —

### project-foundation/TD-07

**Recommendation:** criar `streamtube_test` via `docker-entrypoint-initdb.d/` e configurar `fileParallelism: false` no Vitest para integração e E2E entrega isolamento entre dev e testes sem precisar expor o Docker socket dentro do container `nestjs-api`.
**Libraries:** vitest

### project-foundation/TD-08

**Recommendation:** `@nestjs/terminus` com `TypeOrmHealthIndicator` valida a conexão real com o PostgreSQL desde a Fase 01 com padrão oficial do ecossistema NestJS.
**Libraries:** @nestjs/terminus

### project-foundation/TD-09

**Recommendation:** corrigir os `AGENTS.md` para a realidade do repositório e adicionar a skill `testing-guide-nestjs-project` mantém a fundação de IA consistente, agnóstica de ferramenta e pronta para as próximas fases.
**Libraries:** —

## Inherited Conventions

- Monorepo com subprojetos independentes (`nestjs-project/`, futuro `next-frontend/`) sem workspace manager na raiz _(from phase 01)_
- `compose.yaml` e `.env` / `.env.example` / `.env.test` centralizados em `nestjs-project/`, usando nomes de serviço Docker (`DB_HOST=db`) _(from phase 01)_
- TypeORM com `SnakeNamingStrategy`, `synchronize: false`, `migrationsRun: true` e CLI `typeorm-ts-node-esm` _(from phase 01)_
- Vitest 4 com `*.spec.ts` (unit), `*.integration-spec.ts` e `*.e2e-spec.ts` sequenciais (`fileParallelism: false`) contra `streamtube_test` _(from phase 01)_

## Inherited Deferred Capabilities

_No inherited deferred capabilities._

## UI Inventory

_Frontend-runtime only — no screen inventory needed for this phase.
Run /screen-inventory next-frontend-foundation if a UI surface is added in a future revision._

## Non-UI / Deferred Capabilities

_None._

## Testing Requirements

Fonte: `.agents/skills/testing-guide-next-frontend/SKILL.md` (`testing-guide-next-frontend`).

| Artifact created / modified                                          | Required tests                                                                              | Guide                                    |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | ---------------------------------------- |
| Client Component (`"use client"`)                                    | Integration: DOM interactions, state, error/loading states (Vitest + RTL)                   | `artifacts/client-components.md`         |
| Page / Layout (`app/**/page.tsx`, `layout.tsx`)                      | E2E: critical flow / smoke (Playwright); skip unit tests                                    | `artifacts/pages-and-layouts.md`         |
| UI Primitive (`components/ui/*.tsx`)                                 | Integration: custom branching props only (e.g., `loading`, `asChild`); skip thin wrappers   | `artifacts/ui-primitives.md`             |
| Presentational / Icon (`components/*.tsx`, `components/icons/*.tsx`) | Skip unless branching/conditional props exist                                               | `artifacts/presentational-components.md` |
| Utility (`lib/*.ts`)                                                 | Unit: branching logic or configured lib contract (e.g., `cn`, `env`, `apiFetch`/`bffFetch`) | `artifacts/utilities.md`                 |
| BFF Route Handler (`app/api/**/route.ts`)                            | Integration: direct handler call + `msw/node`                                               | `artifacts/bff-route-handlers.md`        |
| Future types (hooks, actions, fetchers, middleware, boundaries)      | See type-specific rules                                                                     | `artifacts/future-types.md`              |
