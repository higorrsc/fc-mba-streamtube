---
kind: phase
name: phase-02-auth-backend
test_specs_aware: true
sources_mtime:
  docs/phases/phase-02-auth-backend/context.md: "2026-12-09 09:53:35.441348414 -0300"
  docs/phases/phase-02-auth-backend/library-refs.md: "2026-12-09 09:53:35.453348411 -0300"
  docs/decisions/technical-decisions-auth-backend.md: "2026-12-09 09:45:39.181454355 -0300"
---

# Phase 02 — Cadastro, Login e Gerenciamento de Conta (Backend)

## Objective

Implementar o backend completo de autenticação, usuários, canais e e-mail transacional em `nestjs-project/` — cobrindo envio assíncrono via SMTP/Mailpit, cadastro atômico com criação automática do canal, confirmação de conta, sessão via cookies `httpOnly` (access JWT + refresh rotacionado), logout, recuperação de senha, envelope padrão de erros e documentação OpenAPI.

---

## Step Implementations

### SI-02.1 — Auth, Mailer, Validation, Security & OpenAPI Dependencies

**Description:** Installs the NestJS 12-compatible authentication, password hashing, transactional email, rate limiting, event emitter, DTO validation, cookie parsing, and Swagger/OpenAPI packages, and configures build assets and the Swagger CLI plugin in `nest-cli.json`.

**Technical actions:**

- Install runtime dependencies inside `nestjs-api`: `@nestjs/jwt@^12.0.5`, `@nestjs/passport@^12.0.2`, `passport@^0.7.0`, `passport-jwt@^4.0.1`, `@nestjs/throttler@^6.5.0`, `@nestjs/event-emitter@^12.0.3`, `@nestjs-modules/mailer@^4.0.0`, `nodemailer@^6.10.0`, `handlebars@^4.7.8`, `argon2@^0.45.2`, `class-validator@^0.15.1`, `class-transformer@^0.5.1`, `cookie-parser@^1.4.7`, and `@nestjs/swagger@^12.1.3`.
- Install dev dependencies inside `nestjs-api`: `@types/passport-jwt@^4.0.1`, `@types/cookie-parser@^1.4.8`, and `@types/nodemailer@^6.4.17`.
- Update `nestjs-project/nest-cli.json` under `compilerOptions` to copy `**/*.hbs` assets (`watchAssets: true`) and register the `@nestjs/swagger` plugin (`classValidatorShim: true`, `introspectComments: true`, `esmCompatible: true`).

**Dependencies:** None

**Acceptance criteria:**

- `npx tsc --noEmit` and `npm run build` inside `nestjs-api` exit with code 0 with no peer dependency conflicts.
- Running `npm run build` copies `.hbs` assets into `dist/` when present in `src/`.

---

### SI-02.2 — Environment Config, Mailpit Compose & App Bootstrap Infrastructure

**Description:** Adds the `mailpit` SMTP capture service to Docker Compose, validates all auth, mail, cookie, CORS, and throttling environment variables with Zod, and wires global `ValidationPipe`, `cookie-parser`, CORS, Swagger, `EventEmitterModule`, and `ThrottlerModule`.

**Technical actions:**

- Add the `mailpit` service (`axllent/mailpit`, ports `1025:1025` SMTP and `8025:8025` UI/API) to `nestjs-project/compose.yaml`, and add `JWT_ACCESS_SECRET`, `JWT_ACCESS_TTL`, `REFRESH_TOKEN_TTL_DAYS`, `EMAIL_CONFIRMATION_TTL_HOURS`, `PASSWORD_RESET_TTL_HOURS`, `COOKIE_SECURE`, `FRONTEND_URL`, `MAIL_HOST=mailpit`, `MAIL_PORT=1025`, `MAIL_USER`, `MAIL_PASS`, `MAIL_FROM`, `THROTTLE_ENABLED`, `THROTTLE_TTL_MS`, and `THROTTLE_LIMIT` to `.env.example`, `.env`, and `.env.test` (quoting `MAIL_FROM` or keeping bare address per `AGENTS.md`).
- Extend `src/config/env.validation.ts` and create typed namespaces `src/config/auth.config.ts` and `src/config/mail.config.ts` via `registerAs()`, registering them in `ConfigModule.forRoot()`.
- Register `EventEmitterModule.forRoot()` and `ThrottlerModule.forRootAsync()` (default `60` req / `60000` ms, skipped when `THROTTLE_ENABLED=false`) in `AppModule`.
- Update `src/main.ts` to enable `cookieParser()`, `app.enableCors({ origin: frontendUrl, credentials: true })`, global `ValidationPipe({ whitelist: true, transform: true })`, and `SwaggerModule.setup('docs', ...)` using `DocumentBuilder().addCookieAuth('access_token')`.

**Tests:**

| File                                | Layer | Verifies                                                                                          |
| ----------------------------------- | ----- | ------------------------------------------------------------------------------------------------- |
| `src/config/env.validation.spec.ts` | Unit  | Auth, mail, cookie, and throttle env vars validate with defaults and reject missing/invalid keys  |
| `src/app.module.spec.ts`            | Unit  | `AppModule` compiles with `authConfig`, `mailConfig`, `EventEmitterModule`, and `ThrottlerModule` |

**Dependencies:** SI-02.1

**Acceptance criteria:**

- Starting Docker Compose brings up `mailpit` accepting SMTP on port `1025` and serving its HTTP API/UI on port `8025`.
- Booting `nestjs-api` without `JWT_ACCESS_SECRET`, `FRONTEND_URL`, or `MAIL_HOST` aborts startup with a Zod validation error.
- `GET /docs-json` returns the OpenAPI document with cookie security scheme `access_token`, and CORS responses include `Access-Control-Allow-Credentials: true` for `FRONTEND_URL`.

---

### SI-02.3 — Common Domain Exceptions, `DomainExceptionFilter` & CSRF JSON Middleware

