"""Configuration for the payment-service.

Twelve-Factor App, factor III: every value below can be overridden by an
environment variable, so the same image runs unchanged in any environment.
The defaults are the Docker Compose values, so the service also works
with no .env file at all.
"""

from __future__ import annotations

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    service_name: str = "payment-service"
    service_port: int = 8004

    # This service owns this database and nothing else reads it directly.
    database_url: str = "postgresql+psycopg://payment_svc:payment_pass@postgres:5432/payment_db"

    # Shared signing secret: each service verifies tokens on its own,
    # so a request that skips the gateway is still rejected.
    jwt_secret: str = "bitebasket-local-dev-secret-change-this-before-anything-real"
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 720

    rabbitmq_url: str = "amqp://bitebasket:bitebasket@rabbitmq:5672/"

    # Readiness probes cache a successful database check for this long
    # so that probing does not put load on the database.
    health_cache_ms: int = 10_000

    log_level: str = "INFO"

    # Simulation only. No real gateway, no card details, ever.
    # Lower this (or set it to 0) to exercise the saga's compensation path.
    payment_success_rate: float = 0.85


settings = Settings()
