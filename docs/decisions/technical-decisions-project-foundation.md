---
scope_type: phase
related_phases: [1]
status: decided
date: 2026-12-03
scope_description: "Fundação do projeto (Fase 01) — monorepo, Docker Compose, variáveis de ambiente, TypeORM/PostgreSQL (migrations e seeds), testes com banco e fundação de IA"
---

# Technical Decisions — Fundação do Projeto (Fase 01)

_Subprojects in scope:_

- `nestjs-project/` — já inicializado (NestJS 12, TypeScript 6, Vitest 4, oxlint); recebe configuração de ambiente, TypeORM + PostgreSQL, estrutura de migrations e seeds, health check e configuração de testes com banco.
- `next-frontend/` — ainda não inicializado ("será criado depois, não agora" conforme `docs/project-plan.md`). Nenhuma decisão exclusivamente de Frontend nesta fase; apenas decisões `Repo-wide` de estrutura do monorepo e Compose preparam sua futura entrada.

---

## TD-01: Estrutura do monorepo e gerenciamento de workspaces

**Scope:** Repo-wide

**Capability:** Repositório com estrutura de monorepo (frontend e backend)

**Context:** O repositório já contém `nestjs-project/` na raiz e receberá `next-frontend/` nas fases seguintes. É necessário definir se haverá um gerenciador de workspaces JavaScript/TypeScript na raiz ou se cada subprojeto manterá seu `package.json` e `node_modules` independentes.

**Options:**

### Option A: Diretórios independentes por subprojeto (sem workspace manager na raiz)

- Cada subprojeto (`nestjs-project/`, `next-frontend/`) possui seu próprio `package.json`, `package-lock.json` e `node_modules`, isolados dentro de seus respectivos containers Docker. Não há `package.json` na raiz do repositório.
- **Pros:** Isolamento total de dependências (NestJS 12 vs Next.js); zero acoplamento nos builds Docker; evita conflitos de versões entre backend e frontend.
- **Cons:** Scripts globais (rodar testes ou lint de tudo) ficam via Docker Compose ou Makefile; se no futuro houver código compartilhado (`packages/*`), será preciso adotar workspaces depois.

### Option B: npm workspaces na raiz (`package.json` raiz)

- Um `package.json` na raiz declara `"workspaces": ["nestjs-project", "next-frontend"]` e centraliza o `package-lock.json`.
- **Pros:** Facilita compartilhar pacotes internos (`packages/shared`) e rodar scripts unificados na raiz.
- **Cons:** Hoisting de `node_modules` complica Dockerfiles individuais (cada container precisa copiar o lockfile raiz e filtrar workspaces); acopla ciclos de atualização de Node/TS entre backend e frontend sem haver código compartilhado hoje.

### Option C: Turborepo + pnpm workspaces

- Adiciona `pnpm-workspace.yaml` e `turbo.json` na raiz com cache e orquestração de pipelines.
- **Pros:** Cache de build/testes e grafo de tarefas para monorepos grandes.
- **Cons:** Muda o gerenciador de pacotes atual (`npm` já em uso em `nestjs-project/`) e adiciona complexidade desnecessária para dois subprojetos independentes em containers.

**Recommendation:** Option A — os subprojetos rodam em containers Docker isolados e não compartilham código em runtime neste momento; manter diretórios independentes evita atrito de Dockerfiles e lockfiles sem impedir uma migração futura caso surja `packages/*`.

**Decision:** Option A

---

## TD-02: Localização e organização do Docker Compose no monorepo

**Scope:** Repo-wide

**Capability:** Transversal — covers: "Repositório com estrutura de monorepo (frontend e backend)", "Ambiente de desenvolvimento local com todos os serviços via Docker Compose"

**Context:** Atualmente `compose.yaml` vive dentro de `nestjs-project/` com os serviços `nestjs-api` e `db`. Com a evolução do monorepo (`next-frontend/` nas próximas fases, `mailpit` na Fase 02, storage/fila/worker na Fase 03), a localização e a modularidade do Compose definem como o ambiente local é iniciado e como os serviços compartilham rede.

**Options:**

### Option A: `compose.yaml` na raiz usando `include:` para compor subprojetos

