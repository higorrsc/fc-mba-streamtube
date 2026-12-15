---
scope_type: phase
related_phases: [2]
status: decided
date: 2026-12-03
scope_description: "Backend da Fase 02 — e-mail transacional, cadastro, canal automático, confirmação de conta, login/sessão, logout e recuperação de senha (sem telas)"
covers_capabilities:
  - "Serviço de envio de e-mails transacionais"
  - "Cadastro de usuário com e-mail e senha"
  - "Criação automática do canal do usuário a partir do prefixo do e-mail"
  - "Confirmação de conta via e-mail com link de ativação"
  - "Login e controle de sessão do usuário"
  - "Logout"
  - "Recuperação de senha: solicitação via e-mail → link com token → redefinição"
depends_on_slices: []
---

# Technical Decisions — Autenticação e Conta (Backend)

_Subprojects in scope:_

- `nestjs-project/` — recebe os módulos de autenticação, usuários, canais e e-mail, mais as entidades/migrations correspondentes; `compose.yaml` ganha o serviço de captura de e-mails em dev (TD-04, TD-11).
- `next-frontend/` — ainda não inicializado. O bullet "Telas de cadastro, login, confirmação de conta e recuperação de senha" fica para o slice `auth-frontend`. Nenhum TD exclusivamente de Frontend aqui, mas os TDs Cross-layer (TD-02, TD-07, TD-10) definem o contrato que esse slice vai consumir.

> [!NOTE]
> `docs/decisions/` não existia antes deste documento, então não há TDs herdados formalmente. Este documento considera como convenções já canônicas o que está em `AGENTS.md` / `nestjs-project/AGENTS.md` e nas skills `nestjs-best-practices` e `typeorm`: TypeORM + PostgreSQL, `ConfigModule`, `class-validator` + `ValidationPipe`, `@nestjs/jwt` + `@nestjs/passport`, `@nestjs/throttler`, `@nestjs/event-emitter`. Também assume que a Fase 01 vai terminar (TypeORM/ConfigModule/migrations ainda não estão instalados no `package.json`).

---

## TD-01: Estratégia de sessão (stateless vs stateful) e revogação

**Scope:** Backend

**Capability:** Transversal — covers: "Login e controle de sessão do usuário", "Logout"

**Context:** O login precisa manter o usuário autenticado entre requisições, e o logout precisa invalidar essa sessão de verdade. A escolha define se existe estado no servidor, como a revogação funciona (logout e troca de senha) e o que o TD-02 transporta. A skill `nestjs-best-practices` mostra access JWT de 15 min + refresh em banco, mas não resolve rotação, detecção de reuso nem a alternativa de sessão stateful.

**Options:**

### Option A: Access JWT curto + refresh token opaco no banco com rotação

- O access JWT (~15 min) é verificado sem I/O. O refresh token é aleatório (32 bytes), fica salvo como hash SHA-256 em uma tabela `refresh_tokens` (user, family, expiresAt, revokedAt) e é rotacionado a cada uso. Reapresentar um refresh já usado revoga a família inteira (RFC 9700 §4.14).
- **Pros:** segue o padrão da skill e do Nest; usa só PostgreSQL (sem Redis); o logout revoga a família; a troca de senha revoga todas; o access sem I/O escala bem.
- **Cons:** o access continua válido até expirar (até 15 min) depois do logout; o endpoint de refresh e a rotação adicionam complexidade.

### Option B: Sessão stateful server-side (`express-session` + store PostgreSQL)

- Um cookie com session ID opaco; o estado fica em uma tabela de sessões (`connect-pg-simple`). Cada requisição autenticada consulta a sessão.
- **Pros:** revogação imediata e simples; não há tokens para rotacionar; modelo mental simples.
- **Cons:** uma query por requisição autenticada; foge do padrão JWT + Passport da skill; acopla o transporte a cookie (decide o TD-02 por tabela); escala pior para o worker e serviços futuros que precisarem validar identidade.

### Option C: Só JWT de longa duração + `tokenVersion` no usuário

- Um único JWT (ex.: 7 dias) carrega a `tokenVersion`, que é comparada com o banco em cada requisição. O logout incrementa a versão.
- **Pros:** um token só, implementação mínima.
- **Cons:** a verificação passa a precisar de I/O de qualquer forma (perde a vantagem do stateless); o logout derruba todos os dispositivos; contraria a recomendação de access de vida curta.

**Recommendation:** Option A — dá revogação real (logout, troca de senha, detecção de roubo de refresh) usando só o PostgreSQL que já existe, e mantém o padrão `@nestjs/jwt` + Passport da skill. A janela de até 15 min do access é aceitável para uma plataforma de vídeo. Valores canônicos: access `15m`, refresh `7d` deslizante (a cada rotação bem-sucedida dentro da mesma `family`).

**Decision:** Option A
**Libraries:** @nestjs/jwt, @nestjs/passport, passport, passport-jwt

---

## TD-02: Transporte e armazenamento dos tokens entre API e Frontend (contrato de sessão)

**Scope:** Cross-layer

**Capability:** Login e controle de sessão do usuário

**Context:** Depende do TD-01. Define como a API entrega os tokens e como o cliente os reapresenta. No backend, afeta o formato das respostas de login/refresh/logout, o extractor do Passport, CORS (`credentials`) e o CSRF. No frontend (slice futuro), afeta se Server Components e middleware do Next.js conseguem saber se o usuário está autenticado.

**Options:**

### Option A: Os dois tokens em cookies `httpOnly`

