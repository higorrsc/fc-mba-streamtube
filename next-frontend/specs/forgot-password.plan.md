---
subproject: frontend
runner: playwright
scope: phase-02-auth-frontend
si: SI-02.6b
target_file: next-frontend/tests/forgot-password.e2e.spec.ts
---

# Tela de solicitação de recuperação de senha (`/forgot-password`) Test Plan

## Application Overview

Public password recovery request screen at `/forgot-password` (`ForgotPasswordForm`). Validates the email field client-side with `react-hook-form` + `zod`, submits `RequestPasswordResetDto` to `POST /api/auth/forgot-password`, and renders a neutral inline confirmation on `204` without leaking account existence.

## Test Scenarios

### 1. Tela de solicitação de recuperação de senha (`/forgot-password`)

**Setup:** `next-frontend/tests/fixtures.ts` (server-side MSW via `MSW_ENABLED=true` in `instrumentation.ts`)

#### 1.1. valid-email-submits-and-shows-neutral-confirmation

**Covers AC:** #1
**Source:** auto
**Last sync:** 2026-12-14T23:22:00Z

**Steps:**

1. Usuário acessa `/forgot-password`.
   - expect: Formulário é exibido com campo "Email address" e botão "Send reset link".
2. Usuário preenche um e-mail válido e clica em "Send reset link".
   - expect: Botão "Send reset link" entra em estado de loading durante o envio.
   - expect: Requisição `POST /api/auth/forgot-password` é enviada e retorna `204`.
   - expect: Confirmação inline neutra (`role="status"`) é exibida no mesmo `Card` informando que, se o e-mail existir, o link de redefinição foi enviado.

#### 1.2. invalid-email-shows-inline-error-without-request

**Covers AC:** #2
**Source:** auto
**Last sync:** 2026-12-14T23:22:00Z

**Steps:**

1. Usuário acessa `/forgot-password`, preenche um e-mail em formato inválido (ou vazio) e clica em "Send reset link".
   - expect: Erro de validação inline é exibido abaixo do campo `email` (`aria-invalid="true"`).
   - expect: Nenhuma requisição `POST /api/auth/forgot-password` é disparada ao BFF.
