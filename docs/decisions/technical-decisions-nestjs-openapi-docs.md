---
scope_type: ad-hoc
related_phases: []
status: decided
date: 2026-12-09
scope_description: "Decisões pendentes de documentação OpenAPI no NestJS: exportação de openapi.json para contrato FE↔BE, política de exposição por ambiente e interface de visualização."
---

# Technical Decisions — OpenAPI Documentation & Contract Sync (NestJS)

_Subprojects in scope:_

- `nestjs-project/` — já possui `@nestjs/swagger` (`^12.1.3`) e plugin CLI configurados com Swagger UI em `/docs`; recebe decisões de exportação do spec, política de exposição por ambiente e UI.
- `next-frontend/` — ainda não inicializado; coberto pela decisão Cross-layer de sincronização de contrato OpenAPI (`TD-01`).

---

## TD-01: Exportação do artefato `openapi.json` e sincronização de contrato Backend ↔ Frontend

**Scope:** Cross-layer

**Trigger:** Definir como o spec OpenAPI gerado pelo NestJS será disponibilizado e consumido para manter o contrato de tipos entre backend (`nestjs-project/`) e frontend (`next-frontend/`).

**Context:** Atualmente `nestjs-project/src/main.ts` expõe o documento OpenAPI apenas em runtime via `SwaggerModule.setup('docs', app, documentFactory)`, sem gerar um arquivo estático `openapi.json`. Com a futura inicialização do `next-frontend/`, é necessário definir se o frontend consumirá tipos gerados a partir de um `openapi.json` versionado/exportado ou se os contratos continuarão manuais.

**Options:**

### Option A: Script de geração estática (`nestjs-project/openapi.json`) + codegen no frontend (`openapi-typescript`)

- Um script no `nestjs-project/` (usando `NestFactory.create` ou `Test.createTestingModule` / app context sem `listen`, ou extração via runtime) grava `nestjs-project/openapi.json` no subprojeto produtor. Quando `next-frontend/` for inicializado, gera tipos TypeScript a partir desse arquivo com `openapi-typescript`.
- **Pros:** Contrato único versionado sem depender da API rodando durante o build do frontend; evita drift entre DTOs do NestJS e clientes `fetch` do Next.js; subprojeto produtor é dono do artefato.
- **Cons:** Exige disciplina (ou check em CI) para regenerar `openapi.json` sempre que DTOs ou controllers mudarem.

### Option B: Consumo apenas em runtime (`/docs-json`) sem artefato estático no repositório

- O `@nestjs/swagger` já expõe o JSON em `/docs-json` quando a API está em execução; ferramentas ou desenvolvedores consultam essa URL sob demanda, mantendo tipos no frontend escritos manualmente ou gerados localmente contra a API rodando.
- **Pros:** Zero artefatos gerados no Git e nenhum script adicional de exportação no `nestjs-project/`.
- **Cons:** Exige a API em execução para qualquer geração ou validação de contrato; maior risco de drift silencioso entre backend e frontend.

### Option C: Transcrição manual de tipos no frontend usando apenas a UI `/docs` como referência

- Não há geração automática de `openapi.json` nem codegen no frontend; a documentação OpenAPI serve exclusivamente para consulta humana e testes manuais no `/docs`, enquanto o `next-frontend/` define suas interfaces TypeScript manualmente.
- **Pros:** Simplicidade máxima no curto prazo e zero acoplamento de build entre subprojetos.
- **Cons:** Duplicação de definições de payload/erro entre NestJS e Next.js; divergências de contrato só são descobertas em runtime ou em testes e2e.

**Recommendation:** Option A — gerar `nestjs-project/openapi.json` via script e usar `openapi-typescript` no `next-frontend/` garante sincronização de schema e contrato OpenAPI sem exigir a API rodando em builds do frontend, mantendo o artefato gerado dentro do subprojeto produtor.

**Decision:** Option A

**Libraries:** @nestjs/swagger, openapi-typescript

**Revisions:**

- **2026-12-09:** Exigir decorators `@nestjs/swagger` (`@ApiOperation`, `@ApiResponse`, `@ApiProperty`, `@ApiCookieAuth`) nos controllers/DTOs para enriquecer `openapi.json`. _Rationale:_ o `openapi.json` gerado apenas pelo plugin CLI ficou genérico, sem detalhes de parâmetros de request, payloads de response, schemas de erro (`ApiErrorEnvelope`) nem status codes explícitos.

---

## TD-02: Política de exposição da documentação OpenAPI (`/docs` e `/docs-json`) por ambiente

**Scope:** Backend

**Trigger:** Definir em quais ambientes a rota `/docs` (e o JSON OpenAPI) deve ficar habilitada na API NestJS e como controlar essa exposição.

**Context:** Em `nestjs-project/src/main.ts`, `SwaggerModule.setup('docs', app, documentFactory)` é executado incondicionalmente no bootstrap, expondo todas as rotas, schemas e modelos de autenticação da API sem restrição de ambiente. Como o projeto segue validação de variáveis de ambiente com Zod (`src/config/env.validation.ts`) e `.env` na raiz do monorepo, a política de exposição precisa ser explícita.