- A API faz `Set-Cookie` do access (`Path=/`) e do refresh (`Path=/auth`), ambos `HttpOnly; SameSite=Lax` e `Secure` condicional ao ambiente (`NODE_ENV === 'production'` ou `COOKIE_SECURE=true`). O body de login retorna só os dados do usuário (`{ id, email, channel }`). O guard extrai o access do cookie.
- **Pros:** os tokens nunca ficam acessíveis ao JS (resistente a XSS); o Next.js lê os cookies no servidor (RSC/middleware) e protege rotas sem flash; o frontend não precisa de código de gerência de token; `Path=/auth` isola o refresh de todos os outros módulos da API enquanto permite que tanto `POST /auth/refresh` quanto `POST /auth/logout` recebam o cookie (possibilitando revogação da família no logout mesmo se o access token tiver expirado); `Secure` condicional viabiliza testes E2E em HTTP (`127.0.0.1` via `supertest`) e dev local mantendo `Secure=true` em produção.
- **Cons:** exige mitigação de CSRF (`SameSite=Lax` + exigir `Content-Type: application/json` em todas as mutações `/auth/*`, inclusive `POST /auth/refresh` e `POST /auth/logout` que não têm body, via guard/middleware); requer `cookie-parser` e CORS com credenciais (`FRONTEND_URL`); frontend e API precisam ficar no mesmo site (OK em dev: `localhost` com portas diferentes); RSC precisa repassar o cookie ao chamar a API.

### Option B: `Authorization: Bearer` + tokens no body JSON

- O login retorna `{ accessToken, refreshToken }`; o cliente guarda os tokens e envia o header. É o padrão literal da doc do Nest.
- **Pros:** zero CSRF; trivial de testar com supertest e de consumir de clientes não-browser.
- **Cons:** o frontend precisa guardar os tokens (localStorage é vulnerável a XSS; em memória perde no reload); o Next.js no servidor não enxerga a sessão sem um cookie próprio, o que leva a reinventar a Option A no frontend.

### Option C: Híbrido — access no body/header (memória), refresh em cookie `httpOnly`

- O refresh fica em cookie restrito a `/auth/refresh`; o access volta no body e o cliente o mantém em memória e envia via `Authorization`.
- **Pros:** o refresh fica protegido contra XSS; o access não sofre CSRF.
- **Cons:** dois mecanismos para manter; o servidor Next.js ainda não vê o access (precisa de um refresh no SSR a cada navegação); maior complexidade no frontend.

**Recommendation:** Option A — com o frontend em Next.js (SSR/RSC/middleware), cookies `httpOnly` são o único transporte que o servidor do Next lê nativamente e que não expõe o token ao JS. O CSRF fica coberto por `SameSite=Lax` + exigência de `Content-Type: application/json` nas mutações `/auth/*` (incluindo `/auth/refresh` e `/auth/logout`), sem token anti-CSRF. Para testes e2e, o supertest lida bem com `Set-Cookie` com `Secure` condicional ao ambiente.

**Decision:** Option A
**Libraries:** cookie-parser

---

## TD-03: Algoritmo de hash de senha

**Scope:** Backend

**Capability:** Cadastro de usuário com e-mail e senha

**Context:** O cadastro persiste a senha, que o login e a redefinição verificam/regravam. Mudar o algoritmo depois exige estratégia de re-hash. A skill usa `bcrypt` só como exemplo (para refresh token), sem justificar a escolha para senhas.

**Options:**

### Option A: argon2id (`argon2` / node-argon2)

- Addon nativo com binários pré-compilados; o hash sai em formato PHC autodescritivo. Defaults: m=64 MiB, t=3, p=4. Tem `needsRehash()` para subir parâmetros depois.
- **Pros:** primeira escolha do OWASP Password Storage Cheat Sheet; resistente a GPU/ASIC (memory-hard); `needsRehash` permite evoluir parâmetros no login sem migration.
- **Cons:** addon nativo (pode exigir toolchain se não houver prebuild para a imagem/arquitetura do container); usa 64 MiB por hash concorrente.

### Option B: bcrypt (`bcrypt` ou `bcryptjs`)

- O algoritmo mais difundido no ecossistema Node; cost factor ~12.
- **Pros:** onipresente em tutoriais; `bcryptjs` é JS puro (sem build nativo).
- **Cons:** trunca senhas em 72 bytes; não é memory-hard; o OWASP o recomenda só para sistemas legados; `bcryptjs` é bem mais lento por hash.

### Option C: scrypt nativo (`node:crypto`)

- `crypto.scrypt` com salt aleatório; o formato de armazenamento é definido pela aplicação.
- **Pros:** zero dependência; memory-hard.
- **Cons:** o formato de persistência (salt/parâmetros) e a comparação timing-safe ficam por conta da aplicação; não há utilitário de re-hash; mais código de segurança próprio.

**Recommendation:** Option A — argon2id é o padrão atual do OWASP, evita o limite de 72 bytes do bcrypt e tem `needsRehash` pronto. O custo de addon nativo é baixo porque o build acontece dentro do container (`Dockerfile.dev`), onde há prebuilds para linux x64/arm64 (glibc e musl).

**Decision:** Option A
**Libraries:** argon2

---

## TD-04: Biblioteca de e-mail, templates e servidor SMTP de desenvolvimento

**Scope:** Backend

**Capability:** Serviço de envio de e-mails transacionais

**Context:** Confirmação de conta e recuperação de senha dependem de e-mails transacionais com link. A escolha atravessa código (módulo de e-mail, templates e o `assets` do `nest-cli.json`), `compose.yaml` (servidor SMTP de dev) e as chaves de ambiente `MAIL_*`. O `nestjs-project/AGENTS.md` já cita templates `.hbs` e `MAIL_FROM`, sinal de uma intenção prévia.

**Options:**

### Option A: `@nestjs-modules/mailer` (Nodemailer) + Handlebars + Mailpit em dev

