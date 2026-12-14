---
kind: task
name: task-next-frontend-foundation
test_specs_aware: true
sources_mtime:
  docs/tasks/task-next-frontend-foundation/context.md: "2026-12-14T13:40:31-03:00"
  docs/tasks/task-next-frontend-foundation/library-refs.md: "2026-12-14T13:40:17-03:00"
  docs/decisions/technical-decisions-next-frontend-foundation.md: "2026-12-14T13:39:20-03:00"
  docs/decisions/technical-decisions-nestjs-openapi-docs.md: "2026-12-09T11:31:46-03:00"
  docs/decisions/technical-decisions-project-foundation.md: "2026-12-09T09:44:32-03:00"
  docs/phases/phase-02-auth-backend/context.md: "2026-12-09T09:53:35-03:00"
  .agents/skills/testing-guide-next-frontend/SKILL.md: "2026-12-09T13:35:58-03:00"
---

# Task — Next.js Frontend Foundation (Env, OpenAPI & MSW)

## Objective

Fundação técnica do next-frontend: organização e validação de variáveis de ambiente, integração tipada com OpenAPI (BFF ↔ NestJS e Componentes ↔ BFF) e arquitetura modular de MSW para testes.

---

## Step Implementations

### SI-1 — Infra: instalar dependências de env, OpenAPI, Vitest e MSW no `next-frontend/`

**Description:** Instalar as bibliotecas de validação de ambiente, cliente OpenAPI, mocking MSW e suíte Vitest no `next-frontend/` e registrar os scripts base no `package.json`.

**Technical actions:**

1. Executar `docker compose exec next-frontend npm install @t3-oss/env-nextjs zod openapi-fetch` no subprojeto `next-frontend/`.
2. Executar `docker compose exec next-frontend npm install -D openapi-typescript openapi-msw msw vitest @vitejs/plugin-react @testing-library/react @testing-library/jest-dom jsdom` no subprojeto `next-frontend/`.
3. Adicionar em `next-frontend/package.json` os scripts `"openapi:types": "openapi-typescript ../nestjs-project/openapi.json -o ./lib/api/schema.d.ts"`, `"test": "vitest run"` e `"test:watch": "vitest"`.

**Tests:** _(empty — Infra)_

**Dependencies:** none

**Acceptance criteria:**

- `next-frontend/package.json` e `next-frontend/package-lock.json` registram todas as dependências de runtime e dev necessárias.
- `docker compose exec next-frontend npx vitest --version` e `docker compose exec next-frontend npx openapi-typescript --version` executam com código de saída `0`.

---

### SI-2 — Configurar layout `.env` e validação de variáveis de ambiente (`lib/env.ts`)

**Description:** Criar o catálogo inicial `.env` / `.env.example` do `next-frontend/` e a validação fail-fast via `@t3-oss/env-nextjs` + `zod` separando variáveis `server` e `client`.

**Technical actions:**

1. Criar `next-frontend/.env.example` e `next-frontend/.env` com `API_BASE_URL=http://host.docker.internal:3000` e `NEXT_PUBLIC_APP_URL=http://localhost:3001` (per `next-frontend-foundation/TD-02`).
2. Criar `next-frontend/lib/env.ts` usando `createEnv` do `@t3-oss/env-nextjs` e `z.url()` do `zod` com `experimental__runtimeEnv` e `skipValidation: !!process.env.SKIP_ENV_VALIDATION` (per `next-frontend-foundation/TD-01` e `### Frontend Runtime`).
3. Criar `next-frontend/lib/__tests__/env.spec.ts` testando URLs válidas (`host.docker.internal`, `localhost`), falha em variáveis ausentes/inválidas e `SKIP_ENV_VALIDATION`.

**Tests:**

| Artifact     | Layer                                              | Test file                                 |
| ------------ | -------------------------------------------------- | ----------------------------------------- |
| `lib/env.ts` | Unit per testing-guide-next-frontend § "Utilities" | `next-frontend/lib/__tests__/env.spec.ts` |

**Dependencies:** SI-1

**Acceptance criteria:**

- Importar `env` com `API_BASE_URL` e `NEXT_PUBLIC_APP_URL` válidos retorna os valores tipados sem erro.
- Importar `env` com `API_BASE_URL` ausente ou malformado lança erro de validação no boot/teste.
- Definir `SKIP_ENV_VALIDATION=1` permite carregar o módulo em builds sem variáveis de runtime.

---

### SI-3 — Gerar tipos OpenAPI e criar cliente HTTP tipado BFF / Server → NestJS (`lib/api/`)

