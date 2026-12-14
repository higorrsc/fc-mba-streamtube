---
scope_type: phase
related_phases: [2]
status: decided
date: 2026-12-14
scope_description: "Frontend da Fase 02 — telas de cadastro, login, confirmação de conta, recuperação de senha, BFF auth, sessão e E2E"
covers_capabilities:
  - "Telas de cadastro, login, confirmação de conta e recuperação de senha"
depends_on_slices: [auth-backend]
---

# Technical Decisions — Autenticação e Conta (Frontend)

_Subprojects in scope:_

- `next-frontend/` — recebe as rotas de autenticação (`/login`, `/signup`, `/confirm-account`, `/forgot-password`, `/reset-password`), os Route Handlers BFF em `app/api/auth/*`, o `AuthProvider`, a guarda otimista em `proxy.ts`, os handlers tipados em `mocks/handlers/auth.ts` e os testes Vitest/Playwright.
- `nestjs-project/` — nenhuma decisão em aberto neste documento; os endpoints, cookies `httpOnly`, política de enumeração, política de senha e `ApiErrorEnvelope` já foram decididos no slice `auth-backend` (`docs/decisions/technical-decisions-auth-backend.md`).

> [!NOTE]
> **Decisões herdadas (não reabertas aqui):**
>
> - **Backend (`auth-backend`):** `TD-01` (Access JWT `15m` + refresh opaco `7d` com rotação e detecção de reuso `TOKEN_REUSE_DETECTED`), `TD-02` (cookies `httpOnly` `access_token` com `Path=/` e `refresh_token` com `Path=/auth`, `SameSite=Lax`, `Content-Type: application/json` obrigatório em mutações `/auth/*`), `TD-07` (links de e-mail para `/confirm-account?token=…` e `/reset-password?token=…`), `TD-10` (política de enumeração: `409 EMAIL_ALREADY_EXISTS`, `401 INVALID_CREDENTIALS`, `403 ACCOUNT_NOT_CONFIRMED`, `204` em reset/reenvio), `TD-12` (catálogo de endpoints `/auth/*` e `GET /auth/me` retornando `{ id, email, channel }`), `TD-13` (`ApiErrorEnvelope`: `{ statusCode, error, message }`) e `TD-14` (senha de 8 a 128 chars sem trim).
> - **Fundação Frontend (`next-frontend-foundation`):** `TD-01`/`TD-02` (`@t3-oss/env-nextjs` + `zod`, `API_BASE_URL` server-only), `TD-03` (`openapi-fetch` + `openapi-typescript`), `TD-04` (`lib/bff/*.ts` + `bffFetch`) e `TD-05` (`openapi-msw` + `msw/node` no Vitest).

---

## TD-01: Ponte de cookies `httpOnly` (`Path=/auth`) no BFF e estratégia de refresh transparente

**Scope:** Frontend

**Capability:** Telas de cadastro, login, confirmação de conta e recuperação de senha

**Context:** Pelo contrato `auth-backend/TD-02`, o NestJS emite `access_token` (`Path=/`) e `refresh_token` (`Path=/auth`). No `next-frontend/`, os Route Handlers do BFF vivem em `app/api/auth/*` (`next-frontend/AGENTS.md`). Se o BFF repassar o header `Set-Cookie` do NestJS literalmente ao navegador, o cookie `refresh_token` ficará restrito a `/auth` e **não será enviado** pelo navegador para `/api/auth/refresh` nem `/api/auth/logout`. Além disso, pelo `auth-backend/TD-01`, duas chamadas simultâneas de `POST /auth/refresh` com o mesmo `refresh_token` disparam `TOKEN_REUSE_DETECTED` e revogam toda a família de tokens.

**Options:**

### Option A: Reescrita de `Set-Cookie` `Path` no BFF + refresh transparente dentro dos Route Handlers BFF

- Os Route Handlers `/api/auth/*` reescrevem `Path=/auth` para `Path=/api/auth` nos headers `Set-Cookie` recebidos do NestJS e repassam o header `Cookie` da `NextRequest` para o `nestjs-api`. Quando uma chamada autenticada no BFF recebe `401`, o próprio handler BFF chama `POST /auth/refresh`, repete a chamada e anexa os novos `Set-Cookie` na resposta.
- **Pros:** O cliente nunca precisa lidar com `401` nem chamar `/api/auth/refresh` explicitamente.
- **Cons:** Se dois componentes no navegador dispararem requisições BFF em paralelo com o access expirado, ambos os handlers BFF tentarão rotacionar o mesmo `refresh_token` simultaneamente, acionando `TOKEN_REUSE_DETECTED` no NestJS e derrubando a sessão.

