---
libs:
  "zod":
    version: "^3.25.76"
    context7_id: "/colinhacks/zod"
    fetched_at: "2026-12-09T09:55:00-03:00"
  "@nestjs/config":
    version: "^12.1.1"
    context7_id: "/nestjs/nest"
    fetched_at: "2026-12-09T09:55:00-03:00"
  "typeorm":
    version: "^0.3.31"
    context7_id: "/typeorm/typeorm"
    fetched_at: "2026-12-09T09:55:00-03:00"
  "vitest":
    version: "^4.1.2"
    context7_id: "/vitest-dev/vitest"
    fetched_at: "2026-12-09T09:55:00-03:00"
  "@nestjs/terminus":
    version: "^12.2.0"
    context7_id: "/nestjs/terminus"
    fetched_at: "2026-12-09T09:55:00-03:00"
sources_mtime:
  docs/decisions/technical-decisions-project-foundation.md: "2026-12-09 09:44:32.378746748 -0300"
---

# phase-01-project-foundation — Library References

### zod

- Standard Schema compatible (`z.object`, `z.coerce.number()` for env ports).
- Used with `ConfigModule.forRoot({ validate: (config) => validationSchema.parse(config) })` for fail-fast boot validation.

### @nestjs/config

- `ConfigModule.forRoot({ isGlobal: true, ... })` + `registerAs('database', ...)` typed namespaces.
- Injected via `ConfigService` / typed config injection (`@Inject(databaseConfig.KEY)`).

### typeorm

- `TypeOrmModule.forRootAsync` with `type: 'postgres'`, `synchronize: false`, `migrationsRun: true`, `autoLoadEntities: true`, and `SnakeNamingStrategy` extending `DefaultNamingStrategy`.
- Standalone CLI `DataSource` in `src/database/data-source.ts` executed via `typeorm-ts-node-esm`.

### vitest

- Multi-project config in `vitest.config.ts`: unit (`**/*.spec.ts`, parallel) and integration (`**/*.integration-spec.ts`, `fileParallelism: false`).
- Dedicated E2E config in `vitest.config.e2e.ts` (`fileParallelism: false`, `DB_NAME=streamtube_test`).

### @nestjs/terminus

- `TerminusModule` + `HealthCheckService.check([() => this.db.pingCheck('database')])` with `TypeOrmHealthIndicator`.
- Exposes `GET /health` decorated with `@HealthCheck()`, returning `200` on healthy DB and `503` on failure/timeout.
