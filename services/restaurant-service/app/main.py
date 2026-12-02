"""Restaurant service: the catalogue and the data delegate for pricing.

Bounded context: Catalogue.
This service owns restaurants, categories and menu items, and it is the
single authority on what a dish costs and whether it can be ordered.
"""

from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from . import migrate, seed
from .bootstrap import configure_logging, wait_for_database
from .config import settings
from .health import router as health_router
from .routers import admin, catalogue, delegate


@asynccontextmanager
async def lifespan(app: FastAPI):  # noqa: ANN201, ARG001
    configure_logging()
    wait_for_database()
    migrate.run()
    seed.run()
    yield


app = FastAPI(
    title="BiteBasket - Restaurant Service",
    version="1.0.0",
    description=(
        "Owns the catalogue: restaurants, cuisine categories, menu items, "
        "prices and availability.\n\n"
        "**Port:** 8002 &nbsp;|&nbsp; **Database:** `restaurant_db` &nbsp;|&nbsp; "
        "**Publishes:** nothing &nbsp;|&nbsp; **Consumes:** nothing\n\n"
        "### Data delegate\n"
        "`POST /restaurants/{id}/validate` is the delegate endpoint. The order "
        "service calls it to turn a basket of item ids into priced lines. "
        "Prices sent by a client are ignored; only the numbers in this "
        "database are used."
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

# Order matters. `/restaurants/admin/...` and `/restaurants/featured` must be
# registered before `/restaurants/{restaurant_id}`, or FastAPI would try to
# parse "admin" and "featured" as UUIDs and return 422.
app.include_router(health_router)
app.include_router(admin.router)
app.include_router(delegate.router)
app.include_router(catalogue.router)


@app.get("/", include_in_schema=False)
def root() -> dict[str, str]:
    return {"service": settings.service_name, "docs": "/docs"}
