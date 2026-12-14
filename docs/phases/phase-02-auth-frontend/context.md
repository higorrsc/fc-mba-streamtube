---
kind: phase
name: phase-02-auth-frontend
sources_mtime:
  docs/project-plan.md: "2026-12-03 09:26:15.839114877 -0300"
  docs/decisions/technical-decisions-auth-frontend.md: "2026-12-14 19:33:53.327253198 -0300"
  docs/decisions/technical-decisions-next-frontend-foundation.md: "2026-12-14 14:26:11.825635192 -0300"
  docs/decisions/technical-decisions-nestjs-openapi-docs.md: "2026-12-09 11:31:46.384088731 -0300"
  docs/phases/phase-01-project-foundation/context.md: "2026-12-09 09:53:04.813355044 -0300"
  docs/phases/phase-02-auth-backend/context.md: "2026-12-09 09:53:35.441348414 -0300"
  .agents/skills/testing-guide-next-frontend/SKILL.md: "2026-12-09 13:35:58.194490511 -0300"
  docs/inventories/screen-inventory-phase-02-auth-frontend.md: "2026-12-14 19:37:14.987234211 -0300"
  docs/phases/phase-02-auth-backend/library-refs.md: "2026-12-09 09:53:35.453348411 -0300"
---

# phase-02-auth-frontend — Context

## Scope

**Phase name:** Cadastro, Login e Gerenciamento de Conta

**Capabilities** (literal bullets, verbatim from project-plan.md):

- Serviço de envio de e-mails transacionais
- Cadastro de usuário com e-mail e senha
- Criação automática do canal do usuário a partir do prefixo do e-mail
- Confirmação de conta via e-mail com link de ativação
- Login e controle de sessão do usuário
- Logout
- Recuperação de senha: solicitação via e-mail → link com token → redefinição
- Telas de cadastro, login, confirmação de conta e recuperação de senha

**Out of scope:** _Not specified._

**Deliverables:** fluxo completo de cadastro → confirmação → login → recuperação de senha funcionando. Canal criado automaticamente para cada usuário.

**Affected subprojects:**

- `nestjs-project` (backend: e-mails transacionais, cadastro, criação automática de canal, confirmação de conta, login/sessão, logout, recuperação de senha)
- `next-frontend` (frontend: telas de cadastro, login, confirmação de conta e recuperação de senha)

**Deferred subprojects:** _None._

**Sequencing notes:** > Depende de: Fase 01

**Neighbors (for boundary detection only):**

- **Phase 01:** Preparação de toda a fundação do projeto: repositório, ambiente de desenvolvimento, projetos Next.js e Nest.js, banco de dados PostgreSQL e serviços auxiliares.
- **Phase 03:** Upload de arquivos grandes sem travar o sistema, processamento automático do vídeo e geração de URL única.

## Decisions Index

| Ref                 | Source        | Scope    | Topic                                                      | Status  | Decision | Libraries                                  | Renders in       |
| ------------------- | ------------- | -------- | ---------------------------------------------------------- | ------- | -------- | ------------------------------------------ | ---------------- |
| auth-frontend/TD-01 | auth-frontend | Frontend | Ponte de cookies `httpOnly` (`Path=/auth`) no BFF e est…   | decided | B        | —                                          | frontend-runtime |
| auth-frontend/TD-02 | auth-frontend | Frontend | Fronteira de autenticação, proteção de rotas e hidratação… | decided | A        | —                                          | frontend-runtime |
| auth-frontend/TD-03 | auth-frontend | Frontend | Gerenciamento de estado de sessão no cliente               | decided | A        | —                                          | frontend-runtime |
| auth-frontend/TD-04 | auth-frontend | Frontend | Biblioteca de formulários e validação client-side          | decided | A        | react-hook-form, @hookform/resolvers, zod  | —                |
| auth-frontend/TD-05 | auth-frontend | Frontend | Fluxo de UX na confirmação de conta (`/confirm-account`)…  | decided | A        | —                                          | —                |
| auth-frontend/TD-06 | auth-frontend | Frontend | Estratégia de testes E2E (`Playwright`) para os fluxos de… | decided | A        | @playwright/test                           | —                |

