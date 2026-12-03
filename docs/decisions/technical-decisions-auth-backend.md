---
scope_type: phase
related_phases: [2]
status: finalized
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

**Recommendation:** Option A — dá revogação real (logout, troca de senha, detecção de roubo de refresh) usando só o PostgreSQL que já existe, e mantém o padrão `@nestjs/jwt` + Passport da skill. A janela de até 15 min do access é aceitável para uma plataforma de vídeo. Valores sugeridos: access 15 min, refresh 7 dias deslizante.

**Decision:** Opção A

---

## TD-02: Transporte e armazenamento dos tokens entre API e Frontend (contrato de sessão)

**Scope:** Cross-layer

**Capability:** Login e controle de sessão do usuário

**Context:** Depende do TD-01. Define como a API entrega os tokens e como o cliente os reapresenta. No backend, afeta o formato das respostas de login/refresh/logout, o extractor do Passport, CORS (`credentials`) e o CSRF. No frontend (slice futuro), afeta se Server Components e middleware do Next.js conseguem saber se o usuário está autenticado.

**Options:**

### Option A: Os dois tokens em cookies `httpOnly`

- A API faz `Set-Cookie` do access (`Path=/`) e do refresh (`Path=/auth/refresh`), ambos `HttpOnly; Secure; SameSite=Lax`. O body de login retorna só os dados do usuário. O guard extrai o access do cookie.
- **Pros:** os tokens nunca ficam acessíveis ao JS (resistente a XSS); o Next.js lê os cookies no servidor (RSC/middleware) e protege rotas sem flash; o frontend não precisa de código de gerência de token.
- **Cons:** exige mitigação de CSRF (SameSite=Lax + exigir `Content-Type: application/json` nas mutações); requer `cookie-parser` e CORS com credenciais; frontend e API precisam ficar no mesmo site (OK em dev: `localhost` com portas diferentes); RSC precisa repassar o cookie ao chamar a API.

### Option B: `Authorization: Bearer` + tokens no body JSON

- O login retorna `{ accessToken, refreshToken }`; o cliente guarda os tokens e envia o header. É o padrão literal da doc do Nest.
- **Pros:** zero CSRF; trivial de testar com supertest e de consumir de clientes não-browser.
- **Cons:** o frontend precisa guardar os tokens (localStorage é vulnerável a XSS; em memória perde no reload); o Next.js no servidor não enxerga a sessão sem um cookie próprio, o que leva a reinventar a Option A no frontend.

### Option C: Híbrido — access no body/header (memória), refresh em cookie `httpOnly`

- O refresh fica em cookie restrito a `/auth/refresh`; o access volta no body e o cliente o mantém em memória e envia via `Authorization`.
- **Pros:** o refresh fica protegido contra XSS; o access não sofre CSRF.
- **Cons:** dois mecanismos para manter; o servidor Next.js ainda não vê o access (precisa de um refresh no SSR a cada navegação); maior complexidade no frontend.

**Recommendation:** Option A — com o frontend em Next.js (SSR/RSC/middleware), cookies `httpOnly` são o único transporte que o servidor do Next lê nativamente e que não expõe o token ao JS. O CSRF fica coberto por SameSite=Lax + exigência de JSON, sem token anti-CSRF. Para testes e2e, o supertest lida bem com `Set-Cookie`.

**Decision:** Opção A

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

**Decision:** Opção A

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

**Decision:** Opção A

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

**Decision:** Opção B

---

## TD-06: Tokens de uso único para confirmação de conta e redefinição de senha

**Scope:** Backend

**Capability:** Transversal — covers: "Confirmação de conta via e-mail com link de ativação", "Recuperação de senha: solicitação via e-mail → link com token → redefinição"

**Context:** Os dois fluxos enviam um link com token por e-mail. É preciso decidir o formato do token, onde ele é persistido, a expiração e a garantia de uso único. A decisão define o schema (tabela nova ou não) e as regras de segurança dos dois fluxos.

**Options:**

### Option A: Token opaco aleatório com hash SHA-256 em tabela única com `purpose`

- `randomBytes(32)` vai no link (base64url); a tabela `user_tokens` (userId, purpose `email_confirmation|password_reset`, tokenHash, expiresAt, usedAt) guarda só o hash. Consumir marca `usedAt`; um novo pedido invalida os anteriores do mesmo propósito.
- **Pros:** uso único garantido e auditável; um vazamento do banco não expõe tokens válidos; revogação trivial; uma tabela serve aos dois fluxos.
- **Cons:** uma tabela a mais e uma rotina de limpeza de expirados.

### Option B: JWT assinado stateless (com `purpose`; reset vinculado ao hash atual da senha)

- O token é um JWT com `sub`, `purpose` e `exp`; no reset, a chave de assinatura inclui o hash atual da senha, o que invalida o token depois do uso.
- **Pros:** sem tabela; validação sem I/O de token.
- **Cons:** a confirmação não tem uso único natural (fica idempotente, aceitável) e não dá para invalidar tokens anteriores; o truque da chave derivada é sutil e fácil de errar; tokens longos na URL.

### Option C: Código numérico de 6 dígitos (OTP) com hash em tabela

- O usuário digita um código recebido por e-mail em vez de clicar num link.
- **Pros:** funciona entre dispositivos.
- **Cons:** contraria o requisito literal ("link de ativação", "link com token"); espaço pequeno, que exige rate limit e contagem de tentativas rígidos.