**Description:** Gerar `lib/api/schema.d.ts` a partir de `nestjs-project/openapi.json` e implementar o cliente HTTP tipado `createApiClient` com `openapi-fetch` para chamadas do BFF / Server ao NestJS.

**Technical actions:**

1. Executar `docker compose exec next-frontend npm run openapi:types` para gerar `next-frontend/lib/api/schema.d.ts` a partir de `nestjs-project/openapi.json` (per `nestjs-openapi-docs/TD-01`).
2. Criar `next-frontend/lib/api/client.ts` exportando `createApiClient(options?: { headers?: HeadersInit })` com `createClient<paths>({ baseUrl: env.API_BASE_URL, headers: options?.headers })` via `openapi-fetch` (per `next-frontend-foundation/TD-03` e `### Frontend Runtime`).
3. Criar `next-frontend/lib/api/__tests__/client.spec.ts` validando configuração de `baseUrl`, repasse de `headers` (ex.: `cookie`) e retorno `{ data, error, response }`.

**Tests:**

| Artifact            | Layer                                              | Test file                                        |
| ------------------- | -------------------------------------------------- | ------------------------------------------------ |
| `lib/api/client.ts` | Unit per testing-guide-next-frontend § "Utilities" | `next-frontend/lib/api/__tests__/client.spec.ts` |

**Dependencies:** SI-1, SI-2

**Acceptance criteria:**

- `next-frontend/lib/api/schema.d.ts` existe e compila sem erros sob `npx tsc --noEmit`.
- `createApiClient({ headers: { cookie: "access_token=..." } })` envia requisições para `env.API_BASE_URL` preservando o header `cookie`.
- Chamadas em paths definidos no OpenAPI retornam `{ data, error, response }` tipados conforme o status HTTP (`2xx` vs `4xx`/`5xx`).

---

### SI-4 — Criar base do cliente HTTP tipado Componentes → BFF (`lib/bff/client.ts`)

**Description:** Implementar o helper `bffFetch` e a re-exportação de `ApiErrorEnvelope` derivados dos tipos do `openapi-typescript` para padronizar chamadas tipadas dos componentes aos Route Handlers `/api/*`.

**Technical actions:**

1. Criar `next-frontend/lib/bff/client.ts` exportando `ApiErrorEnvelope` (`components["schemas"]["ApiErrorEnvelope"]`) e `bffFetch<TRes>(input, init)` tratando `200`/`201`, `204` sem body e erros `4xx`/`5xx` (per `next-frontend-foundation/TD-04`, `auth-backend/TD-13` e `### Frontend Runtime`).
2. Criar `next-frontend/lib/bff/index.ts` re-exportando `bffFetch` e `ApiErrorEnvelope` como ponto de entrada para os módulos de domínio (`lib/bff/<domínio>.ts`).
3. Criar `next-frontend/lib/bff/__tests__/client.spec.ts` cobrindo respostas `200` JSON, `204` vazio e `4xx`/`5xx` retornando `{ error: ApiErrorEnvelope, response }`.

**Tests:**

| Artifact            | Layer                                              | Test file                                        |
| ------------------- | -------------------------------------------------- | ------------------------------------------------ |
| `lib/bff/client.ts` | Unit per testing-guide-next-frontend § "Utilities" | `next-frontend/lib/bff/__tests__/client.spec.ts` |

**Dependencies:** SI-3

**Acceptance criteria:**

- `bffFetch` em resposta `200`/`201` retorna `{ data, response }` com `error` indefinido.
- `bffFetch` em resposta `204` retorna `{ data: undefined, response }` sem falhar no parsing de JSON.
- `bffFetch` em resposta `4xx`/`5xx` retorna `{ error, response }` tipado como `ApiErrorEnvelope` (`{ statusCode, error, message }`).

---

### SI-5 — Configurar Vitest e pilares modulares do MSW (`mocks/`)

**Description:** Configurar `vitest.config.ts`, `vitest.setup.ts` e a base modular `mocks/` (`http.ts`, `handlers.ts`, `server.ts`) com `openapi-msw` para que cada fase registre seus handlers fake com paridade OpenAPI.

**Technical actions:**

