COMPOSE := docker compose -f nestjs-project/compose.yaml
API_EXEC := $(COMPOSE) exec nestjs-api
API_EXEC_T := $(COMPOSE) exec -T nestjs-api
DB_EXEC := $(COMPOSE) exec db
DB_EXEC_T := $(COMPOSE) exec -T db
API_LOG := /tmp/nestjs-api.log

WEB_COMPOSE := docker compose -f next-frontend/compose.yaml
WEB_EXEC := $(WEB_COMPOSE) exec next-frontend
WEB_EXEC_T := $(WEB_COMPOSE) exec -T next-frontend
WEB_LOG := /tmp/next-frontend.log

.DEFAULT_GOAL := help

.PHONY: help up down down-v restart rebuild ps logs \
	api-dev api-debug api-stop api-logs api-status api-build api-shell \
	web-dev web-stop web-logs web-status web-build web-shell web-openapi \
	db-shell db-tables migration-run migration-revert seed \
	test test-cov test-e2e lint format typecheck check \
	web-test web-lint web-typecheck web-check check-all

help: ## Lista os comandos disponíveis
	@awk 'BEGIN {FS = ":.*## "; printf "\nUso:\n  make \033[36m<alvo>\033[0m\n\nAlvos:\n"} /^[a-zA-Z0-9_-]+:.*?## / { printf "  \033[36m%-18s\033[0m %s\n", $$1, $$2 }' $(MAKEFILE_LIST)

# ==============================================================================
# Ambiente Docker
# ==============================================================================

up: ## Sobe todos os containers em background (db, mailpit, api e frontend)
	@echo "-> Subindo containers do ambiente..."
	@$(COMPOSE) up -d
	@$(WEB_COMPOSE) up -d
	@echo "-> Ambiente ativo:"
	@echo "   - PostgreSQL : localhost:5432 (serviço: db)"
	@echo "   - Mailpit    : http://localhost:8025"
	@echo "   - API        : container ativo (execute 'make api-dev' para iniciar o NestJS)"
	@echo "   - Frontend   : container ativo (execute 'make web-dev' para iniciar o Next.js)"

down: ## Derruba os containers preservando volumes
	@echo "-> Derrubando containers (volumes preservados)..."
	@$(WEB_COMPOSE) down
	@$(COMPOSE) down
	@echo "-> Ambiente encerrado."

down-v: ## Derruba os containers e remove volumes (apaga dados do banco)
	@echo "-> Derrubando containers e removendo volumes..."
	@$(WEB_COMPOSE) down -v
	@$(COMPOSE) down -v
	@echo "-> Ambiente e volumes removidos."

restart: ## Reinicia os containers
	@echo "-> Reiniciando containers..."
	@$(COMPOSE) restart
	@$(WEB_COMPOSE) restart
	@echo "-> Containers reiniciados."

rebuild: ## Reconstrói as imagens e sobe os containers em background
	@echo "-> Reconstruindo imagens e subindo containers..."
	@$(COMPOSE) up -d --build
	@$(WEB_COMPOSE) up -d --build
	@echo "-> Rebuild concluído e ambiente ativo."

ps: ## Exibe o status dos containers
	@echo "-> Status dos containers:"
	@$(COMPOSE) ps
	@$(WEB_COMPOSE) ps

logs: ## Acompanha os logs dos containers (Ctrl+C para sair)
	@echo "-> Exibindo logs dos containers (Ctrl+C para sair)..."
	@$(COMPOSE) logs -f

# ==============================================================================
# API NestJS (executado dentro do container nestjs-api)
# ==============================================================================

api-dev: ## Inicia a API em modo watch em background
	@echo "-> Iniciando API NestJS em modo watch (background)..."
	@$(API_EXEC_T) sh -c "pkill -f '[n]est start|[d]ist/main' 2>/dev/null || true"
	@$(COMPOSE) exec -d nestjs-api sh -c "npm run start:dev > $(API_LOG) 2>&1"
	@echo "-> API iniciada em background:"
	@echo "   - URL        : http://localhost:3000"
	@echo "   - Health     : http://localhost:3000/health"
	@echo "   - Swagger    : http://localhost:3000/docs"
	@echo "   - Logs       : make api-logs"
	@echo "   - Parar      : make api-stop"

