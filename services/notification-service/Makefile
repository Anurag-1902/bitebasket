# Per-service makefile. Guideline #4: running one microservice on its own
# must be as easy as running the whole subsystem.
SERVICE := notification-service
PORT    := 8006

.PHONY: start stop build logs test lint migrate shell

start:     ## Run just this service (plus the infrastructure it needs)
	cd ../.. && docker compose up --build -d postgres rabbitmq $(SERVICE)

stop:
	cd ../.. && docker compose stop $(SERVICE)

build:
	cd ../.. && docker compose build $(SERVICE)

logs:
	cd ../.. && docker compose logs -f $(SERVICE)

migrate:
	cd ../.. && docker compose exec $(SERVICE) python -m app.migrate

shell:
	cd ../.. && docker compose exec $(SERVICE) sh

dev:       ## Run on the host with hot reload (needs Python 3.12 locally)
	uvicorn app.main:app --reload --port $(PORT)