**Description:** Implements the base domain exception hierarchy, the global `DomainExceptionFilter` mapping domain, validation, and unknown errors to the standard `ApiErrorEnvelope`, and the middleware requiring `Content-Type: application/json` on `/auth/*` state-changing requests.

**Technical actions:**

- Create `src/common/exceptions/domain.exception.ts` and auth/user domain exception subclasses carrying stable `SCREAMING_SNAKE_CASE` error codes and HTTP status mappings, plus `src/common/openapi/api-error-envelope.dto.ts` (`statusCode`, `error`, `message`).
- Implement `DomainExceptionFilter` in `src/common/filters/domain-exception.filter.ts` handling `DomainException`, Nest `HttpException` (mapping `ValidationPipe` 400 responses to `error: 'VALIDATION_ERROR'` and `ThrottlerException` 429 to `RATE_LIMIT_EXCEEDED`), and fallback 500s (`error: 'INTERNAL_SERVER_ERROR'`, `message: 'Internal server error'`), registering it via `APP_FILTER` in `AppModule`.
- Implement `RequireJsonContentTypeMiddleware` in `src/common/middleware/require-json-content-type.middleware.ts` verifying `req.is('application/json')` on `POST`/`PUT`/`PATCH`/`DELETE` requests under `/auth/*` (including bodyless `/auth/refresh` and `/auth/logout`), throwing `CsrfContentTypeRequiredException` (`415`) on mismatch.

**Tests:**

| File                                                 | Layer | Verifies                                                                                        |
| ---------------------------------------------------- | ----- | ----------------------------------------------------------------------------------------------- |
| `src/common/filters/domain-exception.filter.spec.ts` | Unit  | Maps domain exceptions, validation 400s, throttler 429s, and unknown 500s to `ApiErrorEnvelope` |
| `test/common-security.e2e-spec.ts`                   | E2E   | Global filter formats 400/500 envelopes and rejects non-JSON `/auth/*` mutations with 415       |

**Dependencies:** SI-02.2

**Acceptance criteria:**

- Any request with an invalid DTO body returns `400` with `{ statusCode: 400, error: "VALIDATION_ERROR", message: [...] }`.
- Any unhandled exception returns `500` with `{ statusCode: 500, error: "INTERNAL_SERVER_ERROR", message: "Internal server error" }` without leaking stack traces or database details.
- Any `POST /auth/*` request without `Content-Type: application/json` (e.g., `application/x-www-form-urlencoded` or `text/plain`) returns `415` with `CSRF_CONTENT_TYPE_REQUIRED`.

---

### SI-02.4 — Database Entities (`User`, `Channel`, `UserToken`, `RefreshToken`) & Auth Migration

**Description:** Defines the TypeORM entities for users, channels, single-use user tokens, and refresh token families, and generates the corresponding PostgreSQL migration.

**Technical actions:**

- Create `User` entity (`src/users/entities/user.entity.ts`, table `users`) with `id` (uuid PK), `email` (`varchar(255)`, unique), `passwordHash` (`varchar(255)`, `select: false`), `isConfirmed` (`boolean`, default `false`), `createdAt`, `updatedAt`, and 1:1 relation to `Channel`.
- Create `Channel` entity (`src/channels/entities/channel.entity.ts`, table `channels`) with `id` (uuid PK), `userId` (`uuid`, unique FK → `users.id` with `onDelete: 'CASCADE'`), `handle` (`varchar(50)`, unique), `name` (`varchar(100)`), `createdAt`, `updatedAt`.
- Create `UserToken` entity (`src/auth/entities/user-token.entity.ts`, table `user_tokens`) with `id` (uuid PK), `userId` (`uuid`, FK → `users.id`, `onDelete: 'CASCADE'`), `purpose` (`enum: ['email_confirmation', 'password_reset']`), `tokenHash` (`varchar(64)`, unique), `expiresAt` (`timestamptz`), `usedAt` (`timestamptz`, nullable), `createdAt`, and composite index on `(userId, purpose)`.
- Create `RefreshToken` entity (`src/auth/entities/refresh-token.entity.ts`, table `refresh_tokens`) with `id` (uuid PK), `userId` (`uuid`, FK → `users.id`, `onDelete: 'CASCADE'`), `familyId` (`uuid`, indexed), `tokenHash` (`varchar(64)`, unique), `expiresAt` (`timestamptz`), `revokedAt` (`timestamptz`, nullable), `createdAt`.
- Generate the TypeORM migration via `npm run migration:generate` in `src/database/migrations/` covering all four tables, unique constraints, indexes, and foreign keys.

**Tests:**

| File                                                         | Layer       | Verifies                                                                                         |
| ------------------------------------------------------------ | ----------- | ------------------------------------------------------------------------------------------------ |
| `src/users/entities/user.entity.integration-spec.ts`         | Integration | Enforces unique `email`, defaults `isConfirmed=false`, excludes `passwordHash` (`select: false`) |
| `src/channels/entities/channel.entity.integration-spec.ts`   | Integration | Enforces unique `handle`, unique 1:1 `userId` FK, and cascade delete on user removal             |
| `src/auth/entities/user-token.entity.integration-spec.ts`    | Integration | Enforces unique `tokenHash`, valid `purpose` enum values, and cascade delete on user removal     |
| `src/auth/entities/refresh-token.entity.integration-spec.ts` | Integration | Enforces unique `tokenHash`, non-null `familyId`/`expiresAt`, and cascade delete on user removal |

**Dependencies:** SI-02.2

**Acceptance criteria:**

- Running `npm run migration:run` inside `nestjs-api` applies the migration cleanly and creates `users`, `channels`, `user_tokens`, and `refresh_tokens` in PostgreSQL.
- Inserting a duplicate `email` in `users`, duplicate `handle` or `user_id` in `channels`, or duplicate `token_hash` in `user_tokens`/`refresh_tokens` fails with a PostgreSQL unique constraint violation.
- Querying `users` without explicitly selecting `passwordHash` omits `passwordHash` from the returned entity.