- Um `compose.yaml` na raiz declara a infraestrutura compartilhada (ou inclui `nestjs-project/compose.yaml` e futuramente `next-frontend/compose.yaml`) usando a diretiva nativa `include:` do Docker Compose.
- **Pros:** Um único `docker compose up -d` na raiz sobe todo o ambiente; mantém os arquivos de cada subprojeto próximos ao respectivo código; suporte nativo do Docker Compose v2.20+.
- **Cons:** Caminhos relativos e `.env` em arquivos incluídos exigem atenção às regras de resolução do Compose (`ProjectDir` da raiz vs subdiretório).

### Option B: `compose.yaml` único e monolítico na raiz

- Move `nestjs-project/compose.yaml` para a raiz do repositório e centraliza todos os serviços (`db`, `nestjs-api`, futuro `next-frontend`, `mailpit`, etc.) em um só arquivo.
- **Pros:** Resolução de `.env`, volumes e redes totalmente previsível em um único ponto; padrão mais simples para quem sobe o projeto.
- **Cons:** O arquivo cresce ao longo das fases e mistura definições de infra de todos os subprojetos.

### Option C: Manter `compose.yaml` isolado dentro de `nestjs-project/`

- Mantém o `compose.yaml` atual em `nestjs-project/` e cria outro separado quando `next-frontend/` for inicializado.
- **Pros:** Zero alteração imediata.
- **Cons:** Exige redes externas manuais ou múltiplos comandos para subir frontend e backend juntos, além de espalhar serviços compartilhados.

**Recommendation:** Option B — um `compose.yaml` único na raiz centraliza `db`, `nestjs-api` e futuros serviços (`next-frontend`, `mailpit`, `minio`, fila) com resolução previsível de rede e variáveis de ambiente, evitando armadilhas de caminhos relativos do `include:`.

**Decision:** Option C

---

## TD-03: Layout de arquivos `.env` e catálogo inicial de variáveis de ambiente

**Scope:** Repo-wide

**Capability:** Transversal — covers: "Ambiente de desenvolvimento local com todos os serviços via Docker Compose", "Estrutura inicial do banco de dados PostgreSQL (schema, migrations e seeds) (sem tabelas ainda)"

**Context:** Atualmente `nestjs-project/compose.yaml` define usuário, senha e banco hardcoded no YAML e não há `.env` nem `.env.example`. Como `compose.yaml`, `ConfigModule` do NestJS e `data-source.ts` da CLI precisam ler exatamente as mesmas chaves, o layout e o catálogo inicial formam um contrato entre infraestrutura e aplicação.

**Options:**

### Option A: `.env` e `.env.example` na raiz do monorepo (única fonte para Compose e backend)