- `MailerModule.forRootAsync` com transporte SMTP vindo do `ConfigService` e `HandlebarsAdapter` para os templates `.hbs`. Em dev, o serviço `mailpit` no compose recebe SMTP (porta 1025) e tem UI web (8025). A v4.x suporta NestJS 12.
- **Pros:** módulo Nest idiomático (DI, async config); trocar para um provedor real em produção é só trocar a configuração SMTP; Mailpit é mantido e tem API HTTP (útil no TD-11); alinha com o que o `AGENTS.md` já antecipa.
- **Cons:** dependência a mais sobre o Nodemailer; os templates `.hbs` precisam ser declarados como assets no build.

### Option B: Nodemailer direto + wrapper próprio + Mailpit em dev

- Um `MailService` próprio cria o transporter do Nodemailer e renderiza templates (Handlebars compilado manualmente ou template strings).
- **Pros:** menos uma camada; controle total.
- **Cons:** reimplementa o que o módulo já oferece (config async, adapters, preview); mais código para manter sem ganho real.

### Option C: SDK HTTP de provedor (ex.: Resend/SES) + React Email

- Envio via API HTTP do provedor, com templates em JSX.
- **Pros:** entregabilidade e métricas do provedor; templates componentizados.
- **Cons:** amarra o projeto a um fornecedor desde a Fase 02; dev offline fica mais difícil (precisa de mock/sandbox); contraria o diagrama de arquitetura, que prevê SMTP; adiciona React ao backend.

**Recommendation:** Option A — o diagrama C4 já define o e-mail via SMTP, e o `@nestjs-modules/mailer` é a integração Nest idiomática e compatível com Nest 12. O Mailpit dá um ambiente local totalmente containerizado, com UI e API para os testes. A escolha do provedor de produção fica para a Fase 07 sem mudar código.

**Decision:** Option A
**Libraries:** @nestjs-modules/mailer, nodemailer, handlebars

---

## TD-05: Modo de entrega dos e-mails (síncrono vs assíncrono)

**Scope:** Backend

**Capability:** Serviço de envio de e-mails transacionais

**Context:** Depende do TD-04. O envio por SMTP pode levar segundos ou falhar. É preciso decidir se o request de cadastro/recuperação espera o envio, e o que acontece se ele falhar. A fila do projeto ainda está "TBD" no diagrama e será decidida na Fase 03.

**Options:**

### Option A: Síncrono dentro do request

- O controller espera `sendMail` terminar antes de responder.
- **Pros:** o erro de envio aparece direto para o cliente; implementação mais simples; testes determinísticos.
- **Cons:** a latência do SMTP entra no tempo de resposta; uma falha de SMTP pode fazer o cadastro falhar depois do commit (ou deixar o usuário em estado inconsistente); a diferença de tempo de resposta pode vazar se um e-mail existe (conflita com o TD-10).

### Option B: Assíncrono in-process via evento (`@nestjs/event-emitter`)

- Depois do commit, o serviço emite `user.registered` / `password-reset.requested`; um listener no módulo de e-mail envia. Falhas são logadas e o usuário recupera pelo endpoint de reenvio.
- **Pros:** resposta rápida e com tempo uniforme; desacopla o domínio de auth do de e-mail (padrão da skill `arch-use-events`); sem infraestrutura nova.
- **Cons:** sem persistência — um restart do processo perde envios pendentes; não há retry automático (depende do endpoint de reenvio).

### Option C: Fila persistente (BullMQ + Redis) já na Fase 02

- Os envios viram jobs com retry/backoff.
- **Pros:** durável, com retry e observabilidade.
- **Cons:** antecipa a decisão de fila da Fase 03 (o broker ainda é TBD); adiciona Redis ao compose só para e-mails; complexidade desproporcional ao volume.

**Recommendation:** Option B — atende ao requisito sem antecipar a decisão de fila da Fase 03 e mantém o tempo de resposta uniforme (ajuda o TD-10). A perda em restart é mitigada pelo endpoint de reenvio de confirmação e pela nova solicitação de reset. Quando a fila for escolhida na Fase 03, o listener pode virar um producer sem mudar o domínio de auth.

**Decision:** Option B
**Libraries:** @nestjs/event-emitter

---

## TD-06: Tokens de uso único para confirmação de conta e redefinição de senha

**Scope:** Backend

**Capability:** Transversal — covers: "Confirmação de conta via e-mail com link de ativação", "Recuperação de senha: solicitação via e-mail → link com token → redefinição"

**Context:** Os dois fluxos enviam um link com token por e-mail. É preciso decidir o formato do token, onde ele é persistido, a expiração e a garantia de uso único. A decisão define o schema (tabela nova ou não) e as regras de segurança dos dois fluxos.

**Options:**

### Option A: Token opaco aleatório com hash SHA-256 em tabela única com `purpose`

- `randomBytes(32)` vai no link (base64url); a tabela `user_tokens` (userId, purpose `email_confirmation|password_reset`, tokenHash, expiresAt, usedAt) guarda só o hash. Consumir marca `usedAt` atomicamente (`UPDATE ... WHERE token_hash = $1 AND purpose = $2 AND used_at IS NULL AND expires_at > NOW()`); um novo pedido invalida os anteriores do mesmo propósito.
- **Pros:** uso único garantido e auditável (inclusive sob concorrência); um vazamento do banco não expõe tokens válidos; revogação trivial; uma tabela serve aos dois fluxos.
- **Cons:** uma tabela a mais; limpeza periódica agendada (cron/scheduler) de expirados fica fora de escopo na Fase 02 (YAGNI — tokens anteriores são invalidados na emissão de um novo e expirados são rejeitados na verificação).

### Option B: JWT assinado stateless (com `purpose`; reset vinculado ao hash atual da senha)

- O token é um JWT com `sub`, `purpose` e `exp`; no reset, a chave de assinatura inclui o hash atual da senha, o que invalida o token depois do uso.
- **Pros:** sem tabela; validação sem I/O de token.
- **Cons:** a confirmação não tem uso único natural (fica idempotente, aceitável) e não dá para invalidar tokens anteriores; o truque da chave derivada é sutil e fácil de errar; tokens longos na URL.

