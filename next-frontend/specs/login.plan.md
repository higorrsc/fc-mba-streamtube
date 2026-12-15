---
subproject: frontend
runner: playwright
scope: phase-02-auth-frontend
si: SI-02.5b
target_file: next-frontend/tests/login.e2e.spec.ts
---

# Tela de login (`/login`) Test Plan

## Application Overview

Public authentication screen at `/login` that authenticates users with email and password (`LoginForm`). Validates inputs client-side with `react-hook-form` + `zod`, submits `LoginDto` to the BFF endpoint `POST /api/auth/login`, refreshes `AuthProvider` session state, redirects to `returnTo` or `/`, and handles `401 INVALID_CREDENTIALS` and `403 EMAIL_NOT_CONFIRMED` (with inline resend action).

## Test Scenarios

### 1. Tela de login (`/login`)

**Setup:** `next-frontend/tests/fixtures.ts` (server-side MSW via `MSW_ENABLED=true` in `instrumentation.ts`)

#### 1.1. valid-login-updates-session-and-redirects

**Covers AC:** #1
**Source:** auto
**Last sync:** 2026-12-14T23:22:00Z

**Steps:**

1. Usuário acessa `/login` (opcionalmente com `?returnTo=/dashboard`).
   - expect: Formulário de login é exibido com os campos "Email address", "Password" e botão "Sign in".
2. Usuário preenche credenciais válidas e clica em "Sign in".
   - expect: Botão "Sign in" fica desabilitado em estado de loading durante `POST /api/auth/login`.
   - expect: `AuthProvider` é atualizado com a sessão do usuário após resposta `200`.
   - expect: Navegador redireciona para `returnTo` (quando rota interna válida) ou `/`.

#### 1.2. invalid-credentials-shows-generic-alert

**Covers AC:** #2
**Source:** auto
**Last sync:** 2026-12-14T23:22:00Z

**Steps:**

1. Usuário acessa `/login`, preenche e-mail válido e senha incorreta e clica em "Sign in".
   - expect: Requisição `POST /api/auth/login` retorna `401` com `INVALID_CREDENTIALS`.
   - expect: Alerta genérico (`role="alert"`) é exibido com mensagem padrão (ex.: "Invalid email or password") sem vazar se o e-mail existe.

#### 1.3. unconfirmed-email-shows-resend-cta-and-confirms-resend

**Covers AC:** #3
**Source:** auto
**Last sync:** 2026-12-14T23:22:00Z

**Steps:**

1. Usuário acessa `/login`, preenche credenciais de conta não confirmada e clica em "Sign in".
   - expect: Requisição `POST /api/auth/login` retorna `403` com `EMAIL_NOT_CONFIRMED`.
   - expect: Alerta (`role="alert"`) é exibido com botão inline "Resend confirmation email".
2. Usuário clica no botão "Resend confirmation email".
   - expect: Requisição `POST /api/auth/confirmations/resend` é disparada com o e-mail informado.
   - expect: Feedback inline confirma o reenvio do e-mail de confirmação.
