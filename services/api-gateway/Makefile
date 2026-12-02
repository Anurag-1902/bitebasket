# Per-service makefile for the API Gateway.
SERVICE := api-gateway
PORT    := 8000

.PHONY: start stop build logs shell dev

start:
	cd ../.. && docker compose up --build -d $(SERVICE)

stop:
	cd ../.. && docker compose stop $(SERVICE)

build:
	cd ../.. && docker compose build $(SERVICE)

logs:
	cd ../.. && docker compose logs -f $(SERVICE)

shell:
	cd ../.. && docker compose exec $(SERVICE) sh

dev:
	uvicorn app.main:app --reload --port $(PORT)
