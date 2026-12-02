"""Service Monitor support.

The admin dashboard has a page that lists every microservice with its
status, port, response time and database connectivity. All of it is real:
the gateway probes each service's readiness endpoint and reports what came
back. Stop a container and the row goes red within one refresh.

These endpoints are intentionally left unauthenticated so that `make health`
and a browser tab both work during a demo without a token. They expose only
what the README already documents - service names, ports and up/down - and
no business data. In a production system they would sit behind the admin
role or on an internal port.
"""

from __future__ import annotations

import asyncio
import time
from datetime import UTC, datetime
from typing import Any

from fastapi import APIRouter
from pydantic import BaseModel

from . import client
from .config import settings
from .registry import SERVICES

router = APIRouter(tags=["system"])


class ServiceHealth(BaseModel):
    key: str
    name: str
    role: str
    port: int
    url: str
    database: str
    status: str  # up | degraded | down
    response_time_ms: float | None
    database_status: str  # pass | fail | unknown
    detail: str
    last_checked: datetime


class SystemHealth(BaseModel):
    overall: str  # healthy | degraded
    checked_at: datetime
    gateway: dict[str, Any]
    services: list[ServiceHealth]


async def _probe(service) -> ServiceHealth:  # noqa: ANN001
    started = time.perf_counter()
    now = datetime.now(tz=UTC)

    try:
        response = await client.client().get(
            f"{service.url}/health", timeout=settings.health_timeout
        )
        elapsed = (time.perf_counter() - started) * 1000
    except Exception as exc:  # noqa: BLE001
        return ServiceHealth(
            key=service.key,
            name=service.label,
            role=service.role,
            port=service.port,
            url=service.url,
            database=service.database,
            status="down",
            response_time_ms=None,
            database_status="unknown",
            detail=f"{type(exc).__name__}: not reachable",
            last_checked=now,
        )

    if response.status_code != 200:
        return ServiceHealth(
            key=service.key,
            name=service.label,
            role=service.role,
            port=service.port,
            url=service.url,
            database=service.database,
            status="degraded",
            response_time_ms=round(elapsed, 1),
            database_status="unknown",
            detail=f"readiness probe returned {response.status_code}",
            last_checked=now,
        )

    body = response.json()
    db_check = (body.get("checks") or {}).get("database") or {}
    db_status = db_check.get("status", "unknown")

    return ServiceHealth(
        key=service.key,
        name=service.label,
        role=service.role,
        port=service.port,
        url=service.url,
        database=service.database,
        status="up" if body.get("status") == "pass" else "degraded",
        response_time_ms=round(elapsed, 1),
        database_status=db_status,
        detail=db_check.get("detail", ""),
        last_checked=now,
    )


@router.get(
    "/system/health",
    response_model=SystemHealth,
    summary="Live health of every microservice",
)
async def system_health() -> SystemHealth:
    results = await asyncio.gather(*(_probe(service) for service in SERVICES))
    degraded = [item for item in results if item.status != "up"]

    return SystemHealth(
        overall="healthy" if not degraded else "degraded",
        checked_at=datetime.now(tz=UTC),
        gateway={
            "name": "API Gateway",
            "port": settings.service_port,
            "status": "up",
            "role": "Single entry point, JWT verification, orchestration",
        },
        services=list(results),
    )


class EventFlow(BaseModel):
    event: str
    publisher: str
    consumers: list[str]
    effect: str


class Architecture(BaseModel):
    services: list[dict[str, Any]]
    synchronous_calls: list[dict[str, str]]
    events: list[EventFlow]


@router.get(
    "/system/architecture",
    response_model=Architecture,
    summary="The system's own description of how it is wired",
    description=(
        "Static, but kept beside the routing table it describes, so the "
        "diagram on the monitor page and the gateway's behaviour cannot drift "
        "apart silently."
    ),
)
def architecture() -> Architecture:
    return Architecture(
        services=[
            {
                "key": service.key,
                "name": service.label,
                "port": service.port,
                "database": service.database,
                "role": service.role,
            }
            for service in SERVICES
        ],
        synchronous_calls=[
            {
                "from": "API Gateway",
                "to": "every service",
                "why": "Routing. One entry point for the browser.",
            },
            {
                "from": "API Gateway",
                "to": "Order Service, then Payment Service",
                "why": "Checkout orchestration. The API layer composes; the services stay unaware of each other.",
            },
            {
                "from": "Order Service",
                "to": "Restaurant Service",
                "why": "Data delegate. The catalogue owns prices, so the order service asks it rather than trusting the client or copying the menu.",
            },
        ],
        events=[
            EventFlow(
                event="order.created",
                publisher="Order Service",
                consumers=["(audit only)"],
                effect="Records that an order exists and is awaiting payment.",
            ),
            EventFlow(
                event="payment.completed",
                publisher="Payment Service",
                consumers=["Order Service"],
                effect="Order moves to CONFIRMED; cash orders stay owed.",
            ),
            EventFlow(
                event="payment.failed",
                publisher="Payment Service",
                consumers=["Order Service", "Notification Service"],
                effect="Order moves to PAYMENT_FAILED and the saga compensates.",
            ),
            EventFlow(
                event="order.confirmed",
                publisher="Order Service",
                consumers=["Delivery Service", "Notification Service"],
                effect="A delivery partner is assigned and the customer is told.",
            ),
            EventFlow(
                event="delivery.assigned",
                publisher="Delivery Service",
                consumers=["Order Service", "Notification Service"],
                effect="The order gains a partner name and an ETA.",
            ),
            EventFlow(
                event="delivery.status_updated",
                publisher="Delivery Service",
                consumers=["Order Service", "Notification Service"],
                effect="Order status follows the rider: OUT_FOR_DELIVERY, then DELIVERED.",
            ),
            EventFlow(
                event="order.delivered",
                publisher="Order Service",
                consumers=["Payment Service", "Notification Service"],
                effect="Cash on delivery is marked collected.",
            ),
            EventFlow(
                event="order.cancelled",
                publisher="Order Service",
                consumers=["Payment Service", "Delivery Service", "Notification Service"],
                effect="Compensation: refund or void the payment, release the rider.",
            ),
            EventFlow(
                event="payment.collected",
                publisher="Payment Service",
                consumers=["Notification Service"],
                effect="Receipt notification for a cash order.",
            ),
        ],
    )
