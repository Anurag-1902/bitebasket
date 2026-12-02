"""Notification service: in-app notifications, built from events.

Bounded context: Notification.
Owns a SQLite file, consumes seven event types and publishes none. It is
the service with the fewest reasons to exist in a monolith and the clearest
reason to exist here: it can fail, be restarted, or be rewritten, and the
ordering flow does not notice.
"""

from __future__ import annotations

import pathlib
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from . import consumers, migrate
from .bootstrap import configure_logging, wait_for_database
from .config import settings
from .health import router as health_router
from .routers import notifications


@asynccontextmanager
async def lifespan(app: FastAPI):  # noqa: ANN201, ARG001
    configure_logging()
    # The SQLite file lives in a directory this service owns.
    pathlib.Path("/app/data").mkdir(parents=True, exist_ok=True)
    wait_for_database()
    migrate.run()
    consumers.start()
    yield


app = FastAPI(
    title="BiteBasket - Notification Service",
    version="1.0.0",
    description=(
        "Turns events into in-app notifications.\n\n"
        "**Port:** 8006 &nbsp;|&nbsp; **Database:** SQLite file "
        "(`/app/data/notification.db`) - deliberately a different engine from "
        "the other services, to show that the data boundary is real\n\n"
        "**Publishes:** nothing\n\n"
        "**Consumes:** `order.confirmed`, `order.cancelled`, `order.delivered`, "
        "`payment.failed`, `payment.collected`, `delivery.assigned`, "
        "`delivery.status_updated`\n\n"
        "### Fault isolation demo\n"
        "`docker compose stop notification-service`, place an order, then "
        "`docker compose start notification-service`. The durable queue held "
        "the events, and the notifications appear on restart."
    ),
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health_router)
app.include_router(notifications.router)


@app.get("/", include_in_schema=False)
def root() -> dict[str, str]:
    return {"service": settings.service_name, "docs": "/docs"}