### Option C: Código numérico de 6 dígitos (OTP) com hash em tabela

- O usuário digita um código recebido por e-mail em vez de clicar num link.
- **Pros:** funciona entre dispositivos.
- **Cons:** contraria o requisito literal ("link de ativação", "link com token"); espaço pequeno, que exige rate limit e contagem de tentativas rígidos.

**Recommendation:** Option A — é o padrão do OWASP Forgot Password Cheat Sheet: uso único real, invalidação de pedidos anteriores e hash em repouso, usando só PostgreSQL. Políticas canônicas: confirmação expira em `24h`, reset em `1h`; um reset concluído revoga todos os refresh tokens do usuário (TD-01). Rotina periódica de limpeza de expirados fica fora de escopo da Fase 02.

**Decision:** Option A

---

## TD-07: Destino dos links enviados por e-mail (página do frontend vs endpoint GET da API)

**Scope:** Cross-layer

**Capability:** Transversal — covers: "Confirmação de conta via e-mail com link de ativação", "Recuperação de senha: solicitação via e-mail → link com token → redefinição"

**Context:** Depende do TD-06. Define para onde o link do e-mail aponta e qual endpoint consome o token. No backend, afeta o método/rota dos endpoints e a variável de ambiente com a URL base (`FRONTEND_URL`). No frontend, afeta quais páginas o slice `auth-frontend` precisa criar e como elas chamam a API.

**Options:**

### Option A: O link aponta para uma página do frontend, que chama `POST` na API

- E-mail → `${FRONTEND_URL}/confirm-account?token=…` / `${FRONTEND_URL}/reset-password?token=…`; a página faz `POST /auth/confirmations` / `POST /auth/password-resets/confirm` com o token no body.
- **Pros:** nenhum GET com efeito colateral (scanners de link, como o Outlook Safe Links, não consomem o token); a UX de sucesso/erro fica no frontend; consistente com REST; o reset precisa de formulário de qualquer forma.
- **Cons:** a confirmação depende do frontend existir; até o slice `auth-frontend`, o fluxo só é exercitado por e2e/HTTP.

### Option B: O link aponta para `GET` da API, que executa e redireciona ao frontend

- `GET /auth/confirm?token=…` confirma e responde 302 para `${FRONTEND_URL}/login?confirmed=1`.
- **Pros:** a confirmação funciona sem frontend; um clique só.
- **Cons:** GET com efeito colateral (viola a semântica HTTP; pré-fetch de scanners pode consumir o token); não serve para o reset (precisa de formulário), o que deixa dois padrões diferentes; erros viram query strings no redirect.

**Recommendation:** Option A — um padrão único para os dois fluxos, sem GET mutável e robusto contra pré-fetch de clientes de e-mail. Antes do frontend existir, o contrato (rotas do frontend + endpoints POST) já fica fixado e testável via e2e.

**Decision:** Option A

---

## TD-08: Criação automática do canal — momento e mecanismo

**Scope:** Backend

**Capability:** Criação automática do canal do usuário a partir do prefixo do e-mail

**Context:** Todo usuário precisa ter um canal (as Fases 03, 04 e 06 assumem isso). O `AGENTS.md` exige que cada módulo seja dono das próprias entidades: o `UsersModule` não deve criar `Channel`. É preciso decidir se usuário e canal nascem de forma atômica e quem orquestra.

**Options:**

### Option A: Mesma transação do cadastro, orquestrada por um serviço de aplicação

- Um serviço de registro (no `AuthModule`) abre a transação e chama `UsersService.create`, `ChannelsService.createForUser` e cria o `UserToken` inicial (`email_confirmation`), passando o `EntityManager`; cada módulo persiste a própria entidade. Somente após o commit emite `user.registered`.
- O e-mail é normalizado (`trim().toLowerCase()`) antes da verificação/inserção. Violações de unicidade (`23505`) na constraint de `users.email` disparam `409 EMAIL_ALREADY_EXISTS` imediatamente sem retry, distintas das violações na constraint de `channels.handle` (que acionam retry de handle).
- **Pros:** atomicidade — nunca existe usuário sem canal nem confirmação pendente sem token gravado; respeita SRP (cada módulo é dono das suas entidades); concorrência de e-mails duplicados tratada de forma determinística; erro de handle (TD-09) faz rollback do cadastro.
- **Cons:** o `AuthModule` passa a depender de `UsersModule` e `ChannelsModule`; os serviços precisam aceitar um `EntityManager` opcional.

### Option B: Evento `user.created` com listener no `ChannelsModule`

- O cadastro emite o evento depois do commit; o listener cria o canal.
- **Pros:** desacoplamento máximo (padrão `arch-use-events`).
- **Cons:** consistência eventual — falha no listener deixa um usuário sem canal, sem retry (in-process); exige reconciliação; os testes ficam assíncronos.

### Option C: Criar o canal só na confirmação da conta

- O canal é criado no `POST /auth/confirmations`.
- **Pros:** contas nunca confirmadas não ocupam handles.
- **Cons:** move o problema de atomicidade para a confirmação; handles podem colidir entre cadastro e confirmação; o requisito associa o canal ao cadastro.

**Recommendation:** Option A — a invariante "todo usuário tem canal" é estrutural para as fases seguintes, e só a transação a garante sem infraestrutura de retry. O SRP continua preservado porque cada módulo cria a própria entidade e só a orquestração fica no serviço de registro.

**Decision:** Option A

---

## TD-09: Geração e unicidade do handle do canal a partir do prefixo do e-mail

**Scope:** Backend

**Capability:** Criação automática do canal do usuário a partir do prefixo do e-mail