---

### SI-02.5 — Transactional Mail Module, Templates & Async Event Listeners

**Description:** Implements `MailModule`, Handlebars templates for account confirmation and password reset links pointing to `FRONTEND_URL`, and asynchronous `@OnEvent` listeners dispatching emails via SMTP (Mailpit in dev/test).

**Technical actions:**

- Create `src/mail/mail.module.ts` importing `MailerModule.forRootAsync()` configured from `mailConfig` (`MAIL_HOST`, `MAIL_PORT`, `MAIL_USER`, `MAIL_PASS`, `MAIL_FROM`) and `HandlebarsAdapter` pointing to `join(import.meta.dirname, 'templates')` with `strict: true`.
- Create `src/mail/templates/email-confirmation.hbs` and `src/mail/templates/password-reset.hbs` rendering the recipient handle/email and activation/reset URLs (`${FRONTEND_URL}/confirm-account?token=...` and `${FRONTEND_URL}/reset-password?token=...`).
- Create `src/mail/mail.service.ts` exposing `sendAccountConfirmation(to, token)` and `sendPasswordReset(to, token)`, and `src/mail/listeners/auth-mail.listener.ts` with `@OnEvent('user.registered', { async: true })`, `@OnEvent('auth.confirmation-resend.requested', { async: true })`, and `@OnEvent('auth.password-reset.requested', { async: true })` logging SMTP failures via Nest `Logger` without rethrowing.
- Register `MailModule` in `AppModule`.

**Tests:**

| File                                            | Layer       | Verifies                                                                                         |
| ----------------------------------------------- | ----------- | ------------------------------------------------------------------------------------------------ |
| `src/mail/mail.module.spec.ts`                  | Unit        | `MailModule` compiles with `MailerModule.forRootAsync()` and `mailConfig`                        |
| `src/mail/listeners/auth-mail.listener.spec.ts` | Unit        | Dispatches confirmation/reset mail calls on events and catches/logs SMTP errors without throwing |
| `src/mail/mail.service.integration-spec.ts`     | Integration | Sends real rendered `.hbs` emails to Mailpit over SMTP and verifies links via Mailpit HTTP API   |

**Dependencies:** SI-02.2

**Acceptance criteria:**

- Triggering `sendAccountConfirmation` delivers an email to Mailpit addressed to the target email containing a link formatted as `${FRONTEND_URL}/confirm-account?token=<token>`.
- Triggering `sendPasswordReset` delivers an email to Mailpit addressed to the target email containing a link formatted as `${FRONTEND_URL}/reset-password?token=<token>`.
- Emitting `user.registered` when the SMTP transport fails logs the error without crashing the application process.

---

### SI-02.6 — Users & Channels Domain Services (`UsersService`, `ChannelsService`)

**Description:** Implements `UsersModule` and `ChannelsModule` with transaction-aware repository methods (`EntityManager` parameter), email normalization, duplicate-email detection, and TD-09 email-prefix channel handle derivation with collision retries.

**Technical actions:**

- Create `src/users/users.module.ts` and `src/users/users.service.ts` providing `create(data, manager?)` (normalizes `email` via `trim().toLowerCase()`, catches PostgreSQL `23505` on `users.email` to throw `EmailAlreadyExistsException`), `findByEmail(email, includePassword?)`, `findByIdWithChannel(id)`, `markConfirmed(id, manager?)`, and `updatePassword(id, passwordHash, manager?)`.
- Create `src/channels/channels.module.ts` and `src/channels/channels.service.ts` providing `createForUser(userId, email, manager?)` implementing TD-09 handle derivation: strip `+tag`, NFD normalize & strip diacritics, lowercase, keep `[a-z0-9._-]`, collapse consecutive separators and trim leading/trailing `.`/`_`/`-`, apply `user-<6-char base36>` fallback if length `< 3` or reserved word (`admin`, `api`, `auth`, `health`), and truncate base to 43 chars (`VARCHAR(50)`).
- In `ChannelsService.createForUser()`, wrap savepoint/insert in a retry loop (max 5 attempts) appending `-<6-char base36>` when catching PostgreSQL `23505` specifically on the `channels.handle` unique constraint.
- Export `UsersService` and `ChannelsService` from their modules and register both modules in `AppModule`.

**Tests:**

| File                                                | Layer       | Verifies                                                                                                |
| --------------------------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------- |
| `src/users/users.module.spec.ts`                    | Unit        | `UsersModule` compiles with `TypeOrmModule.forFeature([User])`                                          |
| `src/users/users.service.integration-spec.ts`       | Integration | Email normalization, duplicate `23505` → `EmailAlreadyExistsException`, `findByIdWithChannel`, updates  |
| `src/channels/channels.module.spec.ts`              | Unit        | `ChannelsModule` compiles with `TypeOrmModule.forFeature([Channel])`                                    |
| `src/channels/channels.service.spec.ts`             | Unit        | Handle normalization (`+tag`, NFD diacritics, symbols, truncation, fallback, reserved words, retry cap) |
| `src/channels/channels.service.integration-spec.ts` | Integration | Persists channel with clean handle on first use and generates unique `-xxxxxx` suffix on DB collision   |

**Dependencies:** SI-02.3, SI-02.4

**Acceptance criteria:**

- Creating a user normalizes `email` to lowercase trimmed form and throws `EmailAlreadyExistsException` (`409`) if the normalized email already exists.
- Creating a channel from `João.Silva+spam@gmail.com` produces `handle = "joao.silva"` and `name = "joao.silva"` when available; a second user with prefix `joao.silva` receives `joao.silva-<6-char base36>`.
- Creating a channel from `+tag@example.com`, `!!!@example.com`, or `admin@example.com` falls back to `user-<6-char base36>` without violating `VARCHAR(50)` or unique constraints.

