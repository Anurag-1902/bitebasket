"""Configuration for the restaurant-service.

Twelve-Factor App, factor III: every value below can be overridden by an
environment variable, so the same image runs unchanged in any environment.
The defaults are the Docker Compose values, so the service also works
with no .env file at all.
"""

from __future__ import annotations

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    service_name: str = "restaurant-service"
    service_port: int = 8002

    # This service owns this database and nothing else reads it directly.
    database_url: str = (
        "postgresql+psycopg://restaurant_svc:restaurant_pass@postgres:5432/restaurant_db"
    )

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


settings = Settings()
