---
kind: phase
name: phase-01-project-foundation
sources_mtime:
  docs/project-plan.md: "2026-12-03 09:26:15.839114877 -0300"
  docs/decisions/technical-decisions-project-foundation.md: "2026-12-09 09:44:32.378746748 -0300"
  .agents/skills/testing-guide-nestjs-project/SKILL.md: "2026-12-08 11:15:47.975121184 -0300"
---

# phase-01-project-foundation — Context

## Scope

**Phase name:** Fase 01 — Configuração Base do Projeto
**Capabilities** (literal, `docs/project-plan.md`):

- Repositório com estrutura de monorepo (frontend e backend)
- Projeto Next.js (frontend) (será criado depois, não agora) e Nest.js (backend) inicializados
- Ambiente de desenvolvimento local com todos os serviços via Docker Compose
- Estrutura inicial do banco de dados PostgreSQL (schema, migrations e seeds) (sem tabelas ainda)
- Fundação de IA para coding.

**Out of scope:** Criação do projeto Next.js (`next-frontend/`), tabelas de domínio, autenticação, upload de vídeo.
**Deliverables:** ambiente de desenvolvimento funcional, banco de dados configurado.
**Affected subprojects:** `nestjs-project/`
**Deferred subprojects:** `next-frontend/` ("será criado depois, não agora" conforme `docs/project-plan.md`)
**Sequencing notes:** Fase inicial do projeto; estabelece a fundação de monorepo, Docker Compose, banco de dados PostgreSQL, TypeORM, testes e documentação de IA consumida pelas fases seguintes.

**Neighbors (for boundary detection only):**

- **Phase 02:** Cadastro, Login e Gerenciamento de Conta (e-mail transacional, cadastro, canal automático, confirmação, login/sessão, logout, recuperação de senha, telas).

## Decisions Index

| Ref | Source | Scope | Topic | Status | Decision | Libraries |
| --- | --- | --- | --- | --- | --- | --- |
| project-foundation/TD-01 | phase | Repo-wide | Estrutura do monorepo e gerenciamento de workspaces | decided | A | — |
| project-foundation/TD-02 | phase | Repo-wide | Localização e organização do Docker Compose no monorepo | decided | C | — |
| project-foundation/TD-03 | phase | Repo-wide | Layout de arquivos `.env` e catálogo inicial de variáveis de ambiente | decided | B | — |
| project-foundation/TD-04 | phase | Backend | Biblioteca de validação de variáveis de ambiente no NestJS | decided | A | zod, @nestjs/config |
| project-foundation/TD-05 | phase | Backend | Estratégia de execução de migrations do TypeORM | decided | B | typeorm |
| project-foundation/TD-06 | phase | Backend | Mecanismo e estrutura de seeds do banco de dados | decided | A | — |
| project-foundation/TD-07 | phase | Backend | Estratégia de banco de dados e configuração de suítes de teste (Integração e E2E) | decided | A | vitest |
| project-foundation/TD-08 | phase | Backend | Endpoint de Health Check da API na Fase 01 | decided | A | @nestjs/terminus |
| project-foundation/TD-09 | phase | Repo-wide | Alinhamento da fundação de IA para coding | decided | A | — |

_Source files:_

- project-foundation — `docs/decisions/technical-decisions-project-foundation.md` (scope_type: phase)

## Capability Coverage

| Capability (from project-plan.md) | Covered by |
| --- | --- |
| Repositório com estrutura de monorepo (frontend e backend) | project-foundation/TD-01, project-foundation/TD-02 |
| Projeto Next.js (frontend) (será criado depois, não agora) e Nest.js (backend) inicializados | project-foundation/TD-07 |
| Ambiente de desenvolvimento local com todos os serviços via Docker Compose | project-foundation/TD-02, project-foundation/TD-03, project-foundation/TD-04, project-foundation/TD-07, project-foundation/TD-08 |
| Estrutura inicial do banco de dados PostgreSQL (schema, migrations e seeds) (sem tabelas ainda) | project-foundation/TD-03, project-foundation/TD-04, project-foundation/TD-05, project-foundation/TD-06, project-foundation/TD-07, project-foundation/TD-08 |
| Fundação de IA para coding. | project-foundation/TD-09 |

## Decisions Detail

### project-foundation/TD-01

**Recommendation:** os subprojetos rodam em containers Docker isolados e não compartilham código em runtime neste momento; manter diretórios independentes evita atrito de Dockerfiles e lockfiles sem impedir uma migração futura caso surja `packages/*`.
**Libraries:** —

### project-foundation/TD-02

**Recommendation:** manter `compose.yaml` isolado dentro de `nestjs-project/` nesta fase evita alteração imediata na estrutura existente.
**Libraries:** —

### project-foundation/TD-03

**Recommendation:** usar `.env` por subprojeto (`nestjs-project/.env`) e `.env.example` para separar variáveis por domínio desde o início, mantendo `DB_HOST=db` conforme regra de rede Docker do `AGENTS.md`.
**Libraries:** —

### project-foundation/TD-04

**Recommendation:** Zod é suportado nativamente pelo `validationSchema` do `@nestjs/config` no NestJS 12 via Standard Schema, oferece inferência de tipos e coerção limpa (`z.coerce.number()`) sem boilerplate.
**Libraries:** zod, @nestjs/config

### project-foundation/TD-05

**Recommendation:** `migrationsRun: true` no `TypeOrmModule.forRootAsync` garante que o ambiente local fique sempre atualizado automaticamente ao iniciar a API, mantendo `synchronize: false` e scripts CLI explícitos para geração e controle de migrations.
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

## Inherited Decisions Detail

_No inherited TD details available._

## Inherited Conventions

_None. Phase 01 is the first phase._

## Inherited Deferred Capabilities

_No inherited deferred capabilities._

## Non-UI / Deferred Capabilities

_None._

## Testing Requirements

### nestjs-project

| Artifact type | Required layers |
| --- | --- |
| Config / Env validation | Unit (`*.spec.ts`) |
| Modules (`*.module.ts`) | Unit (`*.module.spec.ts`) |
| TypeORM DataSource / NamingStrategy | Unit (`*.spec.ts`) + Integration (`*.integration-spec.ts`) |
| Database Seeds Runner | Integration (`*.integration-spec.ts`) |
| HTTP Endpoints (`HealthController`) | Unit (`*.spec.ts`) + E2E (`*.e2e-spec.ts`) |

### next-frontend

_Deferred subproject — testing requirements will be defined when the testing-guide skill is created._
