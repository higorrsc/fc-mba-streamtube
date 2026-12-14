---
scope_type: ad-hoc
related_phases: []
status: decided
date: 2026-12-14
scope_description: "Fundação técnica do next-frontend: organização e validação de variáveis de ambiente, integração tipada com OpenAPI (BFF ↔ NestJS e Componentes ↔ BFF) e arquitetura modular de MSW para testes."
---

# Technical Decisions — Next.js Frontend Foundation (Env, OpenAPI & MSW)

_Subprojects in scope:_

- `next-frontend/` — recebe a configuração base de variáveis de ambiente, cliente HTTP tipado via OpenAPI (BFF → NestJS e Componentes → BFF) e arquitetura modular de mocks com MSW.
- `nestjs-project/` — já inicializado e com exportação de `openapi.json` e validação de env (`zod`) decididas (`project-foundation/TD-04`, `nestjs-openapi-docs/TD-01`); nenhuma decisão em aberto neste documento (apenas fornece `nestjs-project/openapi.json` como contrato de entrada).

---

## TD-01: Validação e organização de variáveis de ambiente no `next-frontend/`

**Scope:** Frontend

**Trigger:** Organizar e validar as variáveis de ambiente do `next-frontend/` com fail-fast e segurança de tipos, espelhando a prática adotada no `nestjs-project/` (`zod`).

**Context:** O `nestjs-project/` utiliza `zod` em `src/config/env.validation.ts` (`project-foundation/TD-04`) para validar o ambiente no boot. No Next.js `16.5.1` (App Router + Turbopack), variáveis sem prefixo `NEXT_PUBLIC_` são restritas ao servidor, enquanto variáveis públicas sofrem inlining estático no bundle client — exigindo separação explícita para evitar vazamento de segredos ou falhas silenciosas em runtime.

**Options:**

### Option A: `@t3-oss/env-nextjs` + `zod` (`lib/env.ts`) com separação `server` / `client`

- Utiliza `createEnv` do `@t3-oss/env-nextjs` com schemas `zod` separados para `server` e `client` (`NEXT_PUBLIC_*`) e `experimental__runtimeEnv` (padrão para Next.js >= 13.4.4). O pacote bloqueia em runtime o acesso a variáveis `server` dentro de Client Components e força o mapeamento completo das chaves `client`.
- **Pros:** Reaproveita `zod` (mesma biblioteca do `nestjs-project/`); garante fronteira server/client em tempo de compilação e execução; fail-fast no boot/build.
- **Cons:** Adiciona a dependência `@t3-oss/env-nextjs`; builds Docker/CI sem variáveis de runtime exigem `SKIP_ENV_VALIDATION=1` quando aplicável.

### Option B: Schema `zod` manual (`lib/env.ts`) sem `@t3-oss/env-nextjs`

- Define objetos `z.object(...)` diretamente em `lib/env.ts` (um para server, um para client) fazendo `parse(process.env)` de forma explícita, seguindo o mesmo estilo direto de `nestjs-project/src/config/env.validation.ts`.
- **Pros:** Zero dependência extra além de `zod`; código curto e idêntico ao padrão do backend.
- **Cons:** Não impede em runtime que um Client Component importe o módulo de servidor acidentalmente; exige disciplina manual no mapeamento de `process.env.NEXT_PUBLIC_*` para o bundler do Next.js.

### Option C: Leitura direta de `process.env` sem validação centralizada

- Mantém o carregamento nativo de `.env*` do Next.js e lê `process.env.*` diretamente nos pontos de uso com fallbacks inline.
- **Pros:** Nenhuma dependência ou arquivo de configuração adicional.
- **Cons:** Variáveis ausentes ou malformadas só falham no meio de uma requisição; sem inferência de tipos centralizada nem paridade com o `nestjs-project/`.

**Recommendation:** Option A — `@t3-oss/env-nextjs` + `zod` mantém a consistência com o `zod` já usado no `nestjs-project/` e adiciona proteção nativa contra vazamento de variáveis `server` para o bundle client do Next.js 16.

**Decision:** Option A

**Renders in:** frontend-runtime

**Libraries:** @t3-oss/env-nextjs, zod

---

## TD-02: Catálogo inicial de variáveis de ambiente e layout `.env` do `next-frontend/`

**Scope:** Repo-wide

**Trigger:** Definir o layout de `.env` do `next-frontend/` e o catálogo inicial de chaves para comunicação com o `nestjs-api` em ambiente Dockerizado e local.

