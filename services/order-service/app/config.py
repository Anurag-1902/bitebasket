"""Configuration for the order-service.

Twelve-Factor App, factor III: every value below can be overridden by an
environment variable, so the same image runs unchanged in any environment.
The defaults are the Docker Compose values, so the service also works
with no .env file at all.
"""

from __future__ import annotations

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    service_name: str = "order-service"
    service_port: int = 8003

    # This service owns this database and nothing else reads it directly.
    database_url: str = "postgresql+psycopg://order_svc:order_pass@postgres:5432/order_db"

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

    # The one synchronous dependency this service has: the catalogue, which
    # it calls as a data delegate for authoritative pricing.
    restaurant_service_url: str = "http://restaurant-service:8002"
    restaurant_timeout_s: float = 5.0

    # Business configuration. GST on prepared food, as a fraction.
    tax_rate: float = 0.05


settings = Settings()