_Source files:_

- auth-frontend — `docs/decisions/technical-decisions-auth-frontend.md` (scope_type: phase, related_phases: [2])

## Capability Coverage

| Capability (from project-plan.md)                                           | Covered by                                                                                                                   |
| --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Serviço de envio de e-mails transacionais                                   | — _(no TD yet — plan-validate will flag as MD)_                                                                              |
| Cadastro de usuário com e-mail e senha                                      | — _(no TD yet — plan-validate will flag as MD)_                                                                              |
| Criação automática do canal do usuário a partir do prefixo do e-mail        | — _(no TD yet — plan-validate will flag as MD)_                                                                              |
| Confirmação de conta via e-mail com link de ativação                        | — _(no TD yet — plan-validate will flag as MD)_                                                                              |
| Login e controle de sessão do usuário                                       | — _(no TD yet — plan-validate will flag as MD)_                                                                              |
| Logout                                                                      | — _(no TD yet — plan-validate will flag as MD)_                                                                              |
| Recuperação de senha: solicitação via e-mail → link com token → redefinição | — _(no TD yet — plan-validate will flag as MD)_                                                                              |
| Telas de cadastro, login, confirmação de conta e recuperação de senha       | auth-frontend/TD-01, auth-frontend/TD-02, auth-frontend/TD-03, auth-frontend/TD-04, auth-frontend/TD-05, auth-frontend/TD-06 |

## Decisions Detail

### auth-frontend/TD-01

**Recommendation:** reescrever `Path=/auth` → `Path=/api/auth` no BFF preserva a convenção `app/api/*` de `next-frontend/AGENTS.md`, enquanto o refresh single-flight em `bffFetch` evita corridas de rotação que disparariam `TOKEN_REUSE_DETECTED` (`auth-backend/TD-01`).
**Renders in:** frontend-runtime
**Libraries:** —

### auth-frontend/TD-02

**Recommendation:** segue a arquitetura oficial do Next.js 16 (`proxy.ts` otimista sem I/O + `cacheComponents: true` preservado), evita flash de UI e delega a validação real de sessão (e eventual refresh via `TD-01`) para `GET /api/auth/me`.
**Renders in:** frontend-runtime
**Libraries:** —

### auth-frontend/TD-03

**Recommendation:** um `AuthProvider` nativo com React Context atende toda a Fase 02 sem introduzir `@tanstack/react-query` antes de haver múltiplas queries de dados, mantendo uma API (`useAuth()`) que pode ser migrada internamente no futuro se necessário.
**Renders in:** frontend-runtime
**Libraries:** —

### auth-frontend/TD-04

**Recommendation:** `react-hook-form` + `@hookform/resolvers/zod` aproveita o `zod` v4 já instalado no projeto e padroniza validação, acessibilidade e mapeamento de `ApiErrorEnvelope` em todos os formulários da fase e das próximas fases.
**Libraries:** react-hook-form, @hookform/resolvers, zod

### auth-frontend/TD-05

**Recommendation:** entrega a UX de 1 clique esperada na confirmação de conta mantendo a segurança do `POST` (`auth-backend/TD-07`), com proteção via `useRef` no `useEffect` e fluxo integrado de reenvio no erro `400` e no `403 ACCOUNT_NOT_CONFIRMED` do login.
**Libraries:** —

### auth-frontend/TD-06

**Recommendation:** mantém a pirâmide de testes clara: Vitest + `openapi-msw` testa BFF e componentes de forma isolada e rápida, enquanto Playwright valida os fluxos reais da Fase 02 integrando `next-frontend`, `nestjs-api` e `mailpit`.
**Libraries:** @playwright/test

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

### nestjs-openapi-docs/TD-01

**Recommendation:** gerar `nestjs-project/openapi.json` via script e usar `openapi-typescript` no `next-frontend/` garante sincronização de schema e contrato OpenAPI sem exigir a API rodando em builds do frontend, mantendo o artefato gerado dentro do subprojeto produtor.
**Libraries:** @nestjs/swagger, openapi-typescript