**Context:** A decisão `project-foundation/TD-03` (Option B) estabeleceu `.env` por subprojeto (`nestjs-project/.env`), e `next-frontend/compose.yaml` já configura `extra_hosts: ["host.docker.internal:host-gateway"]` para alcançar serviços expostos no host (porta `3000` do `nestjs-api`). Pela regra de rede Docker do `AGENTS.md`, código rodando dentro do container `next-frontend` não pode usar `localhost` para chamar o backend.

**Options:**

### Option A: `next-frontend/.env` + `.env.example` com `API_BASE_URL` server-only e `NEXT_PUBLIC_APP_URL`

- Segue o layout por subprojeto (`next-frontend/.env` ignorado no Git e `next-frontend/.env.example` versionado). Define `API_BASE_URL=http://host.docker.internal:3000` apenas no escopo `server` (consumido pelos BFF Route Handlers e RSC) e `NEXT_PUBLIC_APP_URL=http://localhost:3001` no escopo `client`.
- **Pros:** Alinhado à arquitetura BFF (`next-frontend/AGENTS.md`) e aos cookies `httpOnly` (`auth-backend/TD-02`); evita expor a URL interna do NestJS ao navegador e funciona dentro do container Docker.
- **Cons:** Caso alguma fase futura precise de chamada direta do browser ao backend (ex.: upload presigned ou streaming direto), exigirá introduzir uma chave `NEXT_PUBLIC_*` específica naquela fase.

### Option B: Expor `NEXT_PUBLIC_API_URL` (`http://localhost:3000`) para browser e servidor

- Define uma única variável pública `NEXT_PUBLIC_API_URL` usada tanto em Client Components quanto no servidor.
- **Pros:** Apenas uma variável de URL da API para gerenciar.
- **Cons:** Quebra dentro do container `next-frontend` (`localhost:3000` aponta para o próprio container Next.js, violando a regra de Docker Networking do `AGENTS.md`) e incentiva chamadas diretas do browser contornando o BFF.

**Recommendation:** Option A — mantém a URL do `nestjs-api` restrita ao servidor (`API_BASE_URL=http://host.docker.internal:3000`) respeitando a rede Docker e reforçando o isolamento via BFF.

**Decision:** Option A

---

## TD-03: Cliente HTTP tipado para chamadas BFF / Server → NestJS API (`openapi-typescript`)

**Scope:** Frontend

**Trigger:** Integrar o `openapi.json` do `nestjs-project/` ao `next-frontend/` para realizar chamadas HTTP fortemente tipadas do BFF (Route Handlers) para o NestJS.

**Context:** A decisão `nestjs-openapi-docs/TD-01` (Option A) já definiu que o backend gera `nestjs-project/openapi.json` estaticamente e o `next-frontend/` consome esse artefato via `openapi-typescript` (gerando tipos `paths` e `components`). Resta decidir qual cliente HTTP no `next-frontend/` consumirá esses tipos nas chamadas server-side / BFF para a API NestJS.

**Options:**

### Option A: `openapi-fetch` (`createClient<paths>`) sobre os tipos gerados pelo `openapi-typescript`

- Utiliza `openapi-fetch` (cliente oficial do ecossistema `openapi-typescript`) configurado com `baseUrl: env.API_BASE_URL`. As chamadas `client.GET(...)`, `client.POST(...)`, etc. inferem automaticamente parâmetros (`path`, `query`), `body`, resposta `2xx` (`data`) e resposta de erro `4xx/5xx` (`error`, incluindo `ApiErrorEnvelope`), suportando middlewares para repasse de cookies/headers no BFF.
- **Pros:** Zero codegen adicional além do `schema.d.ts` do `openapi-typescript`; wrapper mínimo sobre `fetch` nativo (compatível com cache do Next.js 16 e interceptação do MSW); retorno discriminado `{ data, error, response }`.
- **Cons:** Adiciona a dependência de runtime `openapi-fetch`; exige uso literal dos path templates OpenAPI (ex.: `"/auth/login"`).

### Option B: Wrapper `fetch` customizado tipado manualmente sobre `paths` do `openapi-typescript`

- Implementa um helper próprio (ex.: `lib/api/client.ts`) usando `fetch` nativo e utilitários TypeScript indexando `paths[Path][Method]`.
- **Pros:** Zero dependência de runtime além do `fetch` nativo.
- **Cons:** Obriga a reimplementar e manter interpolação de path params, serialização de query string e tipagem discriminada de respostas/erros que o `openapi-fetch` já resolve.

### Option C: Gerador completo de client (`orval` ou `openapi-zod-client`)