### Option B: Reescrita de `Set-Cookie` `Path` no BFF (`Path=/auth` → `Path=/api/auth`) + refresh single-flight em `bffFetch`

- Os Route Handlers `/api/auth/*` reescrevem `Path=/auth` → `Path=/api/auth` nos `Set-Cookie` (e repassam `Cookie` da `NextRequest` ao NestJS). No cliente, `bffFetch` (`lib/bff/client.ts`) intercepta respostas `401`, serializa uma única chamada `POST /api/auth/refresh` em andamento via promise compartilhada (single-flight mutex por aba) e repete a requisição original uma vez (exceto nas próprias rotas `/api/auth/login` e `/api/auth/refresh`).
- **Pros:** Mantém o padrão `app/api/auth/*` de `next-frontend/AGENTS.md`; evita colisões concorrentes de rotação de refresh token (`TOKEN_REUSE_DETECTED`); simples de testar em Vitest + MSW.
- **Cons:** Exige lógica de single-flight retry no `bffFetch` e cuidado para não entrar em loop caso o refresh também retorne `401`.

### Option C: Montar rotas BFF em `app/auth/*` (ou `next.config.ts` `rewrites()`) em vez de `app/api/auth/*`

- Expõe os endpoints de autenticação do frontend diretamente em `/auth/*` (ou usa `rewrites` do Next.js para `API_BASE_URL/auth/*`) para coincidir com `Path=/auth` sem reescrever cookies.
- **Pros:** Preserva `Path=/auth` original do NestJS sem manipulação de `Set-Cookie`.
- **Cons:** `rewrites()` ignora Route Handlers testáveis com Vitest + MSW; rotas `/auth/*` podem colidir com futuras rotas de UI e fogem da convenção `app/api/` definida em `next-frontend/AGENTS.md`.

**Recommendation:** Option B — reescrever `Path=/auth` → `Path=/api/auth` no BFF preserva a convenção `app/api/*` de `next-frontend/AGENTS.md`, enquanto o refresh single-flight em `bffFetch` evita corridas de rotação que disparariam `TOKEN_REUSE_DETECTED` (`auth-backend/TD-01`).

**Decision:** Option B

**Renders in:** frontend-runtime

---

## TD-02: Fronteira de autenticação, proteção de rotas e hidratação de sessão (`proxy.ts` + Suspense)

**Scope:** Frontend

**Capability:** Telas de cadastro, login, confirmação de conta e recuperação de senha

**Context:** O `next.config.ts` do projeto habilita `cacheComponents: true` (Next.js `16.5.1`). Nessa configuração, ler `cookies()` diretamente no nível de página/layout fora de `<Suspense>` gera erro de prerender (`blocking-prerender-runtime`), e o Next.js 16 utiliza `proxy.ts` (substituto de `middleware.ts`) para interceptação de borda antes da renderização. É preciso definir como o frontend redireciona usuários já autenticados fora das telas públicas de auth (`/login`, `/signup`, `/forgot-password`, `/reset-password`) e como hidrata os dados do usuário (`GET /auth/me`).

**Options:**

### Option A: `proxy.ts` para guarda otimista por presença de cookie + hidratação real via `GET /api/auth/me`

- `proxy.ts` inspeciona a presença do cookie de sessão (`access_token` ou `refresh_token`, sem chamada de rede/DB) para redirecionar usuários autenticados de `/login`, `/signup`, `/forgot-password` e `/reset-password` para `/` (e, em fases futuras, proteger rotas privadas). A confirmação real da sessão e os dados `{ id, email, channel }` são carregados via `GET /api/auth/me` no cliente (ou dentro de `<Suspense>`).
- **Pros:** Evita flash da tela de login para usuários já logados; zero I/O de rede no `proxy.ts` (recomendação oficial do Next.js 16); compatível com `cacheComponents: true`.
- **Cons:** Cookie expirado/revogado ainda passa pela checagem otimista até o `GET /api/auth/me` validar com o backend e limpar/atualizar a sessão.

### Option B: Validação server-side em `layout.tsx` / `page.tsx` via `cookies()` + `createApiClient` dentro de `<Suspense>`

