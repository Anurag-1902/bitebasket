"""One shared HTTP client, and one place where downstream failures are
turned into sensible status codes.

Why this matters for fault isolation: a service being down produces a 503
for the endpoints that need it and nothing at all for the endpoints that do
not. The site does not go dark because notifications are offline.
"""

from __future__ import annotations

import logging
from typing import Any

import httpx
from fastapi import HTTPException, status

from .config import settings

log = logging.getLogger("gateway.client")

_client: httpx.AsyncClient | None = None


def timeout() -> httpx.Timeout:
    return httpx.Timeout(
        connect=settings.connect_timeout,
        read=settings.read_timeout,
        write=settings.read_timeout,
        pool=settings.connect_timeout,
    )


async def startup() -> None:
    global _client  # noqa: PLW0603
    _client = httpx.AsyncClient(timeout=timeout(), follow_redirects=False)
    log.info("http client ready")


async def shutdown() -> None:
    global _client  # noqa: PLW0603
    if _client is not None:
        await _client.aclose()
        _client = None


def client() -> httpx.AsyncClient:
    if _client is None:  # pragma: no cover - only if lifespan did not run
        raise RuntimeError("HTTP client has not been started")
    return _client


def downstream_error(service_label: str, exc: Exception) -> HTTPException:
    """Translate a transport failure into something a browser can act on."""
    if isinstance(exc, httpx.ConnectError):
        return HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"{service_label} is unavailable. Please try again in a moment.",
        )
    if isinstance(exc, (httpx.ReadTimeout, httpx.WriteTimeout, httpx.PoolTimeout)):
        return HTTPException(
            status_code=status.HTTP_504_GATEWAY_TIMEOUT,
            detail=f"{service_label} took too long to respond.",
        )
    return HTTPException(
        status_code=status.HTTP_502_BAD_GATEWAY,
        detail=f"{service_label} could not be reached.",
    )


async def call_json(
    method: str,
    url: str,
    *,
    label: str,
    headers: dict[str, str] | None = None,
    json_body: Any | None = None,
    params: Any | None = None,
) -> Any:
    """Make a call and return parsed JSON, raising HTTPException on failure.

    Used by the orchestration endpoints. A downstream 4xx is passed through
    with its own status and detail, so the browser sees the real reason
    ("that dish is out of stock") rather than a generic gateway error.
    """
    try:
        response = await client().request(
            method, url, headers=headers, json=json_body, params=params
        )
    except Exception as exc:  # noqa: BLE001
        log.warning("%s %s failed: %s", method, url, exc)
        raise downstream_error(label, exc) from exc

    if response.status_code >= 400:
        try:
            detail = response.json().get("detail", response.text[:300])
        except ValueError:
            detail = response.text[:300]
        raise HTTPException(status_code=response.status_code, detail=detail)

    if not response.content:
        return None
    return response.json()