api-debug: ## Inicia a API em modo debug watch em background
	@echo "-> Iniciando API NestJS em modo debug (background)..."
	@$(API_EXEC_T) sh -c "pkill -f '[n]est start|[d]ist/main' 2>/dev/null || true"
	@$(COMPOSE) exec -d nestjs-api sh -c "npm run start:debug > $(API_LOG) 2>&1"
	@echo "-> API em modo debug iniciada em background:"
	@echo "   - URL        : http://localhost:3000"
	@echo "   - Logs       : make api-logs"
	@echo "   - Parar      : make api-stop"

api-stop: ## Para o processo da API em execução no container
	@echo "-> Parando processo da API..."
	@$(API_EXEC_T) sh -c "pkill -f '[n]est start|[d]ist/main' 2>/dev/null || true"
	@echo "-> API parada."

api-logs: ## Acompanha os logs da API em background (Ctrl+C para sair)
	@echo "-> Acompanhando logs da API em $(API_LOG) (Ctrl+C para sair)..."
	@$(API_EXEC) sh -c "touch $(API_LOG) && tail -n 50 -f $(API_LOG)"

api-status: ## Verifica se o processo da API está rodando e saudável
	@echo "-> Processos Node/NestJS no container:"
	@$(API_EXEC_T) sh -c "pgrep -af 'nest|node.*dist/main' || echo '   (nenhum processo da API em execução)'"
	@echo "-> Health check:"
	@$(API_EXEC_T) sh -c "curl -s http://localhost:3000/health || echo '   (API não está respondendo na porta 3000)'"
	@echo ""

api-build: ## Compila a API (npm run build)
	@echo "-> Compilando API..."
	@$(API_EXEC_T) npm run build
	@echo "-> Build concluído."

api-shell: ## Abre um shell bash no container da API
	@echo "-> Abrindo shell no container nestjs-api..."
	@$(API_EXEC) bash

# ==============================================================================
# Frontend Next.js (executado dentro do container next-frontend)
# ==============================================================================

web-dev: ## Inicia o Next.js em modo dev em background
	@echo "-> Iniciando Next.js em modo dev (background)..."
	@$(WEB_EXEC_T) sh -c "pkill -f '[n]ext dev|[n]ext-server' 2>/dev/null || true"
	@$(WEB_COMPOSE) exec -d next-frontend sh -c "npm run dev > $(WEB_LOG) 2>&1"
	@echo "-> Frontend iniciado em background:"
	@echo "   - URL        : http://localhost:3001"
	@echo "   - Logs       : make web-logs"
	@echo "   - Parar      : make web-stop"

web-stop: ## Para o processo do Next.js em execução no container
	@echo "-> Parando processo do Next.js..."
	@$(WEB_EXEC_T) sh -c "pkill -f '[n]ext dev|[n]ext-server' 2>/dev/null || true"
	@echo "-> Frontend parado."

web-logs: ## Acompanha os logs do Next.js em background (Ctrl+C para sair)
	@echo "-> Acompanhando logs do Next.js em $(WEB_LOG) (Ctrl+C para sair)..."
	@$(WEB_EXEC) sh -c "touch $(WEB_LOG) && tail -n 50 -f $(WEB_LOG)"

web-status: ## Verifica se o processo do Next.js está rodando e respondendo
	@echo "-> Processos Node/Next.js no container:"
	@$(WEB_EXEC_T) sh -c "pgrep -af 'next|node.*next' || echo '   (nenhum processo do Next.js em execução)'"
	@echo "-> Health check:"
	@$(WEB_EXEC_T) node -e "fetch('http://localhost:3000').then(r => console.log('   HTTP', r.status)).catch(() => console.log('   (Frontend não está respondendo na porta 3000)'))"

web-build: ## Compila o Next.js para produção (npm run build)
	@echo "-> Compilando Next.js..."
	@$(WEB_EXEC_T) npm run build
	@echo "-> Build concluído."

