COMPOSE := docker compose -f nestjs-project/compose.yaml
API_EXEC := $(COMPOSE) exec nestjs-api
API_EXEC_T := $(COMPOSE) exec -T nestjs-api
DB_EXEC := $(COMPOSE) exec db
DB_EXEC_T := $(COMPOSE) exec -T db
API_LOG := /tmp/nestjs-api.log

.DEFAULT_GOAL := help

.PHONY: help up down down-v restart rebuild ps logs \
	api-dev api-debug api-stop api-logs api-status api-build api-shell \
	db-shell db-tables migration-run migration-revert seed \
	test test-cov test-e2e lint format typecheck check

help: ## Lista os comandos disponíveis
	@awk 'BEGIN {FS = ":.*## "; printf "\nUso:\n  make \033[36m<alvo>\033[0m\n\nAlvos:\n"} /^[a-zA-Z0-9_-]+:.*?## / { printf "  \033[36m%-18s\033[0m %s\n", $$1, $$2 }' $(MAKEFILE_LIST)

# ==============================================================================
# Ambiente Docker
# ==============================================================================

up: ## Sobe todos os containers em background (db, mailpit e api)
	@echo "-> Subindo containers do ambiente..."
	@$(COMPOSE) up -d
	@echo "-> Ambiente ativo:"
	@echo "   - PostgreSQL : localhost:5432 (serviço: db)"
	@echo "   - Mailpit    : http://localhost:8025"
	@echo "   - API        : container ativo (execute 'make api-dev' para iniciar o NestJS)"

down: ## Derruba os containers preservando volumes
	@echo "-> Derrubando containers (volumes preservados)..."
	@$(COMPOSE) down
	@echo "-> Ambiente encerrado."

down-v: ## Derruba os containers e remove volumes (apaga dados do banco)
	@echo "-> Derrubando containers e removendo volumes..."
	@$(COMPOSE) down -v
	@echo "-> Ambiente e volumes removidos."

restart: ## Reinicia os containers
	@echo "-> Reiniciando containers..."
	@$(COMPOSE) restart
	@echo "-> Containers reiniciados."

rebuild: ## Reconstrói as imagens e sobe os containers em background
	@echo "-> Reconstruindo imagens e subindo containers..."
	@$(COMPOSE) up -d --build
	@echo "-> Rebuild concluído e ambiente ativo."

ps: ## Exibe o status dos containers
	@echo "-> Status dos containers:"
	@$(COMPOSE) ps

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

check: typecheck lint test test-e2e ## Roda todas as verificações (typecheck, lint, test, test-e2e)
	@echo "-> Todas as verificações passaram!"