- Substitui o consumo direto de `openapi-typescript` por um gerador que emite funções por endpoint e/ou schemas Zod a partir de `nestjs-project/openapi.json`.
- **Pros:** Gera funções nomeadas por operação automaticamente.
- **Cons:** Sobrepõe/contradiz `nestjs-openapi-docs/TD-01` (que já escolheu `openapi-typescript`) e gera grande volume de código derivado a cada atualização do spec.

**Recommendation:** Option A — `openapi-fetch` é o par oficial do `openapi-typescript` (`nestjs-openapi-docs/TD-01`), preserva o `fetch` nativo para Next.js 16 e MSW e entrega tipagem ponta-a-ponta com mínimo boilerplate.

**Decision:** Option A

**Renders in:** frontend-runtime

**Libraries:** openapi-fetch, openapi-typescript

---

## TD-04: Tipagem do contrato e chamadas HTTP Componentes (Client) → BFF (Route Handlers)

**Scope:** Frontend

**Trigger:** Garantir tipagem forte também nas chamadas dos componentes/hooks do frontend para os Route Handlers do BFF (`app/api/*`), além das chamadas do BFF para o NestJS.

**Context:** O `nestjs-project/openapi.json` descreve apenas os endpoints da API NestJS, enquanto os Client Components chamam os Route Handlers do BFF (`app/api/*` no `next-frontend/`), responsáveis por gerenciar cookies `httpOnly` (`auth-backend/TD-02`) e adaptar/encapsular respostas. É necessário definir como os tipos de request, response e erro entre Componentes e BFF permanecem sincronizados com o contrato OpenAPI sem duplicação manual.

**Options:**

### Option A: Módulos de contrato/client BFF por domínio (`lib/bff/*.ts`) derivando tipos de `openapi-typescript` + helper `bffFetch`

- Cada domínio expõe funções tipadas de chamada ao BFF (ex.: `lib/bff/auth.ts`) usando um wrapper compartilhado `bffFetch<TRes, TErr>` sobre `fetch` para `/api/*`, com tipos de payload, resposta e erro (`ApiErrorEnvelope`) derivados diretamente de `components['schemas']` / `paths` do `openapi-typescript` (aplicando `Pick`/`Omit` ou extensões apenas onde o BFF adapta o payload). Os mesmos tipos são importados pelos `route.ts` do BFF e pelos Client Components.
- **Pros:** Fonte única de verdade derivada de `openapi.json` (zero duplicação manual de DTOs); sem build/spec OpenAPI extra para o BFF; tratamento uniforme de `ApiErrorEnvelope` nos componentes.
- **Cons:** Os caminhos `/api/*` do BFF são encapsulados por função exportada em `lib/bff/`, não por um mapa único de paths OpenAPI.

### Option B: Schemas `zod` dedicados por rota BFF (`lib/bff/*.schema.ts`) como fonte de verdade independente

- Define schemas Zod próprios para cada Route Handler do BFF, inferindo tipos via `z.infer` para os componentes e validando payloads na entrada do BFF.
- **Pros:** Validação em runtime na fronteira do BFF além da tipagem estática.
- **Cons:** Duplica os schemas já definidos nos DTOs do NestJS e exportados no `openapi.json`, criando risco de divergência silenciosa entre backend e frontend.

### Option C: Spec OpenAPI separado para o BFF ou troca de Route Handlers por Server Actions

- Gera um segundo documento OpenAPI apenas para `app/api/*` ou substitui Route Handlers por Server Actions para obter tipagem RPC automática.
- **Pros:** Tipagem automática de chamadas sem wrappers manuais no caso de Server Actions.
- **Cons:** Contraria `next-frontend/AGENTS.md` (que padroniza BFF em `app/api/` Route Handlers); manter dois specs OpenAPI (NestJS + Next.js) adiciona atrito desproporcional ao projeto.

**Recommendation:** Option A — deriva os tipos do BFF diretamente dos schemas gerados pelo `openapi-typescript`, evitando duplicação de DTOs e padronizando o consumo de `/api/*` e `ApiErrorEnvelope` nos componentes.

**Decision:** Option A

**Renders in:** frontend-runtime

**Libraries:** openapi-typescript

---

## TD-05: Arquitetura da base MSW (`mocks/`) e tipagem de handlers OpenAPI nos testes

**Scope:** Frontend

**Trigger:** Criar a fundação do MSW (pilares, servidor e organização de handlers) para que cada fase adicione sua fatia da API fake e os testes do frontend exercitem o mesmo contrato da API NestJS.