**Context:** Depende do TD-08. `joao@gmail.com` e `joao@yahoo.com` geram o mesmo prefixo, e prefixos podem conter `+tag`, pontos ou caracteres inválidos para URL. O handle vira identificador público (página do canal na Fase 04), então o formato e a regra de colisão afetam schema (unique constraint) e URLs futuras.

**Options:**

### Option A: Normalizar + sufixo numérico incremental em colisão

- Normaliza (lowercase, remove `+tag`, mantém `[a-z0-9._-]`) e, se colidir, tenta `joao1`, `joao2`… (busca por prefixo + unique constraint com retry).
- **Pros:** handles legíveis e previsíveis.
- **Cons:** precisa de query `LIKE 'joao%'` para achar o próximo número; corrida entre cadastros simultâneos exige retry; expõe a contagem de homônimos.

### Option B: Normalizar + sufixo aleatório curto só em colisão

- Normalização canônica do prefixo do e-mail (parte antes do `@`):
  1. Remove `+tag` (tudo a partir do primeiro `+`);
  2. Normaliza Unicode (NFD) removendo diacríticos (ex.: `josé` → `jose`), converte para lowercase;
  3. Mantém apenas `[a-z0-9._-]`, colapsa separadores consecutivos e remove `.`, `_`, `-` das extremidades;
  4. Se o resultado tiver `< 3` caracteres (ex.: `+tag@x.com`, `!!@x.com`, `a@x.com`) ou for palavra reservada (`admin`, `api`, `auth`, `health`), usa fallback `user-<6 chars base36>`;
  5. Limite da coluna `channels.handle` em `VARCHAR(50)`: trunca a base em até 43 caracteres para reservar espaço ao sufixo `-xxxxxx` (6 chars base36) em colisão;
  6. Em violação de unique constraint específica de `channels.handle`, gera novo sufixo e tenta até **5 vezes** antes de falhar.
- **Pros:** sem query de varredura; a corrida se resolve naturalmente pelo retry; o primeiro usuário mantém o handle limpo; cobre todos os edge cases de entrada sem estourar limites do banco.
- **Cons:** o sufixo é menos amigável; o usuário só ajusta o nickname na Fase 04.

**Recommendation:** Option B — operacionalmente mais simples (só o unique constraint + retry, sem varredura) e a diferença de UX é pequena, já que a Fase 04 permite editar o nickname. As duas opções são equivalentes em segurança; se handles numéricos forem preferidos por estética, a Option A também atende.

**Decision:** Option B

---

## TD-10: Política de enumeração de contas nas respostas de auth (contrato de erros)

**Scope:** Cross-layer

**Capability:** Transversal — covers: "Cadastro de usuário com e-mail e senha", "Login e controle de sessão do usuário", "Recuperação de senha: solicitação via e-mail → link com token → redefinição"

**Context:** Define status HTTP e mensagens para: cadastro com e-mail já existente, recuperação para e-mail inexistente, login de conta não confirmada e reenvio de confirmação. O backend fixa os códigos; o frontend decide as mensagens e os próximos passos (ex.: oferecer reenvio). Rate limiting via `@nestjs/throttler` (skill) é complementar.

**Options:**

### Option A: Respostas sempre uniformes (anti-enumeração total)

- O cadastro sempre responde 202 "verifique seu e-mail" (se já existir, manda um e-mail "você já tem conta"); a recuperação e o reenvio sempre respondem 202; o login responde 401 genérico, inclusive para conta não confirmada.
- **Pros:** nenhuma resposta revela se um e-mail existe.
- **Cons:** UX pior (o usuário não sabe por que o login falha se não confirmou); o fluxo de cadastro duplicado fica confuso; mais templates de e-mail.

### Option B: Respostas explícitas

- 409 para e-mail já cadastrado, 404 para recuperação de e-mail inexistente, 403 com código `ACCOUNT_NOT_CONFIRMED` no login.
- **Pros:** UX mais clara e implementação mais simples.
- **Cons:** permite enumerar usuários livremente pela recuperação de senha.

### Option C: Híbrido pragmático

- Cadastro: `409 EMAIL_ALREADY_EXISTS` explícito (a enumeração pelo cadastro é inerente à UX e fica mitigada por rate limit).
- Recuperação (`POST /auth/password-resets`) e reenvio de confirmação (`POST /auth/confirmations/resend`): sempre **`204 No Content`** sem body (convenção REST para endpoints _security-neutral_, sem vazar existência ou estado da conta). Em `POST /auth/password-resets`, se o e-mail não existir **ou** `isConfirmed === false`, não envia e-mail e responde `204` igualmente; em `POST /auth/confirmations/resend`, se o e-mail não existir **ou** `isConfirmed === true`, não envia e-mail e responde `204` igualmente.
- Consumo de token: `POST /auth/confirmations` retorna `400 INVALID_CONFIRMATION_TOKEN` para token inexistente, expirado ou já usado (ou `409 EMAIL_ALREADY_CONFIRMED` quando o token pertencer a usuário já confirmado); `POST /auth/password-resets/confirm` retorna `400 INVALID_RESET_TOKEN`.
- Login: `401 INVALID_CREDENTIALS` genérico para e-mail inexistente ou senha inválida; `403 ACCOUNT_NOT_CONFIRMED` **só depois** de a senha ser validada.
- Refresh: `401 INVALID_REFRESH_TOKEN` para cookie ausente/inexistente/expirado e `401 TOKEN_REUSE_DETECTED` ao detectar reuso de refresh token já revogado (revoga toda a família e limpa ambos os cookies).
- **Pros:** fecha os vetores de enumeração sem custo de UX (o 403 só aparece para quem sabe a senha); o frontend consegue oferecer "reenviar confirmação"; resposta `204` sem body elimina qualquer vazamento de payload mantendo consistência REST.
- **Cons:** o cadastro continua enumerável (aceito conscientemente).