web-shell: ## Abre um shell bash no container do frontend
	@echo "-> Abrindo shell no container next-frontend..."
	@$(WEB_EXEC) bash

web-openapi: ## Regenera os tipos OpenAPI do frontend a partir do nestjs-project/openapi.json
	@echo "-> Gerando tipos OpenAPI em next-frontend/lib/api/schema.d.ts..."
	@$(WEB_EXEC_T) npm run openapi:types
	@echo "-> Tipos OpenAPI atualizados."

# ==============================================================================
# Banco de Dados & Migrations (executado dentro dos containers db / nestjs-api)
# ==============================================================================

db-shell: ## Abre o psql no banco streamtube dentro do container db
	@echo "-> Conectando ao PostgreSQL (banco: streamtube)..."
	@$(DB_EXEC) psql -U streamtube -d streamtube

db-tables: ## Lista as tabelas do banco streamtube
	@echo "-> Tabelas no banco streamtube (schema public):"
	@$(DB_EXEC_T) psql -U streamtube -d streamtube -c "\dt"

migration-run: ## Executa as migrations pendentes do TypeORM
	@echo "-> Executando migrations..."
	@$(API_EXEC_T) npm run migration:run
	@echo "-> Migrations aplicadas."

migration-revert: ## Reverte a última migration do TypeORM
	@echo "-> Revertendo última migration..."
	@$(API_EXEC_T) npm run migration:revert
	@echo "-> Migration revertida."

seed: ## Executa os seeds no banco de dados
	@echo "-> Executando seeds..."
	@$(API_EXEC_T) npm run seed
	@echo "-> Seeds concluídos."

# ==============================================================================
# Qualidade & Testes (executado dentro do container nestjs-api)
# ==============================================================================

test: ## Executa testes unitários e de integração (vitest run)
	@echo "-> Executando testes unitários e de integração..."
	@$(API_EXEC_T) npm test

test-cov: ## Executa testes com cobertura
	@echo "-> Executando testes com cobertura..."
	@$(API_EXEC_T) npm run test:cov

test-e2e: ## Executa testes end-to-end (vitest e2e)
	@echo "-> Executando testes E2E..."
	@$(API_EXEC_T) npm run test:e2e

lint: ## Executa o linter (oxlint)
	@echo "-> Executando linter (oxlint)..."
	@$(API_EXEC_T) npm run lint
	@echo "-> Lint OK."

format: ## Formata o código com Prettier
	@echo "-> Formatando código com Prettier..."
	@$(API_EXEC_T) npm run format
	@echo "-> Formatação concluída."

typecheck: ## Verifica tipos TypeScript (tsc --noEmit)
	@echo "-> Verificando tipos TypeScript..."
	@$(API_EXEC_T) npx tsc --noEmit
	@echo "-> Typecheck OK."

check: typecheck lint test test-e2e ## Roda todas as verificações da API (typecheck, lint, test, test-e2e)
	@echo "-> Todas as verificações da API passaram!"

# ==============================================================================
# Qualidade & Testes — Frontend (executado dentro do container next-frontend)
# ==============================================================================

web-test: ## Executa testes unitários e de integração do frontend (vitest run)
	@echo "-> Executando testes do frontend..."
	@$(WEB_EXEC_T) npm test

web-lint: ## Executa o linter do frontend (eslint)
	@echo "-> Executando linter do frontend (eslint)..."
	@$(WEB_EXEC_T) npm run lint
	@echo "-> Lint do frontend OK."

web-typecheck: ## Verifica tipos TypeScript do frontend (tsc --noEmit)
	@echo "-> Verificando tipos TypeScript do frontend..."
	@$(WEB_EXEC_T) npx tsc --noEmit
	@echo "-> Typecheck do frontend OK."

web-check: web-typecheck web-lint web-test web-build ## Roda todas as verificações do frontend (typecheck, lint, test, build)
	@echo "-> Todas as verificações do frontend passaram!"

check-all: check web-check ## Roda todas as verificações (API e Frontend)
	@echo "-> Todas as verificações (API e Frontend) passaram!"
