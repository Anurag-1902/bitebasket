"""The routing table: which path prefix belongs to which service.

This single dictionary is the whole of the gateway's knowledge about the
system's shape. Adding a service means adding a line here, and nothing in
any other service changes - which is what "single entry point" buys you.
"""

from __future__ import annotations

from dataclasses import dataclass

from .config import settings


@dataclass(frozen=True)
class ServiceInfo:
    key: str
    label: str
    url: str
    port: int
    database: str
    role: str


SERVICES: tuple[ServiceInfo, ...] = (
    ServiceInfo(
        "user",
        "User Service",
        settings.user_service_url,
        8001,
        "user_db (PostgreSQL)",
        "Accounts, JWTs, saved addresses",
    ),
    ServiceInfo(
        "restaurant",
        "Restaurant Service",
        settings.restaurant_service_url,
        8002,
        "restaurant_db (PostgreSQL)",
        "Catalogue and authoritative pricing",
    ),
    ServiceInfo(
        "order",
        "Order Service",
        settings.order_service_url,
        8003,
        "order_db (PostgreSQL)",
        "Order lifecycle and the placement saga",
    ),
    ServiceInfo(
        "payment",
        "Payment Service",
        settings.payment_service_url,
        8004,
        "payment_db (PostgreSQL)",
        "Simulated payments and refunds",
    ),
    ServiceInfo(
        "delivery",
        "Delivery Service",
        settings.delivery_service_url,
        8005,
        "delivery_db (PostgreSQL)",
        "Partners, assignment and tracking",
    ),
    ServiceInfo(
        "notification",
        "Notification Service",
        settings.notification_service_url,
        8006,
        "notification.db (SQLite)",
        "In-app notifications, built from events",
    ),
)

BY_KEY = {service.key: service for service in SERVICES}

# First path segment after /api/  ->  service key
PREFIXES: dict[str, str] = {
    "auth": "user",
    "users": "user",
    "restaurants": "restaurant",
    "categories": "restaurant",
    "menu-items": "restaurant",
    "orders": "order",
    "payments": "payment",
    "deliveries": "delivery",
    "delivery-partners": "delivery",
    "notifications": "notification",
}

# Endpoints that work without a token. Everything else needs one, and the
# gateway rejects the request before it reaches a service.
PUBLIC_GET_PREFIXES = {"restaurants", "categories", "menu-items"}
PUBLIC_POST_PATHS = {"auth/login", "auth/register"}


def resolve(path: str) -> ServiceInfo | None:
    """Map `orders/abc-123/saga` to the order service."""
    head = path.strip("/").split("/", 1)[0]
    key = PREFIXES.get(head)
    return BY_KEY.get(key) if key else None


def is_public(method: str, path: str) -> bool:
    clean = path.strip("/")
    head = clean.split("/", 1)[0]
    if method == "GET" and head in PUBLIC_GET_PREFIXES:
        return True
    return method == "POST" and clean in PUBLIC_POST_PATHS