**Context:** O `next-frontend/AGENTS.md` define Vitest + React Testing Library + MSW (`msw/node` em `mocks/`) para testes de integração de BFF Route Handlers e componentes, mas `vitest`, `msw` e os arquivos de `mocks/` ainda não foram instalados/criados no `next-frontend/`. É preciso definir a arquitetura dos handlers e o nível de acoplamento tipado ao contrato OpenAPI.

**Options:**

### Option A: `openapi-msw` (`createOpenApiHttp<paths>`) + handlers modulares por domínio (`mocks/handlers/*.ts`) + `msw/node` global no Vitest

- Usa `createOpenApiHttp<paths>({ baseUrl: env.API_BASE_URL })` do `openapi-msw` para que todo handler fake seja validado em tempo de compilação contra `paths` do `openapi-typescript` (URL, params, body, status code e payload JSON). Os handlers ficam organizados por domínio em `mocks/handlers/<domain>.ts`, agregados em `mocks/handlers.ts`, carregados por `setupServer(...handlers)` em `mocks/server.ts` e ativados globalmente no `vitest.setup.ts` (`beforeAll` com `onUnhandledRequest: 'error'`, `afterEach(() => server.resetHandlers())`, `afterAll(() => server.close())`).
- **Pros:** Impede drift silencioso entre mocks e `openapi.json` (erro de `tsc` se o contrato NestJS mudar); cada fase adiciona apenas `mocks/handlers/<fase>.ts` e registra em `mocks/handlers.ts`; `onUnhandledRequest: 'error'` garante isolamento total da API real.
- **Cons:** Adiciona `openapi-msw` além de `msw`; rotas exclusivas do BFF (quando mockadas em testes de componentes isolados) usam `http.untyped` ou mock do módulo `lib/bff/`.

### Option B: MSW puro (`http.get`, `http.post` de `msw`) com tipagem manual + `msw/node` global

- Usa apenas `msw` (`http` + `HttpResponse`) com anotações manuais importando `components['schemas']` de `openapi-typescript`, mantendo a mesma estrutura modular `mocks/handlers/*.ts` e `mocks/server.ts`.
- **Pros:** Uma dependência a menos (`openapi-msw`).
- **Cons:** Não valida template de rota, query params nem mapeamento de status code contra `paths` em compile-time, permitindo que handlers fiquem defasados em relação ao `openapi.json`.

### Option C: MSW híbrido (`msw/node` para Vitest + `msw/browser` Worker para dev/Playwright)

- Configura tanto `mocks/server.ts` (`msw/node`) quanto `mocks/browser.ts` (`msw/browser` + `public/mockServiceWorker.js`) para interceptar chamadas também no navegador durante `next dev` e testes E2E do Playwright.
- **Pros:** Permite rodar a UI inteira no navegador sem o `nestjs-api` em execução.
- **Cons:** Exige manter `public/mockServiceWorker.js` e inicialização condicional no cliente; `next-frontend/AGENTS.md` restringe explicitamente MSW a `msw/node` para testes no Vitest, enquanto E2E no Playwright testa fluxos reais da aplicação.

**Recommendation:** Option A — `openapi-msw` + handlers modulares por domínio + `msw/node` no `vitest.setup.ts` garante que a API fake tenha exatamente o mesmo contrato tipado do `nestjs-project/openapi.json` e cresça de forma incremental a cada fase.

**Decision:** Option A

**Renders in:** frontend-runtime

**Libraries:** openapi-msw, msw, vitest, openapi-typescript

---

## Decisions Summary

| ID    | Scope     | Decision                                              | Recommendation                                                                  | Choice      |
| ----- | --------- | ----------------------------------------------------- | ------------------------------------------------------------------------------- | ----------- |
| TD-01 | Frontend  | Validação e organização de variáveis de ambiente      | Option A: `@t3-oss/env-nextjs` + `zod` (`lib/env.ts`)                           | Option A    |
| TD-02 | Repo-wide | Catálogo inicial e layout `.env` do `next-frontend/`  | Option A: `next-frontend/.env` + `API_BASE_URL` server-only                     | Option A    |
| TD-03 | Frontend  | Cliente HTTP tipado BFF / Server → NestJS API         | Option A: `openapi-fetch` (`createClient<paths>`)                               | Option A    |
| TD-04 | Frontend  | Tipagem de chamadas Componentes → BFF                 | Option A: Módulos `lib/bff/*.ts` derivados de `openapi-typescript` + `bffFetch` | Option A    |
| TD-05 | Frontend  | Arquitetura da base MSW (`mocks/`) e handlers tipados | Option A: `openapi-msw` + handlers modulares + `msw/node` no Vitest             | Option A    |