- Cada página ou layout de auth envolve um Server Component em `<Suspense>` que lê `cookies()` e chama `GET /auth/me` no NestJS antes de renderizar ou redirecionar.
- **Pros:** Redirecionamento baseado no estado real do backend, sem depender apenas da presença do cookie.
- **Cons:** Introduz chamada HTTP ao NestJS em toda navegação de página; um `access_token` expirado com `refresh_token` válido não pode ter novos cookies gravados durante o render de um Server Component.

### Option C: Sem guarda no servidor; redirecionamento apenas no cliente via `useEffect`

- As páginas renderizam normalmente e um hook client-side consulta `GET /api/auth/me` e chama `router.replace("/")` se autenticado.
- **Pros:** Implementação mínima sem `proxy.ts`.
- **Cons:** Causa flash visível do formulário de login antes do redirect em usuários já autenticados.

**Recommendation:** Option A — segue a arquitetura oficial do Next.js 16 (`proxy.ts` otimista sem I/O + `cacheComponents: true` preservado), evita flash de UI e delega a validação real de sessão (e eventual refresh via `TD-01`) para `GET /api/auth/me`.

**Decision:** Option A

**Renders in:** frontend-runtime

---

## TD-03: Gerenciamento de estado de sessão no cliente

**Scope:** Frontend

**Capability:** Telas de cadastro, login, confirmação de conta e recuperação de senha

**Context:** Depende de `TD-01` e `TD-02`. Após login ou logout, a aplicação precisa atualizar imediatamente o estado de autenticação na UI (ex.: exibir usuário logado e ação de logout na `/` ou barra de navegação, e reagir a erros de sessão expirada) sem adicionar complexidade desnecessária à Fase 02. O `package.json` atual (`next-frontend/package.json`) não possui `@tanstack/react-query` nem `zustand`.

**Options:**

### Option A: `AuthProvider` leve com React Context (`useState` / `useCallback`)

- Um Client Component `AuthProvider` (montado no `layout.tsx` raiz) mantém `{ user, status: 'loading' | 'authenticated' | 'unauthenticated' }`, hidrata via `GET /api/auth/me` na inicialização e expõe `setUser`, `refreshSession` e `logout` via hook `useAuth()`.
- **Pros:** Zero dependências novas; atualização síncrona e imediata após login/logout; fácil de mockar e testar com Vitest + RTL.
- **Cons:** Não oferece cache/deduplicação genérica para outros recursos (que só surgirão a partir da Fase 03/04).

### Option B: Adotar `@tanstack/react-query` desde a Fase 02

- Configura `QueryClientProvider` no `layout.tsx` e gerencia `GET /api/auth/me` como uma query `['auth', 'me']`, invalidando-a no login/logout.
- **Pros:** Já deixa a fundação de server-state pronta para listagens de vídeos e canal nas Fases 04–07.
- **Cons:** Adiciona biblioteca e boilerplate de provider para apenas um único endpoint na Fase 02 (YAGNI).

### Option C: Apenas estado local + `router.refresh()` sem Context global

- Os formulários chamam o BFF e executam `router.push("/")` + `router.refresh()`, sem estado compartilhado em memória.
- **Pros:** Menos código de estado no cliente.
- **Cons:** Componentes client-side (como botão de logout ou menu de usuário) não reagem de forma uniforme a falhas de refresh ou mudanças de sessão sem recarregar dados do servidor.

**Recommendation:** Option A — um `AuthProvider` nativo com React Context atende toda a Fase 02 sem introduzir `@tanstack/react-query` antes de haver múltiplas queries de dados, mantendo uma API (`useAuth()`) que pode ser migrada internamente no futuro se necessário.

**Decision:** Option A

**Renders in:** frontend-runtime

---

## TD-04: Biblioteca de formulários e validação client-side

**Scope:** Frontend

**Capability:** Telas de cadastro, login, confirmação de conta e recuperação de senha

**Context:** A Fase 02 entrega múltiplos formulários (`/login`, `/signup`, `/forgot-password`, `/reset-password` e reenvio de confirmação) com regras explícitas herdadas do backend (`auth-backend/TD-14`: senha de 8 a 128 caracteres sem `trim()`, e-mail válido) e mapeamento de erros da API (`ApiErrorEnvelope`: `400 VALIDATION_ERROR`, `409 EMAIL_ALREADY_EXISTS`, `401 INVALID_CREDENTIALS`, `403 ACCOUNT_NOT_CONFIRMED`). O `next-frontend/package.json` já possui `zod` (`^4.6.7`), e `components/LoginForm.tsx` usa atualmente apenas `useState` com `TODO` de integração.

