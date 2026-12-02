"""BiteBasket API Gateway.

The single entry point. The browser knows one address; the six services
behind it are an implementation detail.

What the gateway does:
  * routes `/api/<prefix>/...` to the owning service, from one table
  * verifies the JWT once at the edge and forwards it
  * logs every request with an id and a duration
  * applies timeouts, so one slow service cannot exhaust the gateway
  * turns transport failures into 502, 503 and 504 rather than a stack trace
  * orchestrates the two flows that span services: checkout and the admin
    dashboard

What it does NOT do: hold business logic, or own a database. It has no
database driver installed at all, which is the simplest way to guarantee it
stays a thin layer.
"""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request, Response, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from . import client, orchestration, system
from .auth import InvalidToken, Principal, bearer_token, decode
from .config import settings
from .middleware import RequestLogging
from .registry import SERVICES, is_public, resolve

log = logging.getLogger("gateway")

# Headers that belong to one hop and must not be copied to the next.
HOP_BY_HOP = {
    "connection",
    "keep-alive",
    "proxy-authenticate",
    "proxy-authorization",
    "te",
    "trailers",
    "transfer-encoding",
    "upgrade",
    "host",
    "content-length",
}


@asynccontextmanager
async def lifespan(app: FastAPI):  # noqa: ANN201, ARG001
    logging.basicConfig(
        level=settings.log_level,
        format="%(asctime)s %(levelname)-7s [api-gateway] %(name)s: %(message)s",
    )
    await client.startup()
    log.info(
        "gateway ready, routing to: %s",
        ", ".join(f"{s.key}:{s.port}" for s in SERVICES),
    )
    yield
    await client.shutdown()


app = FastAPI(
    title="BiteBasket - API Gateway",
    version="1.0.0",
    description=(
        "Single entry point for the BiteBasket frontend.\n\n"
        "**Port:** 8000 &nbsp;|&nbsp; **Database:** none, by design\n\n"
        "### Routing\n"
        "`/api/auth/*`, `/api/users/*` to the user service; "
        "`/api/restaurants/*`, `/api/categories/*`, `/api/menu-items/*` to the "
        "restaurant service; `/api/orders/*` to the order service; "
        "`/api/payments/*` to the payment service; `/api/deliveries/*`, "
        "`/api/delivery-partners/*` to the delivery service; "
        "`/api/notifications/*` to the notification service.\n\n"
        "### Beyond routing\n"
        "`POST /api/checkout` and `GET /api/system/dashboard` compose several "
        "services, so the services never have to call each other. "
        "`GET /api/system/health` probes all six for the Service Monitor page."
    ),
    lifespan=lifespan,
)

app.add_middleware(RequestLogging)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # local development only
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["X-Request-Id", "X-Response-Time-Ms"],
)


# ---------------------------------------------------------------------
# the gateway's own endpoints, registered before the catch-all proxy
# ---------------------------------------------------------------------
@app.get("/ping", tags=["health"], summary="Liveness probe")
def ping() -> dict[str, str]:
    return {"status": "pass", "service": settings.service_name}


@app.get("/health", tags=["health"], summary="Readiness probe")
def health() -> dict[str, object]:
    """The gateway has no database, so readiness is the same as liveness.

    Whether the services behind it are ready is a different question, and
    `/api/system/health` is where that is answered.
    """
    return {
        "status": "pass",
        "service": settings.service_name,
        "port": settings.service_port,
        "checks": {"database": {"status": "pass", "detail": "no database by design"}},
    }


app.include_router(system.router, prefix="/api")
app.include_router(orchestration.router, prefix="/api")


@app.get("/", include_in_schema=False)
def root() -> dict[str, object]:
    return {
        "service": settings.service_name,
        "docs": "/docs",
        "services": [{"name": s.label, "port": s.port, "prefix": s.key} for s in SERVICES],
    }


# ---------------------------------------------------------------------
# catch-all proxy: must be the last route registered
# ---------------------------------------------------------------------
@app.api_route(
    "/api/{path:path}",
    methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    include_in_schema=False,
)
async def proxy(path: str, request: Request) -> Response:
    service = resolve(path)
    if service is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"No service is registered for /api/{path}",
        )

    principal: Principal | None = None
    token = bearer_token(request.headers.get("authorization"))

    if token is not None:
        # A token that is present must be valid, even on a public route:
        # failing fast here beats passing a broken token downstream.
        try:
            principal = decode(token)
        except InvalidToken as exc:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=str(exc)) from exc
    elif not is_public(request.method, path):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")

    headers = {
        key: value for key, value in request.headers.items() if key.lower() not in HOP_BY_HOP
    }
    headers["X-Request-Id"] = getattr(request.state, "request_id", "")
    if principal is not None:
        headers["X-User-Id"] = principal.id
        headers["X-User-Role"] = principal.role

    body = await request.body()

    try:
        upstream = await client.client().request(
            request.method,
            f"{service.url}/{path.lstrip('/')}",
            content=body or None,
            params=request.query_params,
            headers=headers,
        )
    except Exception as exc:  # noqa: BLE001
        log.warning("proxy to %s failed: %s", service.key, exc)
        raise client.downstream_error(service.label, exc) from exc

    response_headers = {
        key: value
        for key, value in upstream.headers.items()
        if key.lower() not in HOP_BY_HOP and key.lower() != "content-encoding"
    }

    return Response(
        content=upstream.content,
        status_code=upstream.status_code,
        headers=response_headers,
        media_type=upstream.headers.get("content-type"),
    )


@app.exception_handler(500)
async def internal_error(request: Request, exc: Exception) -> JSONResponse:  # noqa: ARG001
    request_id = getattr(request.state, "request_id", "")
    log.exception("unhandled gateway error [%s]", request_id)
    return JSONResponse(
        status_code=500,
        content={
            "detail": "The gateway hit an unexpected error.",
            "request_id": request_id,
        },
    )