---

### SI-02.7 — Global JWT Guard, Passport Cookie Strategy, `@Public()` & `GET /auth/me`

**Description:** Configures Passport JWT authentication extracting the access token from the `access_token` `httpOnly` cookie, registers `JwtAuthGuard` and `ThrottlerGuard` globally via `APP_GUARD`, marks public Phase 01 routes with `@Public()`, and exposes `GET /auth/me`.

**Technical actions:**

- Create `src/auth/auth.constants.ts` defining `AUTH_COOKIES` (`ACCESS_TOKEN`, `REFRESH_TOKEN`), cookie paths (`/` and `/auth`), token TTL constants, and `IS_PUBLIC_KEY` metadata key.
- Create `src/auth/decorators/public.decorator.ts` (`@Public()`) and `src/auth/decorators/current-user.decorator.ts` (`@CurrentUser()`), plus `src/auth/strategies/jwt.strategy.ts` extracting the JWT from `req.cookies?.[AUTH_COOKIES.ACCESS_TOKEN]` and returning `{ userId: payload.sub, email: payload.email }`.
- Create `src/auth/guards/jwt-auth.guard.ts` extending `AuthGuard('jwt')` to honor `@Public()` via `Reflector.getAllAndOverride()`, and create `src/auth/auth.module.ts` importing `UsersModule`, `ChannelsModule`, `PassportModule`, and `JwtModule.registerAsync()` (`15m` access TTL from `authConfig`).
- Register `JwtAuthGuard` and `ThrottlerGuard` as `APP_GUARD` providers in `AppModule`, and add `@Public()` to `AppController.getHello()` and `HealthController.check()`.
- Create `src/auth/auth.controller.ts` (`@ApiTags('auth')`) exposing `GET /auth/me` (`@ApiBearerAuth` / cookie auth) returning `{ id, email, channel: { id, handle, name } }` via `UsersService.findByIdWithChannel()`.

**Tests:**

| File                           | Layer | Verifies                                                                                                              |
| ------------------------------ | ----- | --------------------------------------------------------------------------------------------------------------------- |
| `src/auth/auth.module.spec.ts` | Unit  | `AuthModule` compiles with `JwtModule.registerAsync()`, `PassportModule`, `UsersModule`, `ChannelsModule`             |
| `test/auth-guard.e2e-spec.ts`  | E2E   | Public `GET /` & `GET /health` stay open; `GET /auth/me` returns 401 without/expired cookie and 200 with valid cookie |

**Dependencies:** SI-02.6

**Acceptance criteria:**

- `GET /` and `GET /health` remain accessible without authentication cookies (`200`).
- `GET /auth/me` without an `access_token` cookie, with an invalid signature, or with an expired JWT returns `401`.
- `GET /auth/me` with a valid `access_token` `httpOnly` cookie returns `200` with `{ id, email, channel: { id, handle, name } }`.

---

### SI-02.8 — Password Hashing, User Token Service & Registration / Confirmation Flows

**Description:** Implements `argon2id` password hashing, single-use opaque token management in `user_tokens`, atomic registration (`User` + `Channel` + confirmation token) with post-commit event emission, account confirmation, and confirmation email resend.

**Technical actions:**

- Create `src/auth/services/password.service.ts` wrapping `argon2.hash(pw, { type: argon2.argon2id })`, `argon2.verify()`, and `argon2.needsRehash()`.
- Create `src/auth/services/user-tokens.service.ts` generating `randomBytes(32).toString('base64url')` raw tokens, persisting SHA-256 hashes in `user_tokens` (invalidating prior unused tokens of the same `(userId, purpose)`), and atomically consuming tokens via `UPDATE ... WHERE token_hash = $1 AND purpose = $2 AND used_at IS NULL AND expires_at > NOW()`.
- Create `src/auth/services/auth-registration.service.ts` implementing `register(email, password)` inside `dataSource.transaction()` (`UsersService.create` → `ChannelsService.createForUser` → `UserTokensService.createToken('email_confirmation', 24h)`), emitting `user.registered` only after transaction commit; plus `confirmAccount(token)` (atomic consume + `UsersService.markConfirmed`, throwing `InvalidConfirmationTokenException` or `EmailAlreadyConfirmedException`) and `resendConfirmation(email)` (only acts if user exists and `!isConfirmed`, emitting `auth.confirmation-resend.requested`).
- Create `RegisterDto`, `ConfirmAccountDto`, `ResendConfirmationDto`, and `AuthUserResponseDto` in `src/auth/dto/` (password 8–128 chars, no trim) and expose `@Public()` `POST /auth/register` (`201`, `@Throttle` `5/60s`), `POST /auth/confirmations` (`204`, `@Throttle` `10/60s`), and `POST /auth/confirmations/resend` (`204`, `@Throttle` `3/60s`) on `AuthController` with OpenAPI decorators.

**Tests:**

| File                                                              | Layer       | Verifies                                                                                                    |
| ----------------------------------------------------------------- | ----------- | ----------------------------------------------------------------------------------------------------------- |
| `src/auth/services/user-tokens.service.integration-spec.ts`       | Integration | SHA-256 hashing, invalidating prior tokens on reissue, and atomic single-use / expiration checks            |
| `src/auth/services/auth-registration.service.spec.ts`             | Unit        | Registration, confirmation, and resend branching with mocked collaborators and `EventEmitter2`              |
| `src/auth/services/auth-registration.service.integration-spec.ts` | Integration | Transaction atomicity across `users`, `channels`, and `user_tokens` and rollback on failure                 |
| `test/auth-registration.e2e-spec.ts`                              | E2E         | `POST /auth/register` (201/409/400), Mailpit link extraction, `confirmations` (204/400/409), `resend` (204) |

**Dependencies:** SI-02.5, SI-02.7

**Acceptance criteria:**

