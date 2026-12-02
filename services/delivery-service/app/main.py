"""Delivery service: partners, assignment and tracking.

Bounded context: Delivery.
Owns the fleet and the deliveries. It has no synchronous callers and makes
no synchronous calls: it is driven entirely by events, which makes it the
clearest example in this system of a service that could be rewritten in
another language without anyone else changing a line.
"""

from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from . import consumers, migrate, seed
from .bootstrap import configure_logging, wait_for_database
from .config import settings
from .health import router as health_router
from .routers import deliveries


@asynccontextmanager
async def lifespan(app: FastAPI):  # noqa: ANN201, ARG001
    configure_logging()
    wait_for_database()
    migrate.run()
    seed.run()
    consumers.start()
    yield


app = FastAPI(
    title="BiteBasket - Delivery Service",
    version="1.0.0",
    description=(
        "Owns delivery partners and deliveries, assigns a partner to each "
        "confirmed order, and tracks progress.\n\n"
        "**Port:** 8005 &nbsp;|&nbsp; **Database:** `delivery_db`\n\n"
        "**Publishes:** `delivery.assigned`, `delivery.status_updated`\n\n"
        "**Consumes:** `order.confirmed` (assign), `order.cancelled` "
        "(release the partner - the saga's compensating action)\n\n"
        "There is no GPS and no map integration. Progress is a status that an "
        "administrator advances, and an estimated time in minutes."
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
app.include_router(deliveries.router)


@app.get("/", include_in_schema=False)
def root() -> dict[str, str]:
    return {"service": settings.service_name, "docs": "/docs"}