**Options:**

### Option A: `react-hook-form` + `@hookform/resolvers/zod` + schemas `zod`

- Cada formulário usa `useForm` com `zodResolver` (compatível nativamente com Zod v4 no `@hookform/resolvers`), validação por campo, `isSubmitting` gerenciado e `setError` para mapear erros de domínio/validação do `ApiErrorEnvelope`.
- **Pros:** Reaproveita o `zod` `^4.6.7` já instalado; reduz boilerplate de estado, foco acessível em erros e controle de submit nos 4+ formulários da fase.
- **Cons:** Adiciona duas dependências (`react-hook-form` e `@hookform/resolvers`).

### Option B: Estado controlado (`useState`) + `zod.safeParse()` no submit

- Mantém o padrão atual de `LoginForm.tsx` (`useState` por campo) adicionando schemas `zod` validados manualmente no `handleSubmit` e estado `fieldErrors`.
- **Pros:** Zero dependências extras além do `zod` já instalado.
- **Cons:** Repete controle de `errors`, `touched`, `isSubmitting` e reset de erros em todos os formulários da Fase 02 e fases futuras.

### Option C: Formulários nativos com `useActionState` (React 19) + Server Actions

- Usa Server Actions do Next.js em vez de chamadas `bffFetch` para `app/api/auth/*`.
- **Pros:** Suporte a submissão progressiva sem JS.
- **Cons:** Diverge da arquitetura BFF via Route Handlers (`app/api/*`) definida em `next-frontend/AGENTS.md` e `next-frontend-foundation/TD-04`, quebrando a padronização de `lib/bff/*` e testes com MSW.

**Recommendation:** Option A — `react-hook-form` + `@hookform/resolvers/zod` aproveita o `zod` v4 já instalado no projeto e padroniza validação, acessibilidade e mapeamento de `ApiErrorEnvelope` em todos os formulários da fase e das próximas fases.

**Decision:** Option A

**Libraries:** react-hook-form, @hookform/resolvers, zod

---

## TD-05: Fluxo de UX na confirmação de conta (`/confirm-account`) e reenvio de ativação

**Scope:** Frontend

**Capability:** Telas de cadastro, login, confirmação de conta e recuperação de senha

**Context:** Pelo `auth-backend/TD-07`, o link enviado por e-mail aponta para `/confirm-account?token=…` e a página deve disparar `POST /auth/confirmations` (via BFF `POST /api/auth/confirmations`) para evitar que scanners de e-mail consumam o token via `GET`. No React 19 em desenvolvimento (`StrictMode`), efeitos `useEffect` são executados duas vezes na montagem; além disso, o backend pode responder `400 INVALID_CONFIRMATION_TOKEN` ou `409 EMAIL_ALREADY_CONFIRMED`, e o `/login` pode responder `403 ACCOUNT_NOT_CONFIRMED` (`auth-backend/TD-10`).

**Options:**

### Option A: Submissão automática na montagem (`useEffect` com guarda `useRef`) + reenvio inline no erro e no `403` do login

- Ao abrir `/confirm-account?token=…`, um Client Component dispara `POST /api/auth/confirmations` uma única vez (protegido por `useRef` indexado pelo `token` contra dupla execução em Strict Mode), exibindo loading → sucesso (com link para `/login`) ou erro. Em `400 INVALID_CONFIRMATION_TOKEN` (ou ausência de `token`) e no `403 ACCOUNT_NOT_CONFIRMED` do `/login`, exibe ação/formulário inline para `POST /api/auth/confirmations/resend`.
- **Pros:** Experiência de 1 clique ao clicar no e-mail (padrão esperado pelo usuário) sem sacrificar a proteção contra scanners do `TD-07`; resolve o `403` do login sem obrigar o usuário a procurar outra tela.
- **Cons:** Exige guarda explícita de idempotência (`useRef`) no `useEffect` para não disparar duas requisições no Strict Mode.

### Option B: Confirmação em dois passos (botão explícito "Confirmar minha conta")