- `POST /auth/register` with valid `{ email, password }` returns `201` with `{ id, email, channel: { id, handle, name } }`, persists the user and auto-created channel atomically, and delivers a confirmation email to Mailpit containing `${FRONTEND_URL}/confirm-account?token=...`.
- `POST /auth/register` with an already-registered email (including case variants) returns `409` with `EMAIL_ALREADY_EXISTS`; if channel creation fails inside the transaction, no user row is persisted.
- `POST /auth/confirmations` with a valid confirmation token returns `204` with no body and activates the account (`isConfirmed = true`).
- `POST /auth/confirmations` with an invalid, expired, or already-used token returns `400` with `INVALID_CONFIRMATION_TOKEN` (or `409` with `EMAIL_ALREADY_CONFIRMED` if the account is already confirmed).
- `POST /auth/confirmations/resend` always returns `204` with no body regardless of whether the email exists or is already confirmed; for an unconfirmed existing account, a new confirmation email is delivered and the previous token becomes unusable.

---

### SI-02.9 — Login, Sliding Refresh Token Rotation, Reuse Detection & Logout

**Description:** Implements `RefreshTokensService` (SHA-256 hashed refresh token families with atomic rotation and RFC 9700 reuse detection) and the `POST /auth/login`, `POST /auth/refresh`, and `POST /auth/logout` endpoints with `httpOnly` cookie management.

**Technical actions:**

- Create `src/auth/services/refresh-tokens.service.ts` providing `issueFamily(userId, manager?)` (`randomBytes(32)` base64url + SHA-256 hash, `7d` expiry, new `familyId` UUID), atomic `rotateToken(rawToken)` (detects already-revoked token → revokes entire `familyId` and throws `TokenReuseDetectedException`; missing/expired → throws `InvalidRefreshTokenException`; valid → atomically sets `revokedAt` and creates successor with same `familyId` and `expiresAt = now + 7d`), `revokeFamilyByToken(rawToken)`, and `revokeAllForUser(userId, manager?)`.
- Create `src/auth/services/auth-session.service.ts` implementing `login(email, password)` (verifies `argon2.verify` before checking `isConfirmed`, upgrades hash via `needsRehash` if needed, signs access JWT `15m` + issues refresh family), `refresh(rawRefreshToken)` (rotates refresh token + signs new access JWT), and `logout(rawRefreshToken)` (revokes family when token present).
- Create `LoginDto` in `src/auth/dto/login.dto.ts` and cookie helper setting `access_token` (`Path=/`, `HttpOnly`, `SameSite=Lax`, conditional `Secure`) and `refresh_token` (`Path=/auth`, `HttpOnly`, `SameSite=Lax`, conditional `Secure`).
- Expose `@Public()` `POST /auth/login` (`200`, sets cookies, returns `{ id, email, channel }`, `@Throttle` `5/60s`), `@Public()` `POST /auth/refresh` (`204`, rotates cookies, clears cookies on `401`, `@Throttle` `20/60s`), and `@Public()` `POST /auth/logout` (`204`, revokes family + clears cookies) on `AuthController`.

**Tests:**

| File                                                           | Layer       | Verifies                                                                                                |
| -------------------------------------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------- |
| `src/auth/services/refresh-tokens.service.integration-spec.ts` | Integration | Family issuance, atomic sliding rotation, concurrent/reuse family revocation, and `revokeAllForUser`    |
| `src/auth/services/auth-session.service.spec.ts`               | Unit        | Login credential/confirmation ordering, `needsRehash`, real `JwtModule` signing, refresh, logout        |
| `test/auth-session.e2e-spec.ts`                                | E2E         | Login (`200`/`401`/`403`), refresh rotation & reuse (`204`/`401`), logout (`204`), and `429` throttling |

**Dependencies:** SI-02.8

**Acceptance criteria:**

- `POST /auth/login` with valid credentials of a confirmed user returns `200` with `{ id, email, channel }` and sets `HttpOnly; SameSite=Lax` cookies `access_token` (`Path=/`) and `refresh_token` (`Path=/auth`).
- `POST /auth/login` with a non-existent email or wrong password returns `401` with `INVALID_CREDENTIALS` (identical status and error code so email existence is not leaked); valid credentials for an unconfirmed user return `403` with `ACCOUNT_NOT_CONFIRMED`.
- `POST /auth/refresh` with a valid `refresh_token` cookie returns `204` with no body and sets newly rotated `access_token` and `refresh_token` cookies with a sliding `7d` expiration.
- `POST /auth/refresh` with an already-used refresh token returns `401` with `TOKEN_REUSE_DETECTED`, revokes all tokens in that `familyId`, and clears both auth cookies; missing/expired refresh tokens return `401` with `INVALID_REFRESH_TOKEN` and clear both cookies.
- `POST /auth/logout` returns `204` with no body, revokes the session family identified by the `refresh_token` cookie (even if `access_token` is expired), and clears both `access_token` and `refresh_token` cookies.

---

### SI-02.10 — Password Reset Flow (`POST /auth/password-resets` & `POST /auth/password-resets/confirm`)

**Description:** Implements security-neutral password reset requests (sending reset links only for confirmed accounts) and atomic password reset confirmation that updates the `argon2id` password hash and revokes all active refresh token families.

**Technical actions:**

- Create `src/auth/services/auth-password-reset.service.ts` implementing `requestPasswordReset(email)` (looks up user by normalized email; only when user exists and `isConfirmed === true`, invalidates prior `password_reset` tokens, creates a `1h` token in `user_tokens`, and emits `auth.password-reset.requested` after persistence).
- Implement `confirmPasswordReset(token, newPassword)` in `AuthPasswordResetService` inside `dataSource.transaction()`: atomically consume `password_reset` token (else throw `InvalidResetTokenException`), hash `newPassword` via `PasswordService` (`argon2id`), update `user.passwordHash`, and call `RefreshTokensService.revokeAllForUser(userId, manager)`.
- Create `RequestPasswordResetDto` and `ConfirmPasswordResetDto` in `src/auth/dto/` (enforcing 8–128 char password rule, no trim) and expose `@Public()` `POST /auth/password-resets` (`204`, `@Throttle` `3/60s`) and `@Public()` `POST /auth/password-resets/confirm` (`204`, `@Throttle` `5/60s`) on `AuthController` with OpenAPI decorators.

