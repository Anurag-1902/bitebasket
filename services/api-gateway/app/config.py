"""Configuration for the API Gateway.

Every downstream address is an environment variable, so the same image runs
against Compose service names locally and against anything else later
without a code change.
"""

from __future__ import annotations

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    service_name: str = "api-gateway"
    service_port: int = 8000

    user_service_url: str = "http://user-service:8001"
    restaurant_service_url: str = "http://restaurant-service:8002"
    order_service_url: str = "http://order-service:8003"
    payment_service_url: str = "http://payment-service:8004"
    delivery_service_url: str = "http://delivery-service:8005"
    notification_service_url: str = "http://notification-service:8006"

    jwt_secret: str = "bitebasket-local-dev-secret-change-this-before-anything-real"
    jwt_algorithm: str = "HS256"

    # Timeouts, in seconds. A gateway without timeouts is a gateway that
    # hangs when one service gets slow, and takes the whole site with it.
    connect_timeout: float = 3.0
    read_timeout: float = 15.0

    # Health probing for the Service Monitor page.
    health_timeout: float = 3.0

    log_level: str = "INFO"


settings = Settings()
