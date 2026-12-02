"""User service: identity, profiles and saved delivery addresses.

Bounded context: Identity and Addresses.
This service is the only writer of `user_db`. Other services keep a
`customer_id` and nothing more.
"""

from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from . import migrate, seed
from .bootstrap import configure_logging, wait_for_database
from .config import settings
from .health import router as health_router
from .routers import auth, users


@asynccontextmanager
async def lifespan(app: FastAPI):  # noqa: ANN201, ARG001
    configure_logging()
    wait_for_database()
    migrate.run()  # dated SQL migrations, applied in order
    seed.run()  # sample data, idempotent
    yield


app = FastAPI(
    title="BiteBasket - User Service",
    version="1.0.0",
    description=(
        "Owns customer and administrator accounts, issues JWTs, and stores "
        "saved delivery addresses.\n\n"
        "**Port:** 8001 &nbsp;|&nbsp; **Database:** `user_db` &nbsp;|&nbsp; "
        "**Publishes:** nothing &nbsp;|&nbsp; **Consumes:** nothing\n\n"
        "This is an *upstream* service in context-mapping terms: several "
        "services hold a `customer_id` that originates here, but none of them "
        "can read this database."
    ),
    lifespan=lifespan,
)

# The browser talks to the gateway, but CORS is permitted here too so that a
# student can call this service directly from Swagger while debugging.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health_router)
app.include_router(auth.router)
app.include_router(users.router)


@app.get("/", include_in_schema=False)
def root() -> dict[str, str]:
    return {"service": settings.service_name, "docs": "/docs"}
