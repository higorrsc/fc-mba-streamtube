---
libs:
  "@nestjs/jwt":
    version: "^12.0.5"
    context7_id: "/nestjs/nest"
    fetched_at: "2026-12-09T09:55:00-03:00"
  "@nestjs/passport":
    version: "^12.0.2"
    context7_id: "/nestjs/nest"
    fetched_at: "2026-12-09T09:55:00-03:00"
  "passport":
    version: "^0.7.0"
    context7_id: "/jaredhanson/passport"
    fetched_at: "2026-12-09T09:55:00-03:00"
  "passport-jwt":
    version: "^4.0.1"
    context7_id: "/mikenicholson/passport-jwt"
    fetched_at: "2026-12-09T09:55:00-03:00"
  "cookie-parser":
    version: "^1.4.7"
    context7_id: "/expressjs/cookie-parser"
    fetched_at: "2026-12-09T09:55:00-03:00"
  "argon2":
    version: "^0.45.2"
    context7_id: "/ranisalt/node-argon2"
    fetched_at: "2026-12-09T09:55:00-03:00"
  "@nestjs-modules/mailer":
    version: "^4.0.0"
    context7_id: "/nest-modules/mailer"
    fetched_at: "2026-12-09T09:55:00-03:00"
  "nodemailer":
    version: "^8.0.11"
    context7_id: "/nodemailer/nodemailer"
    fetched_at: "2026-12-09T09:55:00-03:00"
  "handlebars":
    version: "^4.7.10"
    context7_id: "/handlebars-lang/handlebars.js"
    fetched_at: "2026-12-09T09:55:00-03:00"
  "@nestjs/event-emitter":
    version: "^12.0.3"
    context7_id: "/nestjs/nest"
    fetched_at: "2026-12-09T09:55:00-03:00"
  "@nestjs/throttler":
    version: "^6.8.0"
    context7_id: "/nestjs/throttler"
    fetched_at: "2026-12-09T09:55:00-03:00"
sources_mtime:
  docs/decisions/technical-decisions-auth-backend.md: "2026-12-09 09:45:39.181454355 -0300"
---

# phase-02-auth-backend — Library References

### @nestjs/jwt

- `JwtModule.registerAsync` configured from `authConfig` (`JWT_ACCESS_SECRET`, `JWT_ACCESS_TTL` = `15m`).
- Signs and verifies short-lived access JWTs stored in the `access_token` `httpOnly` cookie.

### @nestjs/passport

- `PassportModule` + custom `JwtStrategy extends PassportStrategy(Strategy)` and global `JwtAuthGuard` registered via `APP_GUARD` with `@Public()` metadata bypass.

### passport

- Underlying authentication middleware used by `@nestjs/passport` to attach `req.user` after strategy validation.

### passport-jwt

- `Strategy` + `ExtractJwt.fromExtractors([req => req?.cookies?.access_token])` to extract access JWT from `httpOnly` cookies.

### cookie-parser

- Express middleware registered in `src/main.ts` (`app.use(cookieParser())`) so `req.cookies` is populated for `JwtStrategy`, `/auth/refresh`, and `/auth/logout`.

### argon2

- `argon2.hash(password)` (Argon2id default) and `argon2.verify(hash, password)` / `argon2.needsRehash(hash)` for password hashing without 72-byte truncation.

### @nestjs-modules/mailer

- `MailerModule.forRootAsync` configured from `mailConfig` (`MAIL_HOST`, `MAIL_PORT`, `MAIL_FROM`) with `HandlebarsAdapter` for `.hbs` templates.

### nodemailer

- Underlying SMTP transport (`^8.0.11`, peer dependency of `@nestjs-modules/mailer@^4.0.0`) sending to `mailpit:1025` in dev/test.

### handlebars

- Template engine (`^4.7.10`) rendering account confirmation and password reset emails from `src/mail/templates/*.hbs` (copied as assets in `nest-cli.json`).

### @nestjs/event-emitter

- `EventEmitterModule.forRoot()` + `eventEmitter.emit(...)` after transaction commit and `@OnEvent(...)` async listeners in `AuthMailListener`.

### @nestjs/throttler

- `ThrottlerModule.forRootAsync` (default `60` req / `60000ms`, `skipIf` when `THROTTLE_ENABLED=false`) + global `ThrottlerGuard` + per-route `@Throttle()` overrides on `/auth/*` endpoints.