- Um `.env` (ignorado no Git) e `.env.example` (versionado) na raiz fornecem as variáveis para o `compose.yaml` e são montados/injetados via `env_file` no container `nestjs-api`. Catálogo inicial: `NODE_ENV`, `PORT`, `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `DB_SCHEMA`.
- **Pros:** Fonte única de verdade entre Docker Compose e aplicação; evita duplicação de credenciais de banco.
- **Cons:** No futuro, variáveis exclusivas de frontend e backend convivem no mesmo arquivo (ou exigem prefixos claros).

### Option B: `.env` por subprojeto (`nestjs-project/.env`) + `.env` na raiz para o Compose

- O Compose lê `.env` da raiz e o `nestjs-project` lê `nestjs-project/.env` via `ConfigModule` / `dotenv`.
- **Pros:** Separa variáveis por domínio desde o início.
- **Cons:** Duplica `DB_*` entre o Compose raiz e `nestjs-project/.env`, aumentando risco de dessincronização.

**Recommendation:** Option A — centralizar `.env` e `.env.example` na raiz mantém `compose.yaml` e `nestjs-api` sincronizados com uma única fonte de verdade para as credenciais do PostgreSQL (`DB_HOST=db` conforme regra de rede Docker do `AGENTS.md`).

**Decision:** Option B

---

## TD-04: Biblioteca de validação de variáveis de ambiente no NestJS

**Scope:** Backend

**Capability:** Transversal — covers: "Ambiente de desenvolvimento local com todos os serviços via Docker Compose", "Estrutura inicial do banco de dados PostgreSQL (schema, migrations e seeds) (sem tabelas ainda)"

**Context:** O `@nestjs/config` será instalado para carregar e validar as variáveis de ambiente no boot da aplicação (fail-fast). A skill `nestjs-best-practices` exemplifica `joi`, porém a documentação oficial do `@nestjs/config` para NestJS 12 passou a suportar schemas compatíveis com Standard Schema (como `zod`) diretamente em `validationSchema`.

**Options:**

### Option A: Zod (`zod`) com `validationSchema` do `@nestjs/config`

- Usa `z.object(...)` com `z.coerce.number()` diretamente em `ConfigModule.forRoot({ validationSchema })`, aproveitando o suporte nativo a Standard Schema no NestJS 12.
- **Pros:** Padrão oficial atual do NestJS 12; TypeScript-first com inferência de tipos; zero boilerplate extra de adapter; leve e moderno.
- **Cons:** Difere do exemplo antigo com `joi` presente em `nestjs-best-practices/rules/devops-use-config-module.md`.

### Option B: Joi (`joi`) com `validationSchema` do `@nestjs/config`

- Usa `Joi.object(...)` no `ConfigModule.forRoot({ validationSchema })`, seguindo o padrão clássico do NestJS.
- **Pros:** Alinhado literalmente com o exemplo da skill `nestjs-best-practices`.
- **Cons:** Documentação oficial do NestJS 12 migrou para Standard Schema; Joi não oferece inferência de tipos TypeScript nativa.

### Option C: `class-validator` + `class-transformer` via função `validate()` customizada

- Reaproveita `class-validator` (que entrará na Fase 02 para DTOs) escrevendo uma função `validate(config)` manual passada para `ConfigModule.forRoot({ validate })`.
- **Pros:** Evita adicionar uma segunda biblioteca de validação além de `class-validator`.
- **Cons:** Exige código boilerplate (`plainToInstance` + `validateSync`) e conversão manual de tipos de string de ambiente.

**Recommendation:** Option A — Zod é suportado nativamente pelo `validationSchema` do `@nestjs/config` no NestJS 12 via Standard Schema, oferece inferência de tipos e coerção limpa (`z.coerce.number()`) sem boilerplate.

**Decision:** Option A
**Libraries:** zod, @nestjs/config

---

## TD-05: Estratégia de execução de migrations do TypeORM

**Scope:** Backend

**Capability:** Estrutura inicial do banco de dados PostgreSQL (schema, migrations e seeds) (sem tabelas ainda)

**Context:** A Fase 01 estabelece a estrutura de migrations do PostgreSQL com TypeORM em projeto ESM (`"type": "module"` no `package.json`). É necessário decidir quando e como as migrations são executadas no ciclo de vida da aplicação e do ambiente local.

**Options:**

### Option A: Execução explícita via CLI (`typeorm-ts-node-esm`)

- `migrationsRun: false` no `TypeOrmModule.forRootAsync`. Migrations são geradas e executadas explicitamente via scripts npm (`npm run migration:generate`, `npm run migration:run`, `npm run migration:revert`) usando `src/database/data-source.ts`.
- **Pros:** Controle total sobre quando alterações de DDL ocorrem; seguro para múltiplas réplicas em produção; alinhado à skill `typeorm` (`migration-workflow.md`).
- **Cons:** Desenvolvedor ou pipeline precisa rodar `migration:run` explicitamente após subir o banco ou criar migrations.

### Option B: Execução automática no boot da API (`migrationsRun: true`)

- O `TypeOrmModule.forRootAsync` executa automaticamente todas as migrations pendentes toda vez que a aplicação NestJS inicializa.
- **Pros:** Ambiente local fica sempre atualizado automaticamente ao iniciar a API.
- **Cons:** Risco de corrida se múltiplas instâncias iniciarem simultaneamente; mistura responsabilidade de migração de schema com startup HTTP; falha de migration derruba o boot em loop.

### Option C: Serviço/entrypoint dedicado no Docker Compose

- Um comando ou serviço init no `compose.yaml` executa `migration:run` antes de `nestjs-api` iniciar.
- **Pros:** Automatiza o dev local sem usar `migrationsRun: true` no código da API.
- **Cons:** Acopla o `compose.yaml` de desenvolvimento ao comando de migration e atrasa reinícios rápidos durante o desenvolvimento.

**Recommendation:** Option A — manter `migrationsRun: false` na API e executar migrations via CLI explícita (`typeorm-ts-node-esm`) segue as melhores práticas de produção e a skill `typeorm`, deixando os testes automatizados responsáveis por preparar seu próprio banco de teste.

**Decision:** Option B
**Libraries:** typeorm

---

## TD-06: Mecanismo e estrutura de seeds do banco de dados

**Scope:** Backend

**Capability:** Estrutura inicial do banco de dados PostgreSQL (schema, migrations e seeds) (sem tabelas ainda)

**Context:** A Fase 01 prevê a estrutura inicial de seeds (ainda sem tabelas para popular). Como `nestjs-project` usa ESM (`"type": "module"`), TypeScript 6 e NestJS 12, é preciso definir qual mecanismo executará os seeds nas fases futuras para estruturar diretórios e scripts agora.

**Options:**

### Option A: Runner standalone com NestJS `ApplicationContext` (`src/database/seeds/`)

- Um script entrypoint (`src/database/seeds/run-seeds.ts`) inicializa `NestFactory.createApplicationContext(AppModule)` (ou um `SeedModule`), recebe o `DataSource` via DI e executa seeders idempotentes registrados explicitamente via `npm run seed`.
- **Pros:** Reaproveita toda a configuração do NestJS (`ConfigModule`, `TypeOrmModule`, serviços de domínio futuros como hashing); zero dependência de bibliotecas externas com risco de incompatibilidade com ESM/TS 6.
- **Cons:** Requer escrever e manter um pequeno runner próprio de ordenação/execução de seeders.

### Option B: Biblioteca `typeorm-extension`

- Usa o pacote `typeorm-extension` (`Seeder`, `runSeeders`, factories) conectado ao `data-source.ts`.
- **Pros:** Convenções prontas para seeders e factories.
- **Cons:** Adiciona dependência externa de terceiros acoplada a versões específicas do TypeORM e com histórico de atritos em projetos ESM estritos (`nodenext`).

### Option C: Seeds dentro de migrations vazias (`typeorm migration:create`)

- Usa `migration:create` para inserir dados iniciais via SQL/QueryRunner.
- **Pros:** Usa apenas a CLI nativa do TypeORM.
- **Cons:** Mistura dados de desenvolvimento/teste com histórico imutável de schema e dificulta reexecução idempotente em dev.

**Recommendation:** Option A — um runner standalone via `NestFactory.createApplicationContext` em `src/database/seeds/` funciona nativamente com ESM, TypeScript 6 e NestJS 12, além de permitir reutilizar repositórios e serviços do domínio nas fases seguintes.

**Decision:** Option A

---

## TD-07: Estratégia de banco de dados e configuração de suítes de teste (Integração e E2E)

**Scope:** Backend

**Capability:** Transversal — covers: "Projeto Next.js (frontend) (será criado depois, não agora) e Nest.js (backend) inicializados", "Ambiente de desenvolvimento local com todos os serviços via Docker Compose", "Estrutura inicial do banco de dados PostgreSQL (schema, migrations e seeds) (sem tabelas ainda)"

**Context:** O `nestjs-project/AGENTS.md` exige separação entre testes unitários (`*.spec.ts`), integração (`*.integration-spec.ts`) e E2E (`*.e2e-spec.ts`) rodando sequencialmente contra banco real, mas atualmente `vitest.config.ts` só inclui `**/*.spec.ts`, o `compose.yaml` cria apenas o banco `streamtube` e não há banco isolado para testes.

**Options:**

### Option A: Banco dedicado `streamtube_test` no mesmo container `db` + Vitest sequencial

- Um script SQL em `docker-entrypoint-initdb.d/` cria o banco `streamtube_test` junto ao `streamtube` na subida do container `db`. Um `.env.test` (ou override no setup de testes) aponta `DB_NAME=streamtube_test`, e `vitest.config.ts` / `vitest.config.e2e.ts` configuram `fileParallelism: false` para suítes com banco (`*.integration-spec.ts` e `*.e2e-spec.ts`).
- **Pros:** Isola totalmente os dados de desenvolvimento dos testes; não exige Docker-in-Docker dentro do container `nestjs-api`; rápido e alinhado ao `AGENTS.md`.
- **Cons:** Suítes com banco rodam sequencialmente (`fileParallelism: false`) e precisam limpar tabelas entre si nas próximas fases.

### Option B: Testcontainers (`@testcontainers/postgresql`)

- Sobe um container PostgreSQL efêmero automaticamente a cada execução de testes de integração/E2E.
- **Pros:** Isolamento completo por execução sem depender do container `db` do Compose.
- **Cons:** Como todos os comandos `npm` rodam dentro do container `nestjs-api` (`AGENTS.md`), Testcontainers exigiria montar o Docker socket (`/var/run/docker.sock`) no container de dev, adicionando complexidade e tempo de boot por suíte.

### Option C: Compartilhar o mesmo banco `streamtube` de desenvolvimento

- Os testes usam o banco principal `streamtube` diretamente.
- **Pros:** Zero configuração adicional de banco.
- **Cons:** Cada execução de teste apaga ou corrompe dados manuais de desenvolvimento.

**Recommendation:** Option A — criar `streamtube_test` via `docker-entrypoint-initdb.d/` e configurar `fileParallelism: false` no Vitest para integração e E2E entrega isolamento entre dev e testes sem precisar expor o Docker socket dentro do container `nestjs-api`.

**Decision:** Option A
**Libraries:** vitest

---

## TD-08: Endpoint de Health Check da API na Fase 01

**Scope:** Backend

**Capability:** Transversal — covers: "Ambiente de desenvolvimento local com todos os serviços via Docker Compose", "Estrutura inicial do banco de dados PostgreSQL (schema, migrations e seeds) (sem tabelas ainda)"

**Context:** A Fase 01 precisa entregar o ambiente de desenvolvimento funcional e o banco de dados configurado. Um endpoint de health check verifica em runtime que a API NestJS consegue ler a configuração e consultar o PostgreSQL via TypeORM.

**Options:**

### Option A: `GET /health` com `@nestjs/terminus` e `TypeOrmHealthIndicator`

- Cria um `HealthModule` usando `@nestjs/terminus` e `TypeOrmHealthIndicator` expondo `GET /health` (executando `SELECT 1` no PostgreSQL com timeout curto).
- **Pros:** Padrão oficial do NestJS para health checks; valida de ponta a ponta `ConfigModule` + `TypeOrmModule` + conectividade real com `db`; pronto para healthchecks de container e produção.
- **Cons:** Adiciona a dependência `@nestjs/terminus` ao projeto.

### Option B: `GET /health` customizado sem `@nestjs/terminus`

- Um controller simples injeta `DataSource` e executa `dataSource.query('SELECT 1')`.
- **Pros:** Zero dependência adicional.
- **Cons:** Reimplementa formatação de resposta, timeout e status 503 que `@nestjs/terminus` já padroniza.

### Option C: Manter apenas `GET /` ("Hello World!") e adiar health check

- Não cria endpoint de saúde na Fase 01.
- **Pros:** Menos código inicial.
- **Cons:** Não fornece verificação automatizada em runtime de que a API está conectada ao PostgreSQL.

**Recommendation:** Option A — `@nestjs/terminus` com `TypeOrmHealthIndicator` valida a conexão real com o PostgreSQL desde a Fase 01 com padrão oficial do ecossistema NestJS.

**Decision:** Option A
**Libraries:** @nestjs/terminus

---

## TD-09: Alinhamento da fundação de IA para coding

**Scope:** Repo-wide

**Capability:** Fundação de IA para coding.

**Context:** O repositório já possui `AGENTS.md` (raiz e `nestjs-project/`), skills em `.agents/skills/` (`nestjs-best-practices`, `typeorm`, `research`, `plan-phase`) e configuração MCP em `.agents/mcp_config.json`. Contudo, há divergências factuais (o `nestjs-project/AGENTS.md` documenta Jest, ESLint e `noImplicitAny off`, enquanto o projeto usa Vitest 4, `oxlint` e `strict: true`; o `AGENTS.md` raiz cita NestJS 11 em vez de 12) e falta a skill `testing-guide-nestjs-project`, exigida pelo `plan-phase` para planejar camadas de teste.

**Options:**

### Option A: Consolidar em `AGENTS.md` + `.agents/skills/`, corrigindo divergências e criando `testing-guide-nestjs-project`

- Atualiza os `AGENTS.md` existentes para refletir o stack real (NestJS 12, Vitest, oxlint, Docker Compose na raiz e novos comandos de migration/seed) e cria a skill `.agents/skills/testing-guide-nestjs-project/SKILL.md` cobrindo `*.spec.ts`, `*.integration-spec.ts` e `*.e2e-spec.ts` no Vitest.
- **Pros:** Mantém fonte única de instruções compatível com múltiplos agentes; desbloqueia o uso completo de `/plan-phase` nas próximas fases; elimina instruções contraditórias sobre Jest/ESLint.
- **Cons:** Concentra regras detalhadas de teste em uma skill em vez de arquivos de regra por extensão.

### Option B: Adotar também `.agents/rules/` por padrão de arquivo além de `AGENTS.md`

- Cria `.agents/rules/nestjs-testing.md` (citado no `nestjs-project/AGENTS.md` atual) e outras rules específicas de Agents, além de manter `AGENTS.md` e `.agents/skills/`.
- **Pros:** Carregamento contextual automático no agente ao editar arquivos de teste.
- **Cons:** Duplica documentação entre `.agents/rules/` e `.agents/skills/` e acopla parte da fundação a uma ferramenta específica.

### Option C: Manter os arquivos de IA como estão sem alterações na Fase 01

- Considera a fundação de IA já entregue pelos commits anteriores.
- **Pros:** Nenhuma tarefa adicional na Fase 01.
- **Cons:** Deixa instruções incorretas (Jest, ESLint, NestJS 11) induzindo agentes a erro e mantém `plan-phase` sem a skill `testing-guide-nestjs-project`.

**Recommendation:** Option A — corrigir os `AGENTS.md` para a realidade do repositório e adicionar a skill `testing-guide-nestjs-project` mantém a fundação de IA consistente, agnóstica de ferramenta e pronta para as próximas fases.

**Decision:** Option A

---

## Decisions Summary

| ID    | Scope     | Decision                                                             | Recommendation                                                                 | Choice |
| ----- | --------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------ | ------ |
| TD-01 | Repo-wide | Estrutura do monorepo e gerenciamento de workspaces                  | A — Diretórios independentes por subprojeto sem workspace manager              | A      |
| TD-02 | Repo-wide | Localização e organização do Docker Compose no monorepo              | B — `compose.yaml` único na raiz                                               | C      |
| TD-03 | Repo-wide | Layout de arquivos `.env` e catálogo inicial de variáveis            | A — `.env` e `.env.example` na raiz do monorepo                                | B      |
| TD-04 | Backend   | Biblioteca de validação de variáveis de ambiente no NestJS           | A — Zod (`validationSchema` via Standard Schema no NestJS 12)                  | A      |
| TD-05 | Backend   | Estratégia de execução de migrations do TypeORM                      | A — Execução explícita via CLI (`typeorm-ts-node-esm`), `migrationsRun: false` | B      |
| TD-06 | Backend   | Mecanismo e estrutura de seeds do banco de dados                     | A — Runner standalone via `NestFactory.createApplicationContext`               | A      |
| TD-07 | Backend   | Estratégia de banco de dados e execução para testes (Integração/E2E) | A — Banco `streamtube_test` dedicado no container `db` + Vitest sequencial     | A      |
| TD-08 | Backend   | Endpoint de Health Check da API na Fase 01                           | A — `GET /health` com `@nestjs/terminus` e `TypeOrmHealthIndicator`            | A      |
| TD-09 | Repo-wide | Alinhamento da fundação de IA para coding                            | A — Atualizar `AGENTS.md` e criar skill `testing-guide-nestjs-project`         | A      |
