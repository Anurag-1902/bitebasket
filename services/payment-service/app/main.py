"""Payment service: simulated online payments and cash on delivery.

Bounded context: Payment.
Owns the `payments` table and nothing else. It never reads an order; it is
told the amount when a payment starts, and it learns the rest from events.
"""

from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from . import consumers, migrate, seed
from .bootstrap import configure_logging, wait_for_database
from .config import settings
from .health import router as health_router
from .routers import payments


@asynccontextmanager
async def lifespan(app: FastAPI):  # noqa: ANN201, ARG001
    configure_logging()
    wait_for_database()
    migrate.run()
    seed.run()
    consumers.start()
    yield


app = FastAPI(
    title="BiteBasket - Payment Service",
    version="1.0.0",
    description=(
        "Simulated payments. Nothing here touches a real payment gateway and "
        "no card, UPI or bank details are ever requested.\n\n"
        "**Port:** 8004 &nbsp;|&nbsp; **Database:** `payment_db`\n\n"
        "**Publishes:** `payment.completed`, `payment.failed`, `payment.collected`\n\n"
        "**Consumes:** `order.delivered` (collect cash), `order.cancelled` "
        "(refund or void - the saga's compensating action)\n\n"
        "Set `PAYMENT_SUCCESS_RATE=0` in `.env`, or send "
        '`"force_outcome": "failure"`, to demonstrate the failure path.'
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
app.include_router(payments.router)


@app.get("/", include_in_schema=False)
def root() -> dict[str, str]:
    return {"service": settings.service_name, "docs": "/docs"}
