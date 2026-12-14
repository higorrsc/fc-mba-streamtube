---
subproject: frontend
runner: playwright
scope: phase-02-auth-frontend
si: SI-02.4b
target_file: next-frontend/tests/signup.e2e.spec.ts
---

# Tela de cadastro (`/signup`) Test Plan

## Application Overview

Public authentication screen at `/signup` that allows new users to register with email and password (`SignupForm`). Validates inputs client-side with `react-hook-form` + `zod`, submits `RegisterDto` to the BFF endpoint `POST /api/auth/register`, and displays inline confirmation or field/server error feedback.

## Test Scenarios

### 1. Tela de cadastro (`/signup`)

**Setup:** `next-frontend/tests/fixtures.ts` (server-side MSW via `MSW_ENABLED=true` in `instrumentation.ts`)

#### 1.1. client-side-validation-blocks-submit

**Covers AC:** #1
**Source:** auto
**Last sync:** 2026-12-14T23:22:00Z

**Steps:**

1. Usuário acessa `/signup`.
   - expect: Formulário de cadastro é exibido com os campos "Email address", "Password", "Confirm Password", checkbox de termos e botão "Create account".
2. Usuário preenche e-mail inválido, senha com menos de 8 caracteres ou não coincidente, sem marcar os termos, e clica em "Create account".
   - expect: Mensagens de erro inline são exibidas abaixo dos campos inválidos (`aria-invalid="true"`).
   - expect: Nenhuma requisição `POST /api/auth/register` é disparada ao BFF.

#### 1.2. valid-signup-shows-loading-and-inline-confirmation

**Covers AC:** #2
**Source:** auto
**Last sync:** 2026-12-14T23:22:00Z

**Steps:**

1. Usuário acessa `/signup`.
   - expect: Formulário de cadastro está pronto para preenchimento.
2. Usuário preenche "Email address" válido, "Password" e "Confirm Password" válidos e coincidentes, marca o checkbox de termos e clica em "Create account".
   - expect: Botão "Create account" entra em estado de loading e fica desabilitado durante o envio.
   - expect: Requisição `POST /api/auth/register` é enviada com `{ email, password }` e retorna `201`.
   - expect: Mensagem de confirmação inline é exibida orientando verificar o e-mail para ativar a conta, com link para `/login`.

#### 1.3. duplicate-email-shows-field-error-with-login-link

**Covers AC:** #3
**Source:** auto
**Last sync:** 2026-12-14T23:22:00Z

**Steps:**

1. Usuário acessa `/signup` e preenche o formulário com um e-mail já cadastrado, senha válida, confirmação válida e termos aceitos.
   - expect: Dados passam pela validação client-side.
2. Usuário clica em "Create account" e o BFF responde `409` com `EMAIL_ALREADY_EXISTS`.
   - expect: Erro inline é exibido no campo `email` informando que o e-mail já está em uso.
   - expect: Link para `/login` é exibido junto ao erro do campo `email`.