**Recommendation:** Option C — segue o equilíbrio do OWASP Authentication Cheat Sheet: respostas genéricas onde a enumeração é gratuita (recuperação, login) e explícitas onde esconder destrói a UX sem ganho real (cadastro). Combina com o envio assíncrono do TD-05 para manter tempos de resposta uniformes.

**Decision:** Option C

---

## TD-11: Verificação de e-mails nos testes e2e

**Scope:** Backend

**Capability:** Serviço de envio de e-mails transacionais

**Context:** Depende do TD-04 e do TD-05. Os e2e dos fluxos de confirmação e reset precisam obter o token enviado por e-mail. A estratégia afeta `compose.yaml`, as variáveis `MAIL_*` do ambiente de teste e os helpers de teste. Em testes unitários (`*.spec.ts`), o mock do serviço de e-mail é convenção (skill `test-mock-external-services`) e não está em discussão aqui.

**Options:**

### Option A: Substituir o serviço de e-mail por um mock no `TestingModule`

- `overrideProvider(MailService)` captura chamadas e argumentos (incluindo o token).
- **Pros:** rápido e determinístico; sem dependência de infraestrutura.
- **Cons:** não exercita templates, transporte SMTP nem o listener assíncrono; o e2e deixa de ser ponta a ponta para o e-mail.

### Option B: SMTP real para o Mailpit + consulta à API HTTP do Mailpit

- Os testes enviam via SMTP para o serviço `mailpit` (host pelo nome do serviço no compose), buscam a mensagem pela API (`/api/v1/messages`), extraem o link e limpam a caixa entre specs.
- **Pros:** valida template, transporte e link real; consistente com a política do projeto de e2e com dependências reais (banco real).
- **Cons:** o envio assíncrono (TD-05) exige polling com timeout; precisa limpar a caixa entre suites (já roda `--runInBand`).

### Option C: Transporte em memória do Nodemailer (`jsonTransport`/`streamTransport`) no ambiente de teste

- Com `NODE_ENV=test`, o transporte não envia; as mensagens renderizadas ficam acessíveis a um helper de teste.
- **Pros:** exercita os templates sem infraestrutura; rápido.
- **Cons:** caminho de configuração específico de teste (código que só existe em teste); não valida a conectividade SMTP.

**Recommendation:** Option B — o projeto já roda e2e contra o PostgreSQL real em container, e o Mailpit (TD-04) já estará no compose, então a mesma filosofia vale para o e-mail sem caminhos de código exclusivos de teste. O polling é um helper pequeno.

**Decision:** Option B

---

## TD-12: Contrato de Endpoints, Payload de Cadastro e Modelagem Inicial (`User` e `Channel`)

**Scope:** Cross-layer

**Capability:** Transversal — covers: "Cadastro de usuário com e-mail e senha", "Criação automática do canal do usuário a partir do prefixo do e-mail", "Confirmação de conta via e-mail com link de ativação", "Login e controle de sessão do usuário", "Logout", "Recuperação de senha: solicitação via e-mail → link com token → redefinição"

**Context:** O `project-plan.md` define _"Cadastro de usuário com e-mail e senha"_ e _"Criação automática do canal do usuário a partir do prefixo do e-mail"_, enquanto a Fase 04 prevê edição de `nickname`, `name` e `description` do canal. Além disso, o **TD-02** armazena os tokens em cookies `httpOnly`, exigindo um endpoint para o frontend hidratar a sessão atual.

**Options:**

### Option A: Cadastro mínimo `{ email, password }`, `Channel` enxuto na Fase 02 e catálogo REST com `GET /auth/me`

- `POST /auth/register` recebe apenas `{ email, password }` (`201 Created`, `{ id, email, channel: { id, handle, name } }`). Entidade `User`: `id` (`uuid`, PK), `email` (`varchar(255)`, unique, lowercase), `passwordHash` (`varchar(255)`, `select: false`), `isConfirmed` (`boolean`, default `false`), `createdAt`, `updatedAt`. Entidade `Channel`: `id` (`uuid`, PK), `userId` (`uuid`, FK unique para `users.id`, 1:1), `handle` (`varchar(50)`, unique, TD-09), `name` (`varchar(100)`, inicializado com `handle`), `createdAt`, `updatedAt` (`nickname` e `description` ficam para a Fase 04). Catálogo completo: `POST /auth/confirmations` (`204`), `POST /auth/confirmations/resend` (`204`), `POST /auth/login` (`200`, cookies + `{ id, email, channel }`), `POST /auth/refresh` (`204`, rotaciona refresh e renova cookies), `POST /auth/logout` (`204`, revoga família e limpa cookies), `POST /auth/password-resets` (`204`), `POST /auth/password-resets/confirm` (`204`, redefine senha e revoga todos os refresh tokens) e `GET /auth/me` (`200`, autenticado via JWT guard global).
- **Pros:** Alinhado literalmente ao requisito de canal automático a partir do e-mail; aplica YAGNI em `Channel` (sem campos da Fase 04); `GET /auth/me` permite ao frontend hidratar sessão com cookies `httpOnly` sem expor tokens.
- **Cons:** Customização de nome/descrição do canal só fica disponível na Fase 04.

### Option B: Cadastro estendido com `channelName` / `handle` opcionais e modelagem completa de `Channel` desde a Fase 02

- `POST /auth/register` aceita campos adicionais opcionais de canal e já cria as colunas `nickname` e `description` na tabela `channels` durante a Fase 02.
- **Pros:** Evita uma migration incremental na Fase 04.
- **Cons:** Antecipa campos que pertencem à Fase 04 e adiciona validação/UX extra ao formulário de cadastro sem demanda na Fase 02.