- A página `/confirm-account?token=…` apenas exibe um botão que, ao ser clicado pelo usuário, chama `POST /api/auth/confirmations`.
- **Pros:** Zero efeitos colaterais em `useEffect` e imune a qualquer dupla montagem.
- **Cons:** Exige um clique adicional após o usuário já ter clicado no link do e-mail, gerando fricção desnecessária na ativação da conta.

**Recommendation:** Option A — entrega a UX de 1 clique esperada na confirmação de conta mantendo a segurança do `POST` (`auth-backend/TD-07`), com proteção via `useRef` no `useEffect` e fluxo integrado de reenvio no erro `400` e no `403 ACCOUNT_NOT_CONFIRMED` do login.

**Decision:** Option A

---

## TD-06: Estratégia de testes E2E (`Playwright`) para os fluxos de autenticação

**Scope:** Frontend

**Capability:** Telas de cadastro, login, confirmação de conta e recuperação de senha

**Context:** O `next-frontend/AGENTS.md` já prevê testes unitários e de integração de BFF/componentes com Vitest + RTL + `msw/node` (sem chamar o `nestjs-api` real), além de testes E2E com Playwright em `next-frontend/tests/*.e2e.spec.ts`. Porém, `@playwright/test` ainda não está instalado e a Fase 02 possui fluxos ponta a ponta que dependem de links enviados por e-mail (confirmação de conta e redefinição de senha).

**Options:**

### Option A: Playwright contra `next-frontend` + `nestjs-api` + `mailpit` reais

- Instala `@playwright/test` em `next-frontend/` e executa os fluxos completos (cadastro → consulta à API HTTP do Mailpit para obter o link de confirmação → confirmação → login → logout → esqueci senha → link no Mailpit → redefinição → login) contra os containers reais, espelhando `auth-backend/TD-11`.
- **Pros:** Valida a integração real de cookies `httpOnly`, reescrita de `Path` no BFF, redirects de `proxy.ts`, CORS e e-mails reais do Mailpit; não duplica o escopo de mocks que o Vitest + `openapi-msw` já cobre.
- **Cons:** Exige `nestjs-api`, PostgreSQL e Mailpit em execução para rodar a suíte E2E.

### Option B: Playwright contra `next-frontend` isolado usando `page.route()` para mockar `/api/*`

- Intercepta as requisições de rede no browser via `page.route()` do Playwright retornando respostas simuladas sem subir `nestjs-api` nem Mailpit.
- **Pros:** Roda sem dependências externas de backend ou e-mail.
- **Cons:** Não testa o contrato real de cookies `httpOnly` entre Next.js e NestJS, tornando os testes redundantes em relação aos testes de integração Vitest + MSW já existentes.

**Recommendation:** Option A — mantém a pirâmide de testes clara: Vitest + `openapi-msw` testa BFF e componentes de forma isolada e rápida, enquanto Playwright valida os fluxos reais da Fase 02 integrando `next-frontend`, `nestjs-api` e `mailpit`.

**Decision:** Option A

**Libraries:** @playwright/test

---

## Decisions Summary

| ID    | Scope    | Decision                                                 | Recommendation                                                                      | Choice      |
| ----- | -------- | -------------------------------------------------------- | ----------------------------------------------------------------------------------- | ----------- |
| TD-01 | Frontend | Ponte de cookies `httpOnly` (`Path=/auth`) e refresh BFF | Option B: Reescrita `Path=/auth` → `/api/auth` no BFF + refresh single-flight       | Option B    |
| TD-02 | Frontend | Fronteira de auth e hidratação (`proxy.ts` + Suspense)   | Option A: `proxy.ts` otimista por cookie + hidratação real via `GET /api/auth/me`   | Option A    |
| TD-03 | Frontend | Gerenciamento de estado de sessão no cliente             | Option A: `AuthProvider` leve com React Context                                     | Option A    |
| TD-04 | Frontend | Biblioteca de formulários e validação client-side        | Option A: `react-hook-form` + `@hookform/resolvers/zod`                             | Option A    |
| TD-05 | Frontend | Fluxo de UX na confirmação de conta e reenvio            | Option A: Submissão automática com guarda `useRef` + reenvio inline em erro e `403` | Option A    |
| TD-06 | Frontend | Estratégia de testes E2E (`Playwright`) na Fase 02       | Option A: Playwright contra `next-frontend` + `nestjs-api` + `mailpit` reais        | Option A    |
