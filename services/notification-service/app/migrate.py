"""Dated, ordered SQL migrations.

Unit 4, workspace guideline #7: all schema changes live in dated, ordered
migration scripts; they run at project launch and in builds; the runner
records which have already been applied so running it twice is safe.

Usage:
    python -m app.migrate
"""

from __future__ import annotations

import logging
import pathlib
import sys

from sqlalchemy import text

from .config import settings
from .database import engine

log = logging.getLogger("migrate")

MIGRATIONS_DIR = pathlib.Path(__file__).resolve().parent.parent / "migrations"

_LEDGER = """
CREATE TABLE IF NOT EXISTS schema_migrations (
    filename    VARCHAR(255) PRIMARY KEY,
    applied_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
)
"""


def _statements(sql: str) -> list[str]:
    """Split a migration file into statements.

    Splitting on every semicolon is the obvious implementation and it is
    wrong: a semicolon inside a `--` comment or inside a string literal is
    not a statement boundary. This walks the text once instead, tracking
    whether it is inside a comment or a quoted string, and only breaks on a
    semicolon that is in neither. Comments are dropped as it goes.
    """
    statements: list[str] = []
    current: list[str] = []
    in_string = False
    in_comment = False
    index = 0
    length = len(sql)

    while index < length:
        char = sql[index]
        nxt = sql[index + 1] if index + 1 < length else ""

        if in_comment:
            # A comment runs to the end of its line and then we are back out.
            if char == "\n":
                in_comment = False
                current.append(char)
            index += 1
            continue

        if in_string:
            current.append(char)
            if char == "'":
                if nxt == "'":
                    # '' is an escaped quote, not the end of the string.
                    current.append(nxt)
                    index += 2
                    continue
                in_string = False
            index += 1
            continue

        if char == "-" and nxt == "-":
            in_comment = True
            index += 2
            continue

        if char == "'":
            in_string = True
            current.append(char)
            index += 1
            continue

        if char == ";":
            statements.append("".join(current))
            current = []
            index += 1
            continue

        current.append(char)
        index += 1

    statements.append("".join(current))
    return [statement.strip() for statement in statements if statement.strip()]


def run() -> int:
    """Apply every migration that has not run yet. Returns the number applied."""
    files = sorted(p for p in MIGRATIONS_DIR.glob("*.sql"))
    applied = 0

    with engine.begin() as conn:
        conn.execute(text(_LEDGER))

    with engine.connect() as conn:
        done = {row[0] for row in conn.execute(text("SELECT filename FROM schema_migrations"))}

    for path in files:
        if path.name in done:
            continue
        log.info("applying %s", path.name)
        sql = path.read_text(encoding="utf-8")
        # One transaction per migration: a failure leaves no half-applied file.
        with engine.begin() as conn:
            for statement in _statements(sql):
                conn.execute(text(statement))
            conn.execute(
                text("INSERT INTO schema_migrations (filename) VALUES (:f)"),
                {"f": path.name},
            )
        applied += 1

    log.info(
        "%s: %s migration(s) applied, %s already present",
        settings.service_name,
        applied,
        len(done),
    )
    return applied


if __name__ == "__main__":
    logging.basicConfig(level="INFO", format="%(levelname)s %(name)s: %(message)s")
    try:
        run()
    except Exception as exc:  # noqa: BLE001
        print(f"migration failed: {exc}", file=sys.stderr)
        raise SystemExit(1) from exc
