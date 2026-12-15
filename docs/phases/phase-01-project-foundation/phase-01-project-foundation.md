---
kind: phase
name: phase-01-project-foundation
test_specs_aware: true
sources_mtime:
  docs/phases/phase-01-project-foundation/context.md: "2026-12-09 09:53:04.813355044 -0300"
  docs/phases/phase-01-project-foundation/library-refs.md: "2026-12-09 09:53:04.821355042 -0300"
  docs/decisions/technical-decisions-project-foundation.md: "2026-12-09 09:44:32.378746748 -0300"
---

# Phase 01 — Configuração Base do Projeto

## Objective

Estabelecer a fundação do monorepo StreamTube com ambiente Docker Compose funcional, configuração validada por Zod, integração TypeORM + PostgreSQL (migrations e seeds sem tabelas ainda), suítes de teste isoladas no Vitest, health check da API e documentação de IA alinhada ao stack real.

---

## Step Implementations

### SI-01.1 — Monorepo Hygiene & Compose Environment

**Description:** Configures repository-wide `.gitignore` coverage, initializes `nestjs-project/.env` and `.env.example`, provisions the `streamtube_test` database on container init, and wires `nestjs-project/compose.yaml` to use `.env` and a named PostgreSQL volume.

**Technical actions:**

- Update root `.gitignore` to ignore `dist/`, `coverage/`, and `.env` across subprojects while keeping `.env.example` tracked.
- Create `nestjs-project/.env.example` and local `nestjs-project/.env` with canonical keys (`NODE_ENV`, `PORT`, `DB_HOST=db`, `DB_PORT=5432`, `DB_USER=streamtube`, `DB_PASSWORD=streamtube`, `DB_NAME=streamtube`, `DB_SCHEMA=public`).
- Create `nestjs-project/docker/postgres/init-test-db.sql` to create the `streamtube_test` database on first PostgreSQL initialization.
- Update `nestjs-project/compose.yaml` to load `.env` via `env_file` on `nestjs-api`, parameterize `db` credentials from `.env`, mount `init-test-db.sql` into `/docker-entrypoint-initdb.d/`, and attach a named volume for PostgreSQL data persistence.

**Dependencies:** None

**Acceptance criteria:**

- Running `docker compose up -d` inside `nestjs-project/` starts `db` (healthy) and `nestjs-api` with both `streamtube` and `streamtube_test` databases present in PostgreSQL.
- `nestjs-api` receives `DB_HOST=db` and database credentials from `nestjs-project/.env` with no hardcoded credentials in `compose.yaml`.
- Running `docker compose down && docker compose up -d` preserves PostgreSQL state via the named volume.

---

### SI-01.2 — Install Database, Configuration & Health Dependencies

**Description:** Installs the NestJS 12-compatible configuration, Zod validation, TypeORM, PostgreSQL driver, and Terminus health-check packages in `nestjs-project/`.

**Technical actions:**

- Install runtime dependencies inside `nestjs-api`: `@nestjs/config@^4.0.0`, `@nestjs/typeorm@^12.0.0`, `typeorm@^0.3.20`, `pg@^8.13.0`, `zod@^3.24.0`, and `@nestjs/terminus@^11.0.0`.
- Install dev dependencies inside `nestjs-api`: `@types/pg` and `ts-node@^10.9.2` (for `typeorm-ts-node-esm` CLI execution).
- Verify `package.json` and `package-lock.json` resolve without peer dependency conflicts against `@nestjs/common@^12.0.1` and `typescript@^6.0.2`.

**Dependencies:** SI-01.1

**Acceptance criteria:**

- `npx tsc --noEmit` and `npm run build` inside `nestjs-api` exit with code 0 after installing the new dependencies.

---

### SI-01.3 — Environment Configuration & Zod Validation

**Description:** Configures global `@nestjs/config` with a Zod Standard Schema validation schema and typed `database` config namespace so missing or invalid environment variables fail fast on boot.