1. Criar `next-frontend/mocks/http.ts` exportando `http = createOpenApiHttp<paths>({ baseUrl: env.API_BASE_URL })` via `openapi-msw` (per `next-frontend-foundation/TD-05` e `### Frontend Runtime`).
2. Criar `next-frontend/mocks/handlers/index.ts` e `next-frontend/mocks/handlers.ts` exportando `handlers: RequestHandler[]` modular para registro incremental por domínio a cada fase.
3. Criar `next-frontend/mocks/server.ts` exportando `server = setupServer(...handlers)` de `msw/node`.
4. Criar `next-frontend/vitest.setup.ts` registrando `beforeAll(() => server.listen({ onUnhandledRequest: "error" }))`, `afterEach(() => server.resetHandlers())`, `afterAll(() => server.close())` e `@testing-library/jest-dom/vitest`.
5. Criar `next-frontend/vitest.config.ts` com alias `@/*` e `test.projects` (`node` para `app/api/**` e `lib/**`; `jsdom` para `components/**`) + `next-frontend/mocks/__tests__/server.integration.spec.ts` validando override de handler com `server.use(...)` e rejeição de request não tratado.

**Tests:**

| Artifact                              | Layer                                                                  | Test file                                                  |
| ------------------------------------- | ---------------------------------------------------------------------- | ---------------------------------------------------------- |
| `mocks/server.ts` + `vitest.setup.ts` | Integration: MSW `onUnhandledRequest: 'error'` & `server.use` override | `next-frontend/mocks/__tests__/server.integration.spec.ts` |

**Dependencies:** SI-3, SI-4

**Acceptance criteria:**

- `docker compose exec next-frontend npm test` executa todos os testes unitários e de integração (`node` e `jsdom`) com código de saída `0`.
- Requisições feitas via `createApiClient()` para `env.API_BASE_URL` são interceptadas pelo `server` MSW usando handlers tipados com `http` (`createOpenApiHttp<paths>`).
- Qualquer requisição sem handler correspondente falha imediatamente devido a `onUnhandledRequest: "error"`.

---

## Technical Specifications

### Frontend Runtime

#### next-frontend-foundation/TD-01 — Validação e organização de variáveis de ambiente no `next-frontend/`

**Pattern:** `@t3-oss/env-nextjs` + `zod` mantém a consistência com o `zod` já usado no `nestjs-project/` e adiciona proteção nativa contra vazamento de variáveis `server` para o bundle client do Next.js 16.

**Setup:**

```ts
// next-frontend/lib/env.ts
export const env = createEnv({
  server: { API_BASE_URL: z.url() },
  client: { NEXT_PUBLIC_APP_URL: z.url() },
  experimental__runtimeEnv: {
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
  },
  skipValidation: !!process.env.SKIP_ENV_VALIDATION,
});
```

**Aplicação:** aplica-se a todos os BFF Route Handlers (`next-frontend/app/api/**/route.ts`), Server Components (`next-frontend/app/**`), helpers de cliente HTTP (`next-frontend/lib/api/**`) e Client Components (`next-frontend/components/**`) que consumam variáveis de ambiente.

**Migração:** _No existing files require refactor — Setup SI is the only application of this pattern in the current phase._

**Verificação:**

- **Unit:** validar que `lib/env.ts` aceita URLs válidas (`http://host.docker.internal:3000`, `http://localhost:3001`), falha quando chaves obrigatórias faltam/são inválidas e respeita `SKIP_ENV_VALIDATION`.
- **Integration:** BFF Route Handlers importam `env.API_BASE_URL` sem erros em ambiente Node do Vitest.

#### next-frontend-foundation/TD-03 — Cliente HTTP tipado para chamadas BFF / Server → NestJS API (`openapi-typescript`)

**Pattern:** `openapi-fetch` é o par oficial do `openapi-typescript` (`nestjs-openapi-docs/TD-01`), preserva o `fetch` nativo para Next.js 16 e MSW e entrega tipagem ponta-a-ponta com mínimo boilerplate.

**Setup:**

```ts
// next-frontend/lib/api/client.ts
export function createApiClient(options?: { headers?: HeadersInit }) {
  return createClient<paths>({
    baseUrl: env.API_BASE_URL,
    headers: options?.headers,
  });
}
```

**Aplicação:** aplica-se a todas as chamadas server-side (BFF Route Handlers em `next-frontend/app/api/**/route.ts` e Server Components) destinadas à API `nestjs-api`, consumindo `next-frontend/lib/api/schema.d.ts` gerado de `nestjs-project/openapi.json`.

**Migração:** _No existing files require refactor — Setup SI is the only application of this pattern in the current phase._

**Verificação:**

- **Unit:** `createApiClient()` constrói cliente com `baseUrl` de `env.API_BASE_URL` e repassa `headers` customizados (ex.: `cookie` do request original).
- **Integration:** chamadas tipadas via `createApiClient().GET(...)` / `.POST(...)` são interceptadas pelo `msw/node` no Vitest e retornam `{ data, error, response }` tipados.

