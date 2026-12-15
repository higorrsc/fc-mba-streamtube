# Phase 02 — Cadastro, Login e Gerenciamento de Conta (Backend) — Progress

**Status:** completed
**SIs:** 10/10 completed

### SI-02.1 — Auth, Mailer, Validation, Security & OpenAPI Dependencies

- **Status:** completed
- **Tests:** no tests
- **Observations:** Installed `nodemailer@^8.0.5` and `@types/nodemailer@^7.0.0` (instead of `^6.10.0` / `^6.4.17`) and `handlebars@^4.7.10` to satisfy `@nestjs-modules/mailer@^4.0.0` peer dependencies (`nodemailer@>=8.0.5`, `handlebars@>=4.7.10`). `npx tsc --noEmit` and `npm run build` pass with exit code 0.

### SI-02.2 — Environment Config, Mailpit Compose & App Bootstrap Infrastructure

- **Status:** completed
- **Tests:** `src/config/env.validation.spec.ts` (13 passed), `src/app.module.spec.ts` (1 passed) — 14/14 passed
- **Observations:** Changed `ConfigModule.forRoot` from `validationSchema` to `validate: (config) => validationSchema.parse(config)` so Zod actually executes validation on startup.

### SI-02.3 — Common Domain Exceptions, `DomainExceptionFilter` & CSRF JSON Middleware

- **Status:** completed
- **Tests:** `src/common/filters/domain-exception.filter.spec.ts` (5 passed), `test/common-security.e2e-spec.ts` (5 passed) — 10/10 passed
- **Observations:** none

### SI-02.4 — Database Entities (`User`, `Channel`, `UserToken`, `RefreshToken`) & Auth Migration

- **Status:** completed
- **Tests:** `src/users/entities/user.entity.integration-spec.ts` (3 passed), `src/channels/entities/channel.entity.integration-spec.ts` (3 passed), `src/auth/entities/user-token.entity.integration-spec.ts` (3 passed), `src/auth/entities/refresh-token.entity.integration-spec.ts` (3 passed) — 12/12 passed
- **Observations:** Note for future verification: `src/database/data-source.integration-spec.ts` uses `dataSource.options` globs (`*.entity.ts`, `migrations/*.ts`) which may hit Node ESM decorator syntax error in Vitest now that entities/migrations exist; entity integration tests pass explicit entity/migration classes.

### SI-02.5 — Transactional Mail Module, Templates & Async Event Listeners

- **Status:** completed
- **Tests:** `src/mail/mail.module.spec.ts` (1 passed), `src/mail/listeners/auth-mail.listener.spec.ts` (4 passed), `src/mail/mail.service.integration-spec.ts` (2 passed) — 7/7 passed
- **Observations:** none

### SI-02.6 — Users & Channels Domain Services (`UsersService`, `ChannelsService`)

- **Status:** completed
- **Tests:** `src/users/users.module.spec.ts` (1 passed), `src/users/users.service.integration-spec.ts` (4 passed), `src/channels/channels.module.spec.ts` (1 passed), `src/channels/channels.service.spec.ts` (6 passed), `src/channels/channels.service.integration-spec.ts` (1 passed) — 13/13 passed
- **Observations:** none

### SI-02.7 — Global JWT Guard, Passport Cookie Strategy, `@Public()` & `GET /auth/me`

- **Status:** completed
- **Tests:** `src/auth/auth.module.spec.ts` (1 passed), `test/auth-guard.e2e-spec.ts` (5 passed) — 6/6 passed
- **Observations:** Added `TypeOrmModule.forFeature([UserToken, RefreshToken])` in `AuthModule` so `autoLoadEntities` resolves `User` inverse relations, and updated `1796394434946-CreateAuthTables.ts` to use `import type` for `MigrationInterface`/`QueryRunner` (required by Node native ESM loader during E2E runs).

### SI-02.8 — Password Hashing, User Token Service & Registration / Confirmation Flows

- **Status:** completed
- **Tests:** `src/auth/services/user-tokens.service.integration-spec.ts` (3 passed), `src/auth/services/auth-registration.service.spec.ts` (6 passed), `src/auth/services/auth-registration.service.integration-spec.ts` (2 passed), `test/auth-registration.e2e-spec.ts` (3 passed) — 14/14 passed
- **Observations:** none

### SI-02.9 — Login, Sliding Refresh Token Rotation, Reuse Detection & Logout

- **Status:** completed
- **Tests:** `src/auth/services/refresh-tokens.service.integration-spec.ts` (3 passed), `src/auth/services/auth-session.service.spec.ts` (5 passed), `test/auth-session.e2e-spec.ts` (3 passed) — 11/11 passed
- **Observations:** none

### SI-02.10 — Password Reset Flow (`POST /auth/password-resets` & `POST /auth/password-resets/confirm`)

- **Status:** completed
- **Tests:** `src/auth/services/auth-password-reset.service.spec.ts` (4 passed), `src/auth/services/auth-password-reset.service.integration-spec.ts` (1 passed), `test/auth-password-reset.e2e-spec.ts` (1 passed) — 6/6 passed
- **Observations:** none