**Technical actions:**

- Create `src/config/env.validation.ts` exporting a Zod `validationSchema` (`NODE_ENV`, `PORT`, `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `DB_SCHEMA`) using `z.coerce.number()` for `PORT` and `DB_PORT`.
- Create `src/config/database.config.ts` using `registerAs('database', ...)` to expose typed PostgreSQL connection settings.
- Register `ConfigModule.forRoot({ isGlobal: true, validationSchema, load: [databaseConfig] })` in `AppModule`.

**Tests:**

| File                                | Layer | Verifies                                                                            |
| ----------------------------------- | ----- | ----------------------------------------------------------------------------------- |
| `src/config/env.validation.spec.ts` | Unit  | Valid env passes with defaults; missing required `DB_*` or non-numeric `PORT` fails |
| `src/app.module.spec.ts`            | Unit  | `AppModule` compiles with `ConfigModule` and `databaseConfig`                       |

**Dependencies:** SI-01.2

**Acceptance criteria:**

- Booting the application with valid environment variables succeeds and resolves `ConfigService` values with numeric `PORT` and `DB_PORT`.
- Booting the application with a missing required variable (e.g., `DB_HOST`) or invalid `PORT` aborts startup with a Zod validation error.

---

### SI-01.4 — TypeORM PostgreSQL Integration, CLI DataSource & Migrations

**Description:** Configures `TypeOrmModule.forRootAsync` in `AppModule` with `migrationsRun: true` and `synchronize: false`, and sets up the ESM CLI `DataSource` and npm scripts for generating and running migrations (without entity tables yet).

**Technical actions:**

- Implement `SnakeNamingStrategy` in `src/database/snake-naming.strategy.ts` extending TypeORM's `DefaultNamingStrategy`.
- Configure `TypeOrmModule.forRootAsync` in `AppModule` injecting `databaseConfig` with `type: 'postgres'`, `schema`, `autoLoadEntities: true`, `synchronize: false`, `migrationsRun: true`, `migrations` glob pointing to compiled migration files, and `namingStrategy: new SnakeNamingStrategy()`.
- Create `src/database/data-source.ts` exporting a standalone `DataSource` instance configured from `process.env` (`dotenv/config`) for TypeORM CLI usage.
- Create `src/database/migrations/` directory and add `typeorm`, `migration:generate`, `migration:create`, `migration:run`, and `migration:revert` scripts using `typeorm-ts-node-esm` to `nestjs-project/package.json`.

**Tests:**

| File                                           | Layer       | Verifies                                                                         |
| ---------------------------------------------- | ----------- | -------------------------------------------------------------------------------- |
| `src/database/snake-naming.strategy.spec.ts`   | Unit        | Converts camelCase property, table, and relation names to snake_case             |
| `src/database/data-source.integration-spec.ts` | Integration | Connects to PostgreSQL `streamtube_test`, verifies `schema` and migrations table |

**Dependencies:** SI-01.3

**Acceptance criteria:**

- Running `npm run typeorm migration:show -- -d src/database/data-source.ts` inside `nestjs-api` connects to PostgreSQL without ESM or TypeScript errors.
- Application startup automatically executes pending migrations against PostgreSQL and aborts startup with a non-zero exit if database connection or migration execution fails.

---

### SI-01.5 — Database Seeds Runner Structure

**Description:** Creates the standalone NestJS `ApplicationContext` seeder architecture and `npm run seed` script in `src/database/seeds/`, ready to register domain seeders in future phases (no tables seeded yet).

**Technical actions:**

- Define a `Seeder` interface (`run(dataSource: DataSource): Promise<void>`) in `src/database/seeds/seeder.interface.ts`.
- Create `src/database/seeds/run-seeds.ts` bootstrapping `NestFactory.createApplicationContext(AppModule)`, resolving `DataSource`, executing registered seeders sequentially, and closing the application context in a `finally` block.
- Add a `"seed"` script to `nestjs-project/package.json` executing `src/database/seeds/run-seeds.ts` with ESM TypeScript support (`ts-node/esm`).

**Tests:**

| File                                               | Layer       | Verifies                                                                          |
| -------------------------------------------------- | ----------- | --------------------------------------------------------------------------------- |
| `src/database/seeds/run-seeds.integration-spec.ts` | Integration | Executes seeder runner against `AppModule` + `streamtube_test` and closes cleanly |

**Dependencies:** SI-01.4

**Acceptance criteria:**

- Running `npm run seed` inside `nestjs-api` initializes the NestJS application context, connects to PostgreSQL, completes with zero pending seeders, and exits with code 0.

---

### SI-01.6 — Vitest Integration & E2E Test Database Configuration

**Description:** Configures Vitest unit, integration, and E2E setups so `*.integration-spec.ts` and `*.e2e-spec.ts` run sequentially (`fileParallelism: false`) against the isolated `streamtube_test` database.

**Technical actions:**

- Create `nestjs-project/.env.test` setting `NODE_ENV=test` and `DB_NAME=streamtube_test` (with `dotenv` / Vitest `test.env` overrides so container env vars do not leak `DB_NAME=streamtube`).
- Update `nestjs-project/vitest.config.ts` to configure separate Vitest `projects` for unit (`**/*.spec.ts`, parallel) and integration (`**/*.integration-spec.ts`, `fileParallelism: false`, `env: { DB_NAME: 'streamtube_test', NODE_ENV: 'test' }`).
- Update `nestjs-project/vitest.config.e2e.ts` to set `fileParallelism: false` and `env: { DB_NAME: 'streamtube_test', NODE_ENV: 'test' }`.

**Tests:**

| File                   | Layer | Verifies                                                        |
| ---------------------- | ----- | --------------------------------------------------------------- |
| `test/app.e2e-spec.ts` | E2E   | Existing root `GET /` E2E test passes against `streamtube_test` |

**Dependencies:** SI-01.4

**Acceptance criteria:**

- Running `npm test` inside `nestjs-api` executes both `*.spec.ts` (unit) and `*.integration-spec.ts` (integration, sequentially against `streamtube_test`).
- Running `npm run test:e2e` inside `nestjs-api` executes `*.e2e-spec.ts` sequentially against `streamtube_test` without modifying the `streamtube` development database.

---

### SI-01.7 — Health Check Endpoint (`GET /health`)

**Description:** Implements `HealthModule` and `HealthController` using `@nestjs/terminus` and `TypeOrmHealthIndicator` to verify PostgreSQL connectivity at runtime.

**Technical actions:**

- Create `src/health/health.module.ts` importing `TerminusModule`.
- Create `src/health/health.controller.ts` exposing `GET /health` decorated with `@HealthCheck()`, calling `HealthCheckService.check([() => this.db.pingCheck('database')])` with a 1-second timeout.
- Register `HealthModule` in `AppModule`.

**Tests:**

| File                               | Layer | Verifies                                                                                         |
| ---------------------------------- | ----- | ------------------------------------------------------------------------------------------------ |
| `src/health/health.module.spec.ts` | Unit  | `HealthModule` compiles with `TerminusModule` and `TypeOrmHealthIndicator` (mocked `DataSource`) |
| `test/health.e2e-spec.ts`          | E2E   | `GET /health` returns 200 `{ status: 'ok', ... }` when DB is up and 503 when DB check fails      |

**Dependencies:** SI-01.4, SI-01.6

**Acceptance criteria:**

- `GET /health` returns `200` with `{ status: "ok", info: { database: { status: "up" } }, error: {}, details: { database: { status: "up" } } }` when PostgreSQL is reachable.
- `GET /health` returns `503` with `status: "error"` when the PostgreSQL check fails or times out.

---

### SI-01.8 — AI Coding Foundation Alignment

**Description:** Aligns root `AGENTS.md`, `nestjs-project/AGENTS.md`, and `.agents/skills/testing-guide-nestjs-project/SKILL.md` with the actual project stack (NestJS 12, Vitest 4, oxlint, `strict: true`, `nestjs-project/compose.yaml`, and new migration/seed scripts).

**Technical actions:**

- Update root `AGENTS.md` to reference NestJS 12 (`^12.0.1`) instead of NestJS 11.
- Update `nestjs-project/AGENTS.md` to replace Jest, ESLint, and `noImplicitAny off` references with Vitest 4 (`fileParallelism: false`, `vitest.config.ts`, `vitest.config.e2e.ts`), `oxlint`, `strict: true`, `nestjs-project/.env`, and the `migration:*` and `seed` commands, removing stale `.agents/rules/nestjs-testing.md` references.
- Update `.agents/skills/testing-guide-nestjs-project/SKILL.md` to reference NestJS 12 + Vitest 4 instead of NestJS 11 + Jest 30 + ts-jest 29.

**Dependencies:** SI-01.6

**Acceptance criteria:**

- Root `AGENTS.md`, `nestjs-project/AGENTS.md`, and `.agents/skills/testing-guide-nestjs-project/SKILL.md` contain no stale references to Jest, `ts-jest`, ESLint, or NestJS 11 and accurately document the active `vitest`, `oxlint`, `migration:*`, and `seed` workflows.

---

## Technical Specifications

### API Contracts

#### GET /health (SI-01.7)

**Request headers:**

- None (public endpoint)

**Response 200:**

- status: `"ok"`
- info: `{ database: { status: "up" } }`
- error: `{}`
- details: `{ database: { status: "up" } }`

**Error responses:**

- 503 Service Unavailable: returned by `@nestjs/terminus` when the PostgreSQL `pingCheck('database')` fails or exceeds the 1-second timeout (`{ status: "error", info: {}, error: { database: { status: "down", ... } }, details: { database: { status: "down", ... } } }`)

---

### Authorization Matrix

| Endpoint    | Public | Authenticated | Role |
| ----------- | ------ | ------------- | ---- |
| GET /health | ✓      |               |      |
| GET /       | ✓      |               |      |

---

## Dependency Map

```text
SI-01.1 (no deps)
└── SI-01.2
    └── SI-01.3
        └── SI-01.4
            ├── SI-01.5
            └── SI-01.6
                ├── SI-01.7 (depends on SI-01.4, SI-01.6)
                └── SI-01.8
```

## Deliverables

- [ ] `nestjs-project/compose.yaml`, `nestjs-project/.env.example`, `nestjs-project/.env`, and `nestjs-project/docker/postgres/init-test-db.sql` configured with `streamtube` and `streamtube_test` databases
- [ ] Root `.gitignore` updated for backend artifacts (`dist/`, `coverage/`, `.env`)
- [ ] `@nestjs/config`, `zod`, `@nestjs/typeorm`, `typeorm`, `pg`, and `@nestjs/terminus` installed and configured in `nestjs-project/`
- [ ] TypeORM CLI `DataSource`, `SnakeNamingStrategy`, `migrations` scripts, and `seeds` runner functional (without entity tables yet)
- [ ] `GET /health` endpoint verifying PostgreSQL connectivity
- [ ] `AGENTS.md` (root and `nestjs-project/`) and `.agents/skills/testing-guide-nestjs-project/SKILL.md` aligned with NestJS 12, Vitest 4, and oxlint
- [ ] All SI unit and integration tests pass (`docker compose exec nestjs-api npm test`)
- [ ] E2E tests pass (`docker compose exec nestjs-api npm run test:e2e`)
- [ ] Type/compilation check passes (`docker compose exec nestjs-api npx tsc --noEmit`)
- [ ] Lint passes (`docker compose exec nestjs-api npm run lint`)
- [ ] Project builds successfully (`docker compose exec nestjs-api npm run build`)