#### next-frontend-foundation/TD-04 — Tipagem do contrato e chamadas HTTP Componentes (Client) → BFF (Route Handlers)

**Pattern:** deriva os tipos do BFF diretamente dos schemas gerados pelo `openapi-typescript`, evitando duplicação de DTOs e padronizando o consumo de `/api/*` e `ApiErrorEnvelope` nos componentes.

**Setup:**

```ts
// next-frontend/lib/bff/client.ts
export type ApiErrorEnvelope = components["schemas"]["ApiErrorEnvelope"];
export async function bffFetch<TRes>(
  input: string,
  init?: RequestInit,
): Promise<{ data?: TRes; error?: ApiErrorEnvelope; response: Response }> {
  const response = await fetch(input, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  const body =
    response.status === 204
      ? undefined
      : await response.json().catch(() => undefined);
  return response.ok
    ? { data: body as TRes, response }
    : { error: body as ApiErrorEnvelope, response };
}
```

**Aplicação:** aplica-se a todos os futuros módulos de domínio em `next-frontend/lib/bff/*.ts` e Client Components em `next-frontend/components/**/*.tsx` que consumam Route Handlers `next-frontend/app/api/**/route.ts`.

**Migração:** _No existing files require refactor — Setup SI is the only application of this pattern in the current phase._

**Verificação:**

- **Unit:** `bffFetch` trata `200`/`201`, `204` (sem body JSON) e respostas `4xx`/`5xx` retornando `{ error: ApiErrorEnvelope, response }` de forma determinística.
- **Integration:** testes de componentes futuros usam os módulos `lib/bff/*.ts` com tipagem forte de request/response.

#### next-frontend-foundation/TD-05 — Arquitetura da base MSW (`mocks/`) e tipagem de handlers OpenAPI nos testes

**Pattern:** `openapi-msw` + handlers modulares por domínio + `msw/node` no `vitest.setup.ts` garante que a API fake tenha exatamente o mesmo contrato tipado do `nestjs-project/openapi.json` e cresça de forma incremental a cada fase.

**Setup:**

```ts
// next-frontend/mocks/http.ts & next-frontend/mocks/server.ts
export const http = createOpenApiHttp<paths>({ baseUrl: env.API_BASE_URL });
export const server = setupServer(...handlers);

// next-frontend/vitest.setup.ts
beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());
```

**Aplicação:** aplica-se a todos os testes Vitest em `next-frontend/` (`**/__tests__/*.spec.ts(x)` e `**/__tests__/*.integration.spec.ts(x)`). Cada nova fase adiciona seu módulo em `next-frontend/mocks/handlers/<domínio>.ts` e o registra em `next-frontend/mocks/handlers.ts`.

**Migração:** _No existing files require refactor — Setup SI is the only application of this pattern in the current phase._

**Verificação:**

- **Unit:** `vitest` executa com `vitest.setup.ts` ativo, interceptando chamadas para `env.API_BASE_URL` via `server` e falhando em requests não tratados (`onUnhandledRequest: "error"`).
- **Integration:** handlers em `mocks/handlers/*.ts` compilam sob `tsc --noEmit` contra `paths` de `lib/api/schema.d.ts`.

---

<!-- phase-a-complete -->

## Dependency Map

SI-1 (root: install dependencies & npm scripts)
└── SI-2 — depends on SI-1 (.env layout & lib/env.ts validation)
└── SI-3 — depends on SI-1, SI-2 (openapi-typescript codegen & createApiClient)
├── SI-4 — depends on SI-3 (lib/bff/client.ts & ApiErrorEnvelope)
└── SI-5 — depends on SI-3, SI-4 (Vitest config + MSW modular pillars)

---

## Deliverables

- [ ] SI-1 — Infra: instalar dependências de env, OpenAPI, Vitest e MSW no `next-frontend/`
- [ ] SI-2 — Configurar layout `.env` e validação de variáveis de ambiente (`lib/env.ts`)
- [ ] SI-3 — Gerar tipos OpenAPI e criar cliente HTTP tipado BFF / Server → NestJS (`lib/api/`)
- [ ] SI-4 — Criar base do cliente HTTP tipado Componentes → BFF (`lib/bff/client.ts`)
- [ ] SI-5 — Configurar Vitest e pilares modulares do MSW (`mocks/`)

**Full test suites:**

- [ ] Frontend tests pass (`docker compose exec next-frontend npm test`)
- [ ] Type/compilation checks pass (`docker compose exec next-frontend npx tsc --noEmit`)
- [ ] Lint passes (`docker compose exec next-frontend npm run lint`)
- [ ] Production build passes (`docker compose exec next-frontend npm run build`)