**Recommendation:** Option A — mantém o cadastro mínimo `{ email, password }`, preserva YAGNI nas entidades `User` (`id`, `email`, `passwordHash`, `isConfirmed`, `createdAt`, `updatedAt`) e `Channel` (`id`, `userId`, `handle`, `name`, `createdAt`, `updatedAt` — sem `nickname`/`description` até a Fase 04) e fixa o contrato completo de endpoints (`POST /auth/register` → `201`, `POST /auth/confirmations` → `204`, `POST /auth/confirmations/resend` → `204`, `POST /auth/login` → `200`, `POST /auth/refresh` → `204`, `POST /auth/logout` → `204`, `POST /auth/password-resets` → `204`, `POST /auth/password-resets/confirm` → `204`, `GET /auth/me` → `200`) compatível com cookies `httpOnly` (TD-02).

**Decision:** Option A

---

## TD-13: Formato Padrão de Resposta de Erro (`ApiErrorEnvelope`)

**Scope:** Cross-layer

**Capability:** Transversal — covers: "Cadastro de usuário com e-mail e senha", "Confirmação de conta via e-mail com link de ativação", "Login e controle de sessão do usuário", "Recuperação de senha: solicitação via e-mail → link com token → redefinição"

**Context:** A Fase 01 expôs apenas `GET /health` (Terminus) sem definir um envelope de erro para o subprojeto `nestjs-project/`. As regras do repositório (`.agents/rules/nestjs-controllers.md`, `.agents/rules/nestjs-dtos.md`, `.agents/rules/nestjs-services.md`) exigem que services lancem exceções de domínio mapeadas por um `DomainExceptionFilter` para um envelope único (`ApiErrorEnvelope`).

**Options:**

### Option A: Envelope único `{ statusCode, error, message }` com códigos `SCREAMING_SNAKE_CASE` via `DomainExceptionFilter`

- Respostas de erro seguem `{ statusCode: number, error: string, message: string | string[] }`. Exceções de domínio usam códigos estáveis em `SCREAMING_SNAKE_CASE` no campo `error` (Error Catalog); erros de validação de DTO (`ValidationPipe` 400) retornam `error: "VALIDATION_ERROR"` e `message: string[]` do `class-validator`; erros inesperados retornam `500` com `error: "INTERNAL_SERVER_ERROR"` e `message: "Internal server error"` sem vazar detalhes internos.
- **Pros:** Contrato previsível e tipável no frontend (i18n/tratamento por `error` code estável); separa validação de DTO (`string[]`) de erro de domínio sem expor stack traces.
- **Cons:** Exige manter um `DomainExceptionFilter` global e mapear todas as exceções de domínio no Error Catalog.

### Option B: Formato padrão nativo do NestJS (`HttpException` default)

- Usa diretamente as exceções HTTP nativas do NestJS (`{ statusCode, message, error }` com `error` sendo a descrição HTTP textual como `"Bad Request"` / `"Conflict"`).
- **Pros:** Zero código de filter customizado.
- **Cons:** Não fornece códigos de erro de domínio estáveis para o frontend distinguir casos como `INVALID_CONFIRMATION_TOKEN` vs `VALIDATION_ERROR`, além de divergir das regras do repositório.

**Recommendation:** Option A — padroniza o contrato HTTP de erro entre backend e frontend como `{ statusCode: number, error: string, message: string | string[] }` via `DomainExceptionFilter`, usando códigos estáveis em `SCREAMING_SNAKE_CASE`, `VALIDATION_ERROR` com `string[]` para falhas de `ValidationPipe` (400) e `INTERNAL_SERVER_ERROR` genérico para 500 sem vazamento de detalhes.

**Decision:** Option A

---

## TD-14: Política de Senha

**Scope:** Backend

**Capability:** Transversal — covers: "Cadastro de usuário com e-mail e senha", "Recuperação de senha: solicitação via e-mail → link com token → redefinição"

**Context:** Precisa equilibrar segurança contra força bruta/DoS com usabilidade, alinhado ao hash `argon2id` (TD-03) e ao NIST SP 800-63B / OWASP Password Storage Cheat Sheet.

**Options:**

### Option A: Comprimento de 8 a 128 caracteres, sem composição obrigatória e sem `trim()`

- Exige comprimento mínimo de **8 caracteres** e máximo de **128 caracteres** (previne DoS de memória/CPU no `argon2id`), sem regras arbitrárias de composição (maiúsculas/símbolos obrigatórios) e preservando espaços intencionais fornecidos pelo usuário (sem `trim()`).
- **Pros:** Segue integralmente o NIST SP 800-63B e o OWASP Password Storage Cheat Sheet; protege `argon2id` contra payloads gigantes sem prejudicar passphrases.
- **Cons:** Permite senhas simples com >= 8 chars caso não haja bloqueio de senhas comuns (fora de escopo na Fase 02).

### Option B: Regras clássicas de composição (maiúscula, minúscula, número, símbolo) com limite de 72 bytes

- Exige classes de caracteres obrigatórias no DTO e limita em 72 caracteres/bytes.
- **Pros:** Familiar em sistemas legados.
- **Cons:** Contraria NIST SP 800-63B (induz padrões previsíveis pelos usuários); o limite de 72 bytes é legado do `bcrypt` e desnecessário com `argon2id`.

**Recommendation:** Option A — adota comprimento mínimo de 8 e máximo de 128 caracteres (protegendo `argon2id` contra DoS), sem regras arbitrárias de composição e sem `trim()`, em conformidade com NIST SP 800-63B e OWASP.

**Decision:** Option A

---

## TD-15: Limites de Rate Limiting (`@nestjs/throttler`)

**Scope:** Backend

**Capability:** Transversal — covers: "Cadastro de usuário com e-mail e senha", "Confirmação de conta via e-mail com link de ativação", "Login e controle de sessão do usuário", "Recuperação de senha: solicitação via e-mail → link com token → redefinição"

**Context:** O `@nestjs/throttler` (armazenamento em memória, chave por IP) protege rotas públicas e sensíveis de auth contra força bruta e enumeração.

