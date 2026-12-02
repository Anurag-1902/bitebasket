"""Order service: the ordering lifecycle and the order placement saga.

Bounded context: Ordering.
Owns orders, order items, the append-only status history and the saga
routing slip. It is the only service that decides what an order's status is.
"""

from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from . import consumers, migrate, seed
from .bootstrap import configure_logging, wait_for_database
from .config import settings
from .health import router as health_router
from .routers import admin, orders


@asynccontextmanager
async def lifespan(app: FastAPI):  # noqa: ANN201, ARG001
    configure_logging()
    wait_for_database()
    migrate.run()
    seed.run()
    consumers.start()  # background thread, reconnects on its own
    yield


app = FastAPI(
    title="BiteBasket - Order Service",
    version="1.0.0",
    description=(
        "Owns orders, their items, their status history and the saga that "
        "places them.\n\n"
        "**Port:** 8003 &nbsp;|&nbsp; **Database:** `order_db`\n\n"
        "**Publishes:** `order.created`, `order.confirmed`, `order.cancelled`, "
        "`order.delivered`\n\n"
        "**Consumes:** `payment.completed`, `payment.failed`, "
        "`delivery.assigned`, `delivery.status_updated`\n\n"
        "### Synchronous dependency\n"
        "Calls the restaurant service to price a basket before creating an "
        "order. That is the only service-to-service HTTP call in the system; "
        "everything else is either gateway orchestration or an event."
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

# `/orders/admin/...` is registered before `/orders/{order_id}`.
app.include_router(health_router)
app.include_router(admin.router)
app.include_router(orders.router)


@app.get("/", include_in_schema=False)
def root() -> dict[str, str]:
    return {"service": settings.service_name, "docs": "/docs"}
