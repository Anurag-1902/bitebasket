"""Liveness and readiness probes.

Unit 4 (B3) distinguishes the two, and so do we:

  GET /ping    liveness.  "Am I live?"  Touches no dependency, so a database
               outage never makes the orchestrator kill a healthy process.
  GET /health  readiness. "Can I do useful work?"  Checks the database too,
               because a service whose database is down is up but not ready.

The database check is cached for HEALTH_CACHE_MS so that frequent probing
does not become load on the database.
"""

from __future__ import annotations

import time
from typing import Any

from fastapi import APIRouter
from sqlalchemy import text

from .config import settings
from .database import engine

router = APIRouter(tags=["health"])

_cache: dict[str, Any] = {"checked_at": 0.0, "ok": False, "detail": "not checked yet"}


def _database_status() -> tuple[bool, str, bool]:
    """Return (ok, detail, from_cache)."""
    now = time.monotonic() * 1000
    if _cache["ok"] and now - _cache["checked_at"] < settings.health_cache_ms:
        return True, _cache["detail"], True

    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        _cache.update(checked_at=now, ok=True, detail="connected")
        return True, "connected", False
    except Exception as exc:  # noqa: BLE001
        detail = f"{type(exc).__name__}: {exc}".split("\n", 1)[0][:200]
        _cache.update(checked_at=now, ok=False, detail=detail)
        return False, detail, False


@router.get("/ping", summary="Liveness probe")
def ping() -> dict[str, Any]:
    """Is the process alive? No dependencies are touched."""
    return {"status": "pass", "service": settings.service_name}


@router.get("/health", summary="Readiness probe")
def health() -> dict[str, Any]:
    """Is the service able to do useful work right now?"""
    db_ok, detail, cached = _database_status()
    return {
        "status": "pass" if db_ok else "fail",
        "service": settings.service_name,
        "port": settings.service_port,
        "checks": {
            "database": {
                "status": "pass" if db_ok else "fail",
                "detail": detail,
                "cached": cached,
            }
        },
        "checked_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
    }