**Revisions:**

- **2026-12-09:** Exigir decorators `@nestjs/swagger` (`@ApiOperation`, `@ApiResponse`, `@ApiProperty`, `@ApiCookieAuth`) nos controllers/DTOs para enriquecer `openapi.json`. _Rationale:_ o `openapi.json` gerado apenas pelo plugin CLI ficou genérico, sem detalhes de parâmetros de request, payloads de response, schemas de erro (`ApiErrorEnvelope`) nem status codes explícitos.

### nestjs-openapi-docs/TD-02

**Recommendation:** desabilitar `/docs` em produção por padrão (`NODE_ENV !== 'production'`) com opt-in via `SWAGGER_ENABLED` oferece segurança por padrão sem atrapalhar o fluxo local em desenvolvimento.
**Libraries:** @nestjs/swagger, zod

### nestjs-openapi-docs/TD-03

**Recommendation:** manter o Swagger UI padrão do `@nestjs/swagger` evita dependências adicionais e atende plenamente às necessidades atuais de documentação e teste local sem custo de manutenção extra.
**Libraries:** @nestjs/swagger

## Inherited Conventions

- Monorepo com subprojetos independentes (`nestjs-project/`, futuro `next-frontend/`) sem workspace manager na raiz _(from slice auth-backend)_
- `compose.yaml` e `.env*` centralizados em `nestjs-project/`, usando nomes de serviço Docker (`DB_HOST=db`) _(from slice auth-backend)_
- TypeORM com `SnakeNamingStrategy`, `synchronize: false`, `migrationsRun: true` e CLI `typeorm-ts-node-esm` _(from slice auth-backend)_
- Vitest 4 com `*.spec.ts`, `*.integration-spec.ts` e `*.e2e-spec.ts` sequenciais (`fileParallelism: false`) vs `streamtube_test` _(from slice auth-backend)_

## Inherited Deferred Capabilities

_No inherited deferred capabilities._

## UI Inventory

**Source:** `docs/inventories/screen-inventory-phase-02-auth-frontend.md`
**Screens in scope:** 3

### UI ↔ Capability Join

| Screen | Route | Verb | Capability | Covering Component |
| ------ | ----- | ---- | ---------- | ------------------ |
| Tela de cadastro | /signup | Cadastrar novo usuário com e-mail e senha | "Telas de cadastro, login, confirmação de conta e recuperação de senha" | SignupForm |
| Tela de login | /login | Autenticar usuário com e-mail e senha e iniciar sessão | "Telas de cadastro, login, confirmação de conta e recuperação de senha" | LoginForm |
| Tela de solicitação de recuperação de senha | /forgot-password | Solicitar envio de e-mail com link de redefinição de senha | "Telas de cadastro, login, confirmação de conta e recuperação de senha" | ForgotPasswordForm |

### Server-connected Components

- `SignupForm` (Tela de cadastro) — `Reuse?: new`
- `SubmitButton "Create account"` (Tela de cadastro) — `Reuse?: components/ui/button.tsx`
- `LoginForm` (Tela de login) — `Reuse?: new`
- `SubmitButton "Sign in"` (Tela de login) — `Reuse?: components/ui/button.tsx`
- `ForgotPasswordForm` (Tela de solicitação de recuperação de senha) — `Reuse?: new`
- `SubmitButton "Send reset link"` (Tela de solicitação de recuperação de senha) — `Reuse?: components/ui/button.tsx`

### Open Questions from Inventory