**Options:**

### Option A: Limite global `60/60s` por IP com overrides estritos por endpoint sensível

- Define limite global padrão de `60` req / `60s` por IP e overrides via `@Throttle`: `POST /auth/login` (`5/60s`), `POST /auth/register` (`5/60s`), `POST /auth/password-resets` (`3/60s`), `POST /auth/confirmations/resend` (`3/60s`), `POST /auth/password-resets/confirm` (`5/60s`), `POST /auth/confirmations` (`10/60s`), `POST /auth/refresh` (`20/60s`). Em `NODE_ENV=test`, permite desabilitar por configuração (`THROTTLE_ENABLED=false` ou `skipIf`) mantendo specs dedicadas para validar o bloqueio `429`.
- **Pros:** Protege especificamente os vetores de brute force e spam de e-mail (3 req/min em envio de e-mail) sem restringir navegação normal (`GET /auth/me`); evita flakiness nos E2E sequenciais.
- **Cons:** Requer configuração explícita de `@Throttle` em cada rota de auth e flag dedicada para testes E2E.

### Option B: Apenas limite global uniforme sem overrides por endpoint

- Aplica um único teto global (ex.: `60/60s` ou `10/60s`) para toda a API sem granularidade por rota.
- **Pros:** Configuração mínima no `ThrottlerModule.forRoot`.
- **Cons:** Um limite alto (`60/60s`) não mitiga brute force em login/envio de e-mail; um limite baixo (`10/60s`) quebra fluxos legítimos de navegação.

**Recommendation:** Option A — usa `@nestjs/throttler` em memória com limite global `60/60s` por IP e overrides estritos (`POST /auth/login` `5/60s`, `POST /auth/register` `5/60s`, `POST /auth/password-resets` `3/60s`, `POST /auth/confirmations/resend` `3/60s`, `POST /auth/password-resets/confirm` `5/60s`, `POST /auth/confirmations` `10/60s`, `POST /auth/refresh` `20/60s`), com `THROTTLE_ENABLED=false` opcional em `NODE_ENV=test` e specs dedicadas para `429`.

**Decision:** Option A
**Libraries:** @nestjs/throttler

---

## Decisions Summary

| ID    | Scope       | Decision                                     | Recommendation                                                                           | Choice |
| ----- | ----------- | -------------------------------------------- | ---------------------------------------------------------------------------------------- | ------ |
| TD-01 | Backend     | Estratégia de sessão e revogação             | A — Access JWT `15m` + refresh opaco `7d` deslizante no DB com rotação                   | A      |
| TD-02 | Cross-layer | Transporte dos tokens (contrato de sessão)   | A — Cookies `httpOnly` (`Path=/`, refresh `Path=/auth`), `Secure` condicional            | A      |
| TD-03 | Backend     | Hash de senha                                | A — `argon2id`                                                                           | A      |
| TD-04 | Backend     | Biblioteca/templates de e-mail e SMTP de dev | A — `@nestjs-modules/mailer` + Handlebars + Mailpit                                      | A      |
| TD-05 | Backend     | Modo de entrega dos e-mails                  | B — Assíncrono in-process via `@nestjs/event-emitter`                                    | B      |
| TD-06 | Backend     | Tokens de confirmação e reset                | A — Token opaco (`24h` / `1h`), hash SHA-256 em `user_tokens` com consumo atômico        | A      |
| TD-07 | Cross-layer | Destino dos links de e-mail                  | A — Página do frontend que chama `POST` na API                                           | A      |
| TD-08 | Backend     | Criação automática do canal                  | A — Mesma transação (User + Channel + UserToken) orquestrada no registro                 | A      |
| TD-09 | Backend     | Unicidade do handle do canal                 | B — Normalização NFD + sanitização + fallback + sufixo base36 em colisão                 | B      |
| TD-10 | Cross-layer | Política de enumeração e respostas de erro   | C — Híbrido: recuperação/reenvio `204`, login `401`/`403`, cadastro `409`                | C      |
| TD-11 | Backend     | Verificação de e-mails nos e2e               | B — SMTP real para Mailpit + API HTTP                                                    | B      |
| TD-12 | Cross-layer | Contrato de endpoints e modelagem inicial    | A — `register` `{ email, password }`, `Channel` enxuto, `GET /auth/me`                   | A      |
| TD-13 | Cross-layer | Formato padrão de erro (`ApiErrorEnvelope`)  | A — `{ statusCode, error, message }` via `DomainExceptionFilter`                         | A      |
| TD-14 | Backend     | Política de senha                            | A — 8 a 128 caracteres (NIST 800-63B / OWASP), sem trim                                  | A      |
| TD-15 | Backend     | Rate limiting (`@nestjs/throttler`)          | A — Global `60/60s` + limites estritos por endpoint sensível                             | A      |

## Notas

- **Candidatos resolvidos por skill / convenção:** biblioteca de autenticação (`@nestjs/jwt` + `@nestjs/passport`), validação de DTOs (`class-validator` + `class-transformer`), rate limiting (`@nestjs/throttler` em memória), guard global `APP_GUARD` com `@Public()` (doc oficial do Nest e `.agents/rules/nestjs-controllers.md`), documentação OpenAPI com `@nestjs/swagger` e `ApiErrorEnvelope` (`.agents/rules/nestjs-controllers.md` e `.agents/rules/nestjs-dtos.md`), e `assets` no `nest-cli.json` para templates `.hbs` e plugin Swagger.
- **Pré-requisito da Fase 01:** Fase 01 concluída em `nestjs-project/` (TypeORM, `@nestjs/config`, Zod, migrations e seeds prontos).
- **Slice irmão pendente:** `auth-frontend` (bullet "Telas de cadastro, login, confirmação de conta e recuperação de senha") vai consumir TD-02, TD-07, TD-10, TD-12 e TD-13 como herança.