**Tests:**

| File                                                                | Layer       | Verifies                                                                                                           |
| ------------------------------------------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------ |
| `src/auth/services/auth-password-reset.service.spec.ts`             | Unit        | Request and confirm branching (unconfirmed/unknown email ignored, event payload, invalid token)                    |
| `src/auth/services/auth-password-reset.service.integration-spec.ts` | Integration | Atomic transaction consuming reset token, updating password hash, and revoking all user refresh tokens             |
| `test/auth-password-reset.e2e-spec.ts`                              | E2E         | Request reset (`204`), Mailpit link extraction, confirm reset (`204`/`400`), old refresh rejected, new login `200` |

**Dependencies:** SI-02.5, SI-02.9

**Acceptance criteria:**

- `POST /auth/password-resets` always returns `204` with no body regardless of whether the email exists or is confirmed; only for an existing confirmed user is a password reset email delivered to Mailpit containing `${FRONTEND_URL}/reset-password?token=...`.
- `POST /auth/password-resets/confirm` with a valid token and password (8–128 chars) returns `204` with no body, updates the password, invalidates the reset token, and revokes all active refresh tokens for that user.
- Subsequent login with the old password fails with `401 INVALID_CREDENTIALS`, existing refresh tokens fail with `401`, and login with the new password succeeds with `200`.
- `POST /auth/password-resets/confirm` with an invalid, expired, or already-used token returns `400` with `INVALID_RESET_TOKEN`.

---

## Technical Specifications

### Data Model

#### User

| Column        | Type         | Constraints             | Notes                                    |
| ------------- | ------------ | ----------------------- | ---------------------------------------- |
| id            | uuid         | PK, generated           |                                          |
| email         | varchar(255) | unique, not null        | Normalized via `trim().toLowerCase()`    |
| password_hash | varchar(255) | not null                | PHC string (`argon2id`), `select: false` |
| is_confirmed  | boolean      | not null, default false | Activated via `POST /auth/confirmations` |
| created_at    | timestamptz  | not null, default now   |                                          |
| updated_at    | timestamptz  | not null, default now   |                                          |

**Relations:** `User` ↔ `Channel` (one-to-one, `Channel` owns FK); `User` → `UserToken` (one-to-many); `User` → `RefreshToken` (one-to-many)
**Indexes:** `(email)` — unique

---

#### Channel

| Column     | Type         | Constraints           | Notes                                                         |
| ---------- | ------------ | --------------------- | ------------------------------------------------------------- |
| id         | uuid         | PK, generated         |                                                               |
| user_id    | uuid         | unique, not null, FK  | References `users.id` (`ON DELETE CASCADE`)                   |
| handle     | varchar(50)  | unique, not null      | Derived from email prefix + random base36 suffix on collision |
| name       | varchar(100) | not null              | Initialized to derived `handle` (editable in Phase 04)        |
| created_at | timestamptz  | not null, default now |                                                               |
| updated_at | timestamptz  | not null, default now |                                                               |

**Relations:** `Channel` → `User` (one-to-one owner)
**Indexes:** `(user_id)` — unique; `(handle)` — unique

---

#### UserToken

| Column     | Type        | Constraints           | Notes                                                   |
| ---------- | ----------- | --------------------- | ------------------------------------------------------- |
| id         | uuid        | PK, generated         |                                                         |
| user_id    | uuid        | not null, FK          | References `users.id` (`ON DELETE CASCADE`)             |
| purpose    | enum        | not null              | `'email_confirmation'` \| `'password_reset'`            |
| token_hash | varchar(64) | unique, not null      | Hex-encoded SHA-256 of 32-byte `base64url` token        |
| expires_at | timestamptz | not null              | `24h` (`email_confirmation`) or `1h` (`password_reset`) |
| used_at    | timestamptz | nullable              | Populated atomically on consumption or invalidation     |
| created_at | timestamptz | not null, default now |                                                         |

**Relations:** `UserToken` → `User` (many-to-one)
**Indexes:** `(token_hash)` — unique; `(user_id, purpose)` — non-unique

---

#### RefreshToken

| Column     | Type        | Constraints           | Notes                                             |
| ---------- | ----------- | --------------------- | ------------------------------------------------- |
| id         | uuid        | PK, generated         |                                                   |
| user_id    | uuid        | not null, FK          | References `users.id` (`ON DELETE CASCADE`)       |
| family_id  | uuid        | not null              | Shared across all rotations of a login session    |
| token_hash | varchar(64) | unique, not null      | Hex-encoded SHA-256 of 32-byte `base64url` token  |
| expires_at | timestamptz | not null              | `7d` sliding expiration reset on each rotation    |
| revoked_at | timestamptz | nullable              | Set on rotation, logout, password reset, or reuse |
| created_at | timestamptz | not null, default now |                                                   |

**Relations:** `RefreshToken` → `User` (many-to-one)
**Indexes:** `(token_hash)` — unique; `(family_id)` — non-unique; `(user_id)` — non-unique

---

### API Contracts

#### POST /auth/register (SI-02.8)

**Request headers:**

- Content-Type: application/json

**Request body:**

- email: string, required — valid email format, max 255 chars
- password: string, required — 8 to 128 chars (no trimming)

**Response 201:**

- id: uuid
- email: string
- channel: `{ id: uuid, handle: string, name: string }`

**Error responses:**

