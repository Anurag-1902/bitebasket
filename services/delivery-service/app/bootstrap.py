"""Startup helpers shared by every service."""

from __future__ import annotations

import logging
import time

from sqlalchemy import text

from .config import settings
from .database import engine

log = logging.getLogger("bootstrap")


def configure_logging() -> None:
    logging.basicConfig(
        level=settings.log_level,
        format="%(asctime)s %(levelname)-7s [" + settings.service_name + "] %(name)s: %(message)s",
    )


def wait_for_database(timeout_s: int = 60) -> None:
    """Block until the database answers, so a cold `docker compose up` works."""
    deadline = time.monotonic() + timeout_s
    attempt = 0
    while True:
        attempt += 1
        try:
            with engine.connect() as conn:
                conn.execute(text("SELECT 1"))
            log.info("database reachable after %s attempt(s)", attempt)
            return
        except Exception as exc:  # noqa: BLE001
            if time.monotonic() > deadline:
                log.error("database unreachable after %ss: %s", timeout_s, exc)
                raise
            time.sleep(2)
