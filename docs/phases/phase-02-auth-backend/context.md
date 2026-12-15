---
kind: phase
name: phase-02-auth-backend
sources_mtime:
  docs/project-plan.md: "2026-12-03 09:26:15.839114877 -0300"
  docs/decisions/technical-decisions-auth-backend.md: "2026-12-09 09:45:39.181454355 -0300"
  docs/phases/phase-01-project-foundation/context.md: "2026-12-09 09:53:04.813355044 -0300"
  .agents/skills/testing-guide-nestjs-project/SKILL.md: "2026-12-08 11:15:47.975121184 -0300"
---

# phase-02-auth-backend — Context

## Scope

**Phase name:** Fase 02 — Cadastro, Login e Gerenciamento de Conta (slice `auth-backend`)
**Capabilities** (literal, `docs/project-plan.md` / `covers_capabilities`):

- Serviço de envio de e-mails transacionais
- Cadastro de usuário com e-mail e senha
- Criação automática do canal do usuário a partir do prefixo do e-mail
- Confirmação de conta via e-mail com link de ativação
- Login e controle de sessão do usuário
- Logout
- Recuperação de senha: solicitação via e-mail → link com token → redefinição

**Out of scope:** Telas de frontend (`auth-frontend`, slice irmão pendente), edição de `nickname` e `description` do canal (Fase 04).
**Deliverables:** fluxo completo de cadastro → confirmação → login → recuperação de senha funcionando no backend. Canal criado automaticamente para cada usuário.
**Affected subprojects:** `nestjs-project/`
**Deferred subprojects:** `next-frontend/` (coberto pelo slice irmão `auth-frontend`)
**Sequencing notes:** Depende da Fase 01 (`phase-01-project-foundation`). Os TDs `Cross-layer` (`auth-backend/TD-02`, `TD-07`, `TD-10`, `TD-12`, `TD-13`) definem o contrato HTTP que será herdado por `auth-frontend`.

**Neighbors (for boundary detection only):**

- **Phase 01:** Configuração Base do Projeto (monorepo, Docker Compose, `.env`, TypeORM, migrations/seeds, Vitest, `GET /health`).
- **Phase 03:** Upload e Processamento de Vídeos (storage, filas, upload 10GB, streaming).

## Decisions Index

| Ref | Source | Scope | Topic | Status | Decision | Libraries |
| --- | --- | --- | --- | --- | --- | --- |
| auth-backend/TD-01 | phase | Backend | Estratégia de sessão (stateless vs stateful) e revogação | decided | A | @nestjs/jwt, @nestjs/passport, passport, passport-jwt |
| auth-backend/TD-02 | phase | Cross-layer | Transporte e armazenamento dos tokens entre API e Frontend (contrato de sessão) | decided | A | cookie-parser |
| auth-backend/TD-03 | phase | Backend | Algoritmo de hash de senha | decided | A | argon2 |
| auth-backend/TD-04 | phase | Backend | Biblioteca de e-mail, templates e servidor SMTP de desenvolvimento | decided | A | @nestjs-modules/mailer, nodemailer, handlebars |
| auth-backend/TD-05 | phase | Backend | Modo de entrega dos e-mails (síncrono vs assíncrono) | decided | B | @nestjs/event-emitter |
| auth-backend/TD-06 | phase | Backend | Tokens de uso único para confirmação de conta e redefinição de senha | decided | A | — |
| auth-backend/TD-07 | phase | Cross-layer | Destino dos links enviados por e-mail (página do frontend vs endpoint GET da API) | decided | A | — |
| auth-backend/TD-08 | phase | Backend | Criação automática do canal — momento e mecanismo | decided | A | — |
| auth-backend/TD-09 | phase | Backend | Geração e unicidade do handle do canal a partir do prefixo do e-mail | decided | B | — |
| auth-backend/TD-10 | phase | Cross-layer | Política de enumeração de contas nas respostas de auth (contrato de erros) | decided | C | — |
| auth-backend/TD-11 | phase | Backend | Verificação de e-mails nos testes e2e | decided | B | — |
| auth-backend/TD-12 | phase | Cross-layer | Contrato de Endpoints, Payload de Cadastro e Modelagem Inicial (`User` e `Channel`) | decided | A | — |
| auth-backend/TD-13 | phase | Cross-layer | Formato Padrão de Resposta de Erro (`ApiErrorEnvelope`) | decided | A | — |
| auth-backend/TD-14 | phase | Backend | Política de Senha | decided | A | — |
| auth-backend/TD-15 | phase | Backend | Limites de Rate Limiting (`@nestjs/throttler`) | decided | A | @nestjs/throttler |