- 400 validation error: invalid email or password outside 8–128 chars
- 409 EMAIL_ALREADY_EXISTS: normalized email already exists in `users`
- 415 CSRF_CONTENT_TYPE_REQUIRED: missing `Content-Type: application/json`
- 429 RATE_LIMIT_EXCEEDED: exceeds `5 req / 60s` per IP

---

#### POST /auth/confirmations (SI-02.8)

**Request headers:**

- Content-Type: application/json

**Request body:**

- token: string, required — non-empty opaque token string

**Response 204:**

_(no response body)_

**Error responses:**

- 400 validation error: missing or empty `token`
- 400 INVALID_CONFIRMATION_TOKEN: token not found, expired, or already used (when account is not confirmed)
- 409 EMAIL_ALREADY_CONFIRMED: token belongs to an already-confirmed user
- 415 CSRF_CONTENT_TYPE_REQUIRED: missing `Content-Type: application/json`
- 429 RATE_LIMIT_EXCEEDED: exceeds `10 req / 60s` per IP

---

#### POST /auth/confirmations/resend (SI-02.8)

**Request headers:**

- Content-Type: application/json

**Request body:**

- email: string, required — valid email format

**Response 204:**

_(no response body — security-neutral; sends confirmation email only if account exists and is unconfirmed)_

**Error responses:**

- 400 validation error: invalid email format
- 415 CSRF_CONTENT_TYPE_REQUIRED: missing `Content-Type: application/json`
- 429 RATE_LIMIT_EXCEEDED: exceeds `3 req / 60s` per IP

---

#### POST /auth/login (SI-02.9)

**Request headers:**

- Content-Type: application/json

**Request body:**

- email: string, required — valid email format
- password: string, required — non-empty string (max 128 chars)

**Response 200:**

- id: uuid
- email: string
- channel: `{ id: uuid, handle: string, name: string }`

**Response headers:**

- Set-Cookie: `access_token=<jwt>; Path=/; HttpOnly; SameSite=Lax` (+ `Secure` when `COOKIE_SECURE=true`)
- Set-Cookie: `refresh_token=<token>; Path=/auth; HttpOnly; SameSite=Lax` (+ `Secure` when `COOKIE_SECURE=true`)

**Error responses:**

- 400 validation error: invalid email or missing password
- 401 INVALID_CREDENTIALS: unknown email OR invalid password
- 403 ACCOUNT_NOT_CONFIRMED: credentials match, but `is_confirmed = false`
- 415 CSRF_CONTENT_TYPE_REQUIRED: missing `Content-Type: application/json`
- 429 RATE_LIMIT_EXCEEDED: exceeds `5 req / 60s` per IP

---

#### POST /auth/refresh (SI-02.9)

**Request headers:**

- Content-Type: application/json
- Cookie: `refresh_token=<token>`

**Request body:**

- None

**Response 204:**

_(no response body)_

**Response headers:**

- Set-Cookie: `access_token=<new_jwt>; Path=/; HttpOnly; SameSite=Lax` (+ `Secure` when `COOKIE_SECURE=true`)
- Set-Cookie: `refresh_token=<new_token>; Path=/auth; HttpOnly; SameSite=Lax` (+ `Secure` when `COOKIE_SECURE=true`)

**Error responses:**

- 401 INVALID_REFRESH_TOKEN: cookie missing, token not found, or expired (also clears auth cookies)
- 401 TOKEN_REUSE_DETECTED: previously revoked refresh token presented; revokes entire `family_id` and clears auth cookies
- 415 CSRF_CONTENT_TYPE_REQUIRED: missing `Content-Type: application/json`
- 429 RATE_LIMIT_EXCEEDED: exceeds `20 req / 60s` per IP

---

#### POST /auth/logout (SI-02.9)

**Request headers:**

- Content-Type: application/json
- Cookie: `refresh_token=<token>` (optional — revokes session family when present)

**Request body:**

- None

**Response 204:**

_(no response body)_

**Response headers:**

- Set-Cookie: clears `access_token` (`Path=/`) and `refresh_token` (`Path=/auth`)

**Error responses:**

- 415 CSRF_CONTENT_TYPE_REQUIRED: missing `Content-Type: application/json`

---

#### POST /auth/password-resets (SI-02.10)

**Request headers:**

- Content-Type: application/json

**Request body:**

- email: string, required — valid email format

**Response 204:**

_(no response body — security-neutral; sends reset email only if user exists and `is_confirmed = true`)_

**Error responses:**

- 400 validation error: invalid email format
- 415 CSRF_CONTENT_TYPE_REQUIRED: missing `Content-Type: application/json`
- 429 RATE_LIMIT_EXCEEDED: exceeds `3 req / 60s` per IP

---

#### POST /auth/password-resets/confirm (SI-02.10)

**Request headers:**

- Content-Type: application/json

**Request body:**

- token: string, required — non-empty opaque token string
- password: string, required — 8 to 128 chars (no trimming)

**Response 204:**

_(no response body — updates password and revokes all active refresh tokens for the user)_

**Error responses:**

- 400 validation error: missing token or password outside 8–128 chars
- 400 INVALID_RESET_TOKEN: token not found, expired, or already used
- 415 CSRF_CONTENT_TYPE_REQUIRED: missing `Content-Type: application/json`
- 429 RATE_LIMIT_EXCEEDED: exceeds `5 req / 60s` per IP

---

#### GET /auth/me (SI-02.7)

**Request headers:**

- Cookie: `access_token=<jwt>`

**Response 200:**

- id: uuid
- email: string
- channel: `{ id: uuid, handle: string, name: string }`

**Error responses:**

- 401 Unauthorized: missing, invalid, or expired `access_token` cookie

---

#### Validation Rules — Auth DTOs

| Field    | Rule                                              | Error message                                 |
| -------- | ------------------------------------------------- | --------------------------------------------- |
| email    | `@IsEmail()`, `@MaxLength(255)`                   | Must be a valid email address                 |
| password | `@IsString()`, `@MinLength(8)`, `@MaxLength(128)` | Password must be between 8 and 128 characters |
| token    | `@IsString()`, `@IsNotEmpty()`                    | Token must not be empty                       |

