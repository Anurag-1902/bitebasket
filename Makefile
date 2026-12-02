# ==============================================================
# BiteBasket - umbrella project makefile
#
# Unit 4, workspace guideline #10: "common targets should be
# codified in a makefile", so that any codebase runs with
# `make start` and is tested with `make test`.
#
# Guideline #1: Docker and Docker Compose are the ONLY host
# dependencies. No Python, Node or PostgreSQL needed on the host
# for `make start` to work.
# ==============================================================

COMPOSE := docker compose
SERVICES := api-gateway user-service restaurant-service order-service \
            payment-service delivery-service notification-service

.DEFAULT_GOAL := help
.PHONY: help start stop restart build clean rebuild logs ps exec \
        test tests-unit tests-at lint migrate add-migration seed \
        urls health demo-isolation dependencies

## ---------------------------------------------------------------
## lifecycle
## ---------------------------------------------------------------

start: .env            ## Start the whole system (frontend + gateway + 6 services + Postgres + RabbitMQ)
	$(COMPOSE) up --build -d
	@echo ""
	@echo "BiteBasket is starting. Give it ~40s on a cold start, then:"
	@$(MAKE) --no-print-directory urls

stop:                  ## Stop every container, keep the database volume
	$(COMPOSE) down

restart: stop start    ## Stop then start

build: .env            ## Build all container images without starting them
	$(COMPOSE) build

rebuild: .env          ## Force a no-cache rebuild (immutable infrastructure: replace, never patch)
	$(COMPOSE) build --no-cache

clean:                 ## Stop everything and delete volumes (wipes the databases)
	$(COMPOSE) down -v --remove-orphans

.env:
	@cp .env.example .env
	@echo "Created .env from .env.example"

## ---------------------------------------------------------------
## quality
## ---------------------------------------------------------------

test:                  ## Run the full test suite inside a container
	$(COMPOSE) run --rm --no-deps tests pytest -q /app/tests

tests-unit:            ## Unit tests only (no running system required)
	$(COMPOSE) run --rm --no-deps tests pytest -q /app/tests/unit

tests-at:              ## Acceptance tests against a running system
	$(COMPOSE) run --rm tests pytest -q /app/tests/acceptance

lint:                  ## Lint every service and the frontend
	$(COMPOSE) run --rm --no-deps tests ruff check /app/services
	cd frontend && npm run lint

## ---------------------------------------------------------------
## database
## ---------------------------------------------------------------

migrate:               ## Apply pending SQL migrations for every service
	@for s in user-service restaurant-service order-service payment-service delivery-service notification-service; do \
		echo "--- migrating $$s"; \
		$(COMPOSE) exec -T $$s python -m app.migrate || exit 1; \
	done

add-migration:         ## Scaffold a dated migration:  make add-migration SERVICE=order-service NAME=add_coupon
	@test -n "$(SERVICE)" || (echo "SERVICE= is required"; exit 1)
	@test -n "$(NAME)" || (echo "NAME= is required"; exit 1)
	@f="services/$(SERVICE)/migrations/$$(date +%Y%m%d%H%M)_$(NAME).sql"; \
	printf -- "-- migration: %s\n-- service:   %s\n-- created:   %s\n\n" "$(NAME)" "$(SERVICE)" "$$(date -u +%Y-%m-%dT%H:%M:%SZ)" > $$f; \
	echo "created $$f"

seed:                  ## Re-run sample data seeding for every service
	@for s in user-service restaurant-service order-service payment-service delivery-service; do \
		echo "--- seeding $$s"; \
		$(COMPOSE) exec -T $$s python -m app.seed || exit 1; \
	done

## ---------------------------------------------------------------
## ops
## ---------------------------------------------------------------

logs:                  ## Tail logs for all services (or one: make logs S=order-service)
	@if [ -n "$(S)" ]; then $(COMPOSE) logs -f $(S); else $(COMPOSE) logs -f; fi

ps:                    ## Show container status
	$(COMPOSE) ps

exec:                  ## Shell into a service:  make exec S=order-service
	@test -n "$(S)" || (echo "S= is required, e.g. make exec S=order-service"; exit 1)
	$(COMPOSE) exec $(S) sh

health:                ## Hit every readiness probe through the API Gateway
	@curl -s http://localhost:8000/api/system/health | python3 -m json.tool || \
	 curl -s http://localhost:8000/api/system/health

urls:                  ## Print all local URLs
	@echo "Frontend .............. http://localhost:5173"
	@echo "API Gateway ........... http://localhost:8000/docs"
	@echo "User service .......... http://localhost:8001/docs"
	@echo "Restaurant service .... http://localhost:8002/docs"
	@echo "Order service ......... http://localhost:8003/docs"
	@echo "Payment service ....... http://localhost:8004/docs"
	@echo "Delivery service ...... http://localhost:8005/docs"
	@echo "Notification service .. http://localhost:8006/docs"
	@echo "RabbitMQ management ... http://localhost:15672  (bitebasket / bitebasket)"

demo-isolation:        ## Fault-isolation demo: stop notifications, order anyway, restart, drain queue
	@echo ">>> stopping notification-service (customers can still order)"
	$(COMPOSE) stop notification-service
	@echo ">>> place an order in the UI now, then press Enter to restart notifications"
	@read _
	$(COMPOSE) start notification-service
	@echo ">>> watch it drain the durable queue:"
	$(COMPOSE) logs --tail=40 -f notification-service

dependencies:          ## Show the host tools this project needs
	@echo "Required on the host: docker, docker compose, make"
	@docker --version || true
	@docker compose version || true

help:                  ## Show this help
	@grep -hE '^[a-z.-]+:.*?## ' $(MAKEFILE_LIST) | sort | \
	  awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-16s\033[0m %s\n", $$1, $$2}'