_Source files:_

- auth-backend — `docs/decisions/technical-decisions-auth-backend.md` (scope_type: phase)

## Capability Coverage

| Capability (from project-plan.md) | Covered by |
| --- | --- |
| Serviço de envio de e-mails transacionais | auth-backend/TD-04, auth-backend/TD-05, auth-backend/TD-11 |
| Cadastro de usuário com e-mail e senha | auth-backend/TD-03, auth-backend/TD-10, auth-backend/TD-12, auth-backend/TD-13, auth-backend/TD-14, auth-backend/TD-15 |
| Criação automática do canal do usuário a partir do prefixo do e-mail | auth-backend/TD-08, auth-backend/TD-09, auth-backend/TD-12 |
| Confirmação de conta via e-mail com link de ativação | auth-backend/TD-06, auth-backend/TD-07, auth-backend/TD-12, auth-backend/TD-13, auth-backend/TD-15 |
| Login e controle de sessão do usuário | auth-backend/TD-01, auth-backend/TD-02, auth-backend/TD-10, auth-backend/TD-12, auth-backend/TD-13, auth-backend/TD-15 |
| Logout | auth-backend/TD-01, auth-backend/TD-12 |
| Recuperação de senha: solicitação via e-mail → link com token → redefinição | auth-backend/TD-06, auth-backend/TD-07, auth-backend/TD-10, auth-backend/TD-12, auth-backend/TD-13, auth-backend/TD-14, auth-backend/TD-15 |

## Decisions Detail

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

## Inherited Decisions Detail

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

## Inherited Conventions

- Monorepo com subprojetos independentes (`nestjs-project/`, futuro `next-frontend/`) sem workspace manager na raiz _(from phase 01)_
- `compose.yaml` e `.env` / `.env.example` / `.env.test` centralizados em `nestjs-project/`, usando nomes de serviço Docker (`DB_HOST=db`) _(from phase 01)_
- TypeORM com `SnakeNamingStrategy`, `synchronize: false`, `migrationsRun: true` e CLI `typeorm-ts-node-esm` _(from phase 01)_
- Vitest 4 com `*.spec.ts` (unit), `*.integration-spec.ts` e `*.e2e-spec.ts` sequenciais (`fileParallelism: false`) contra `streamtube_test` _(from phase 01)_

## Inherited Deferred Capabilities

_No inherited deferred capabilities._

## Non-UI / Deferred Capabilities

_None._

## Testing Requirements

### nestjs-project

| Artifact type | Required layers |
| --- | --- |
| Config / Env validation | Unit (`*.spec.ts`) |
| Filters / Middleware / Guards | Unit (`*.spec.ts`) + E2E (`*.e2e-spec.ts`) |
| TypeORM Entities | Integration (`*.integration-spec.ts`) |
| Services / Domain logic | Unit (`*.spec.ts`) + Integration (`*.integration-spec.ts`) |
| Event Listeners | Unit (`*.spec.ts`) + Integration (`*.integration-spec.ts`) |
| Controllers / Auth Flows | E2E (`*.e2e-spec.ts`) |

### next-frontend

_Deferred subproject — covered by sibling slice `auth-frontend`._