---

### Authorization Matrix

| Endpoint                           | Public | Authenticated | Role |
| ---------------------------------- | ------ | ------------- | ---- |
| GET /                              | ✓      |               |      |
| GET /health                        | ✓      |               |      |
| POST /auth/register                | ✓      |               |      |
| POST /auth/confirmations           | ✓      |               |      |
| POST /auth/confirmations/resend    | ✓      |               |      |
| POST /auth/login                   | ✓      |               |      |
| POST /auth/refresh                 | ✓      |               |      |
| POST /auth/logout                  | ✓      |               |      |
| POST /auth/password-resets         | ✓      |               |      |
| POST /auth/password-resets/confirm | ✓      |               |      |
| GET /auth/me                       |        | ✓             |      |

---

### Error Catalog

**Error response format:**

```json
{
  "statusCode": 409,
  "error": "EMAIL_ALREADY_EXISTS",
  "message": "Email is already registered"
}
```

_For validation errors (400), `error` is `"VALIDATION_ERROR"` and `message` is a `string[]` array of field constraint messages. All error responses follow `ApiErrorEnvelope`._

| Code                       | HTTP | Message                                       | Trigger                                                                                       |
| -------------------------- | ---- | --------------------------------------------- | --------------------------------------------------------------------------------------------- |
| EMAIL_ALREADY_EXISTS       | 409  | Email is already registered                   | `POST /auth/register` when normalized email exists in `users`                                 |
| INVALID_CONFIRMATION_TOKEN | 400  | Invalid or expired confirmation token         | `POST /auth/confirmations` with unknown, expired, or already-used token (unconfirmed account) |
| EMAIL_ALREADY_CONFIRMED    | 409  | Email is already confirmed                    | `POST /auth/confirmations` with token belonging to an already-confirmed user                  |
| INVALID_CREDENTIALS        | 401  | Invalid email or password                     | `POST /auth/login` with unknown email OR wrong password (same code for both)                  |
| ACCOUNT_NOT_CONFIRMED      | 403  | Account email has not been confirmed          | `POST /auth/login` when password matches and `is_confirmed = false`                           |
| INVALID_REFRESH_TOKEN      | 401  | Invalid or expired refresh token              | `POST /auth/refresh` with missing cookie, unknown token, or expired token                     |
| TOKEN_REUSE_DETECTED       | 401  | Refresh token reuse detected; session revoked | `POST /auth/refresh` when an already-revoked refresh token is presented                       |
| INVALID_RESET_TOKEN        | 400  | Invalid or expired password reset token       | `POST /auth/password-resets/confirm` with unknown, expired, or already-used token             |
| CSRF_CONTENT_TYPE_REQUIRED | 415  | Content-Type application/json is required     | Any state-changing `/auth/*` request without `Content-Type: application/json`                 |
| RATE_LIMIT_EXCEEDED        | 429  | Too many requests                             | Any endpoint exceeding its `@nestjs/throttler` rate limit                                     |

---

### Events/Messages

| Event                              | Payload                            | Publisher                  | Consumer           | Delivery        |
| ---------------------------------- | ---------------------------------- | -------------------------- | ------------------ | --------------- |
| user.registered                    | `{ email: string, token: string }` | `AuthRegistrationService`  | `AuthMailListener` | fire-and-forget |
| auth.confirmation-resend.requested | `{ email: string, token: string }` | `AuthRegistrationService`  | `AuthMailListener` | fire-and-forget |
| auth.password-reset.requested      | `{ email: string, token: string }` | `AuthPasswordResetService` | `AuthMailListener` | fire-and-forget |

---

## Dependency Map

```text
SI-02.1 (no deps)
└── SI-02.2
    ├── SI-02.3
    ├── SI-02.4
    │   └── SI-02.6 (depends on SI-02.3, SI-02.4)
    │       └── SI-02.7
    │           └── SI-02.8 (depends on SI-02.5, SI-02.7)
    │               └── SI-02.9
    │                   └── SI-02.10 (depends on SI-02.5, SI-02.9)
    └── SI-02.5
```

## Deliverables

- [ ] `nestjs-project/compose.yaml` updated with `mailpit` service (`1025`, `8025`) and `.env*` / `env.validation.ts` updated with auth, mail, cookie, CORS, and throttle configs
- [ ] `DomainExceptionFilter`, `ApiErrorEnvelope`, and `RequireJsonContentTypeMiddleware` enforcing `{ statusCode, error, message }` and JSON CSRF protection
- [ ] TypeORM entities (`User`, `Channel`, `UserToken`, `RefreshToken`) and generated PostgreSQL migration applied cleanly
- [ ] `MailModule` with Handlebars templates (`.hbs` copied to `dist/`) and async `@nestjs/event-emitter` listeners delivering emails to Mailpit
- [ ] `UsersModule` and `ChannelsModule` with atomic transaction support and TD-09 email-prefix channel handle derivation
- [ ] Global `JwtAuthGuard` + `ThrottlerGuard`, `@Public()` exemptions, and `GET /auth/me` returning authenticated user and channel
- [ ] Registration, email confirmation, confirmation resend, login, sliding refresh token rotation with reuse detection, logout, and password reset endpoints documented in Swagger/OpenAPI
- [ ] All SI unit and integration tests pass (`docker compose exec nestjs-api npm test`)
- [ ] E2E tests pass (`docker compose exec nestjs-api npm run test:e2e`)
- [ ] Type/compilation check passes (`docker compose exec nestjs-api npx tsc --noEmit`)
- [ ] Lint passes (`docker compose exec nestjs-api npm run lint`)
- [ ] Project builds successfully (`docker compose exec nestjs-api npm run build`)