**Options:**

### Option A: Habilitada por padrão apenas fora de produção (`NODE_ENV !== 'production'`), com override por flag (`SWAGGER_ENABLED`)

- No `main.ts`, a montagem do `SwaggerModule` ocorre somente quando `NODE_ENV !== 'production'` ou quando `SWAGGER_ENABLED=true` está explicitamente definido nas variáveis de ambiente validadas pelo Zod.
- **Pros:** Evita exposição pública acidental da superfície interna da API em produção, mantendo `/docs` ativo automaticamente em `development` e `test` sem configuração extra, e permitindo opt-in controlado se necessário.
- **Cons:** Requer adicionar uma variável opcional (`SWAGGER_ENABLED`) ao schema de validação e ao `.env.example`.

### Option B: Sempre habilitada em todos os ambientes (incluindo produção)

- Mantém `SwaggerModule.setup('docs', ...)` sempre ativo no `main.ts`, independentemente de `NODE_ENV`.
- **Pros:** Nenhuma configuração adicional de ambiente ou condicional no bootstrap.
- **Cons:** Expõe continuamente o mapa completo de endpoints, DTOs e detalhes internos em ambiente de produção.

### Option C: Sempre habilitada, porém protegida por Basic Auth em produção

- Mantém `/docs` ativo em produção, adicionando um middleware de HTTP Basic Auth antes do `SwaggerModule.setup` quando `NODE_ENV === 'production'`, exigindo usuário/senha via variáveis de ambiente.
- **Pros:** Permite consulta em produção para debugging controlado sem expor publicamente.
- **Cons:** Adiciona credenciais extras no `.env`, middleware específico e complexidade operacional desnecessária caso o artefato `openapi.json` já exista no repositório.

**Recommendation:** Option A — desabilitar `/docs` em produção por padrão (`NODE_ENV !== 'production'`) com opt-in via `SWAGGER_ENABLED` oferece segurança por padrão sem atrapalhar o fluxo local em desenvolvimento.

**Decision:** Option A

**Libraries:** @nestjs/swagger, zod

---

## TD-03: Interface de visualização interativa do OpenAPI (Swagger UI vs Scalar)

**Scope:** Backend

**Trigger:** Definir qual interface web será servida em `/docs` no NestJS para visualização e teste interativo dos endpoints documentados.

**Context:** O `nestjs-project` já possui `@nestjs/swagger` (`^12.1.3`) configurado com o Swagger UI padrão em `/docs` e usa cookies `httpOnly` (`access_token`) para autenticação (`auth-backend/TD-02` e `main.ts`). Existe a opção de manter o Swagger UI nativo ou adotar o Scalar (`@scalar/nestjs-api-reference`).

**Options:**

### Option A: Manter Swagger UI padrão do `@nestjs/swagger`

- Utiliza a UI já embutida no `@nestjs/swagger` sem instalar pacotes adicionais; a rota `/docs` e `/docs-json` funcionam nativamente com `SwaggerModule.setup`.
- **Pros:** Zero novas dependências para manter na atualização do NestJS 12; já está funcionando no `main.ts` atual e é amplamente conhecido.
- **Cons:** Interface visual mais datada e menor ergonomia para navegação em APIs maiores quando comparada ao Scalar.

### Option B: Adotar Scalar (`@scalar/nestjs-api-reference`) sobre o documento do `@nestjs/swagger`

- Continua gerando o documento OpenAPI com `SwaggerModule.createDocument(...)`, mas substitui a UI em `/docs` pelo middleware `@scalar/nestjs-api-reference` (`apiReference`).
- **Pros:** Interface moderna, busca rápida, client HTTP integrado mais ergonômico e bom suporte a múltiplos exemplos e esquemas de segurança.
- **Cons:** Adiciona uma dependência externa de UI ao `nestjs-project/` que precisa acompanhar compatibilidade com Express 5 / NestJS 12 e exige desabilitar a UI padrão do Swagger (`swaggerUiEnabled: false` ou só expor `jsonDocumentUrl`).

**Recommendation:** Option A — manter o Swagger UI padrão do `@nestjs/swagger` evita dependências adicionais e atende plenamente às necessidades atuais de documentação e teste local sem custo de manutenção extra.

**Decision:** Option A

**Libraries:** @nestjs/swagger

---

## Decisions Summary

| ID    | Scope       | Decision                                                           | Recommendation | Choice      |
| ----- | ----------- | ------------------------------------------------------------------ | -------------- | ----------- |
| TD-01 | Cross-layer | Exportação de `openapi.json` e sincronização de contrato FE ↔ BE   | Option A       | Option A    |
| TD-02 | Backend     | Política de exposição da documentação OpenAPI por ambiente         | Option A       | Option A    |
| TD-03 | Backend     | Interface de visualização interativa do OpenAPI (Swagger UI vs Scalar) | Option A   | Option A    |