- Capability "Confirmação de conta via e-mail com link de ativação" não tem tela inventariada — de-scoped pelo usuário em 2026-05-14 ("o restante não iremos implementar agora"). O fluxo end-to-end de cadastro depende desta tela para fechar (após signup → e-mail com link → tela de confirmação); precisará ser retomada em uma fase posterior. TD-07 (Email-Link Landing Pattern) prevê RSC processando o token server-side; recomenda-se gerar o inventory da tela antes de implementar.
- Capability "Logout" não tem UI inventariada nesta fase. A "tela" de logout é, na prática, um botão dentro do chrome autenticado (avatar/menu); seu local depende de fases posteriores que introduzam o chrome (provavelmente Fase 04 — "Painel de gerenciamento" / chrome autenticado). Confirmar com `plan-validate` se logout fica fora desta fase intencionalmente.
- Tela de redefinição de senha (set new password — destino do link enviado por e-mail) NÃO existe no Figma atual. A capability "Recuperação de senha…" só está parcialmente coberta; a etapa de redefinição precisa ser desenhada (novo node Figma) e inventariada antes do implement do fluxo completo. Até lá, `/forgot-password` envia o e-mail mas o destino do link é uma rota inexistente.
- Tela de signup: links "Terms of Service" e "Privacy Policy" (node 143:2439) apontam para rotas (`/terms`, `/privacy`) fora do escopo da Fase 02. Decidir se: (a) renderizar como links inertes/placeholders até as rotas existirem; (b) abrir issue para criar páginas estáticas mínimas; (c) outra estratégia.
- Tela de signup + Tela de login: nenhuma surface de erro/feedback de form-level (alert pós-submit, loading state, inline field errors) está presente no Figma. TD-04 + envelope `{ statusCode, error, message }` (phase-02-auth/TD-07) implicam que estados precisam ser exibidos. Decidir se: (a) inferir o design no implement seguindo padrão shadcn `FormMessage` + `Alert`; (b) solicitar variants de erro/loading ao designer antes do implement.
- Tela de forgot-password: AuthFooter exibe link "Sign up" no Figma, mas a UX usual numa tela de recuperação seria "Sign in" (voltar ao login). Confirmar com o designer qual link/texto é correto; alternativa: implementar como "Sign in" baseado em UX comum.
- Tela de forgot-password: estado de sucesso inline (após submit) não foi extraído como variant separada do Figma. O design precisa de uma variant de success-state OU o implement infere o estilo (caixa de confirmação dentro do mesmo Card).
- Componentes planejados-mas-não-existentes detectados (`Reuse?` com sufixo `(new)`) e que servirão de gatilho para `phase-b.md` § B2.6 (bootstrap SI synthesis): `components/auth/signup-form.tsx`, `components/auth/login-form.tsx`, `components/auth/forgot-password-form.tsx`, `components/auth/back-link.tsx`, `components/auth/password-visibility-toggle.tsx`, `components/auth/password-strength-meter.tsx`, `components/auth/terms-checkbox.tsx`, `components/ui/checkbox.tsx`, `components/ui/icon-button.tsx`. Confirmar com `plan-build` que todos serão materializados nesta fase OU diferidos para fases posteriores conforme decisão.

## Non-UI / Deferred Capabilities

_None._

## Testing Requirements

### next-frontend

| Artifact created / modified                                          | Required tests                                                                            | Guide                                    |
| -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ---------------------------------------- |
| Client Component (`"use client"`)                                    | Integration: DOM interactions, state, error/loading states (Vitest + RTL)                 | `artifacts/client-components.md`         |
| Page / Layout (`app/**/page.tsx`, `layout.tsx`)                      | E2E: critical flow / smoke (Playwright); skip unit tests                                  | `artifacts/pages-and-layouts.md`         |
| UI Primitive (`components/ui/*.tsx`)                                 | Integration: custom branching props only (e.g., `loading`, `asChild`); skip thin wrappers | `artifacts/ui-primitives.md`             |
| Presentational / Icon (`components/*.tsx`, `components/icons/*.tsx`) | Skip unless branching/conditional props exist                                             | `artifacts/presentational-components.md` |
| Utility (`lib/*.ts`)                                                 | Unit: branching logic or configured lib contract (e.g., `cn`)                             | `artifacts/utilities.md`                 |
| BFF Route Handler (`app/api/**/route.ts`)                            | Integration: direct handler call + `msw/node`                                             | `artifacts/bff-route-handlers.md`        |
| Future types (hooks, actions, fetchers, middleware, boundaries)      | See type-specific rules                                                                   | `artifacts/future-types.md`              |