**Recommendation:** Option A — é o padrão do OWASP Forgot Password Cheat Sheet: uso único real, invalidação de pedidos anteriores e hash em repouso, usando só PostgreSQL. Políticas sugeridas: confirmação expira em 24 h, reset em 1 h; um reset concluído revoga todos os refresh tokens (TD-01).

**Decision:** Opção A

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

**Decision:** Opção A

---

## TD-08: Criação automática do canal — momento e mecanismo

**Scope:** Backend

**Capability:** Criação automática do canal do usuário a partir do prefixo do e-mail

**Context:** Todo usuário precisa ter um canal (as Fases 03, 04 e 06 assumem isso). O `AGENTS.md` exige que cada módulo seja dono das próprias entidades: o `UsersModule` não deve criar `Channel`. É preciso decidir se usuário e canal nascem de forma atômica e quem orquestra.

**Options:**

### Option A: Mesma transação do cadastro, orquestrada por um serviço de aplicação

- Um serviço de registro (no `AuthModule`) abre a transação e chama `UsersService.create` e `ChannelsService.createForUser`, passando o `EntityManager`; cada módulo persiste a própria entidade.
- **Pros:** atomicidade — nunca existe usuário sem canal; respeita SRP (o `ChannelsModule` é dono do canal); erro de handle (TD-09) faz rollback do cadastro.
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

**Decision:** Opção A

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

- Mesma normalização; em colisão, gera `joao-x7k2` (4 a 6 caracteres base36) e tenta de novo na violação de unique constraint.
- **Pros:** sem query de varredura; a corrida se resolve naturalmente pelo retry; o primeiro usuário mantém o handle limpo.
- **Cons:** o sufixo é menos amigável; o usuário só ajusta o nickname na Fase 04.

**Recommendation:** Option B — operacionalmente mais simples (só o unique constraint + retry, sem varredura) e a diferença de UX é pequena, já que a Fase 04 permite editar o nickname. As duas opções são equivalentes em segurança; se handles numéricos forem preferidos por estética, a Option A também atende.

**Decision:** Opção B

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

- Cadastro: 409 explícito (a enumeração pelo cadastro é inerente à UX e fica mitigada por rate limit). Recuperação e reenvio: sempre 202. Login: 401 genérico para credenciais inválidas; 403 `ACCOUNT_NOT_CONFIRMED` **só depois** de a senha ser validada.
- **Pros:** fecha os vetores de enumeração sem custo de UX (o 403 só aparece para quem sabe a senha); o frontend consegue oferecer "reenviar confirmação".
- **Cons:** o cadastro continua enumerável (aceito conscientemente).

**Recommendation:** Option C — segue o equilíbrio do OWASP Authentication Cheat Sheet: respostas genéricas onde a enumeração é gratuita (recuperação, login) e explícitas onde esconder destrói a UX sem ganho real (cadastro). Combina com o envio assíncrono do TD-05 para manter tempos de resposta uniformes.

**Decision:** Opção C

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

**Decision:** Opção B

---

## Decisions Summary

| ID    | Scope       | Decision                                     | Recommendation                                            | Choice |
| ----- | ----------- | -------------------------------------------- | --------------------------------------------------------- | ------ |
| TD-01 | Backend     | Estratégia de sessão e revogação             | A — Access JWT 15 min + refresh opaco no DB com rotação   | A      |
| TD-02 | Cross-layer | Transporte dos tokens (contrato de sessão)   | A — Ambos em cookies `httpOnly` SameSite=Lax              | A      |
| TD-03 | Backend     | Hash de senha                                | A — argon2id                                              | A      |
| TD-04 | Backend     | Biblioteca/templates de e-mail e SMTP de dev | A — `@nestjs-modules/mailer` + Handlebars + Mailpit       | A      |
| TD-05 | Backend     | Modo de entrega dos e-mails                  | B — Assíncrono in-process via `@nestjs/event-emitter`     | B      |
| TD-06 | Backend     | Tokens de confirmação e reset                | A — Token opaco, hash SHA-256 em tabela com `purpose`     | A      |
| TD-07 | Cross-layer | Destino dos links de e-mail                  | A — Página do frontend que chama `POST` na API            | A      |
| TD-08 | Backend     | Criação automática do canal                  | A — Mesma transação, orquestrada pelo serviço de registro | A      |
| TD-09 | Backend     | Unicidade do handle do canal                 | B — Normalização + sufixo aleatório curto em colisão      | B      |
| TD-10 | Cross-layer | Política de enumeração (contrato de erros)   | C — Híbrido: recuperação/login genéricos, cadastro 409    | C      |
| TD-11 | Backend     | Verificação de e-mails nos e2e               | B — SMTP real para Mailpit + API HTTP                     | B      |

## Notas

- **Candidatos descartados (resolvidos por skill / convenção, teste (d)+(a)):** biblioteca de autenticação (`@nestjs/jwt` + `@nestjs/passport`, `security-auth-jwt`), validação de DTOs (`class-validator`, `security-validate-all-input`), rate limiting (`@nestjs/throttler` em memória, `security-rate-limiting`; os limites por endpoint ficam para o `implement`), guard global com `@Public()` (doc oficial do Nest).
- **Pré-requisito da Fase 01:** TypeORM, `@nestjs/config` e a estrutura de migrations ainda não estão instalados em `nestjs-project/`. Terminar a Fase 01 antes da implementação deste slice.
- **Slice irmão pendente:** `auth-frontend` (bullet "Telas de cadastro, login, confirmação de conta e recuperação de senha") vai consumir TD-02, TD-07 e TD-10 como herança.
