"""Deterministic identifiers for seed data.

Services cannot share a database, so seeded rows in different services have
to agree on ids some other way. Each service derives the same UUID v5 from
the same namespace and slug, which keeps the sample data joinable across
service boundaries without any shared table.
"""

from __future__ import annotations

import uuid

NAMESPACE = uuid.UUID("11111111-2222-3333-4444-555555555555")


def user_id(slug: str) -> uuid.UUID:
    return uuid.uuid5(NAMESPACE, f"user:{slug}")


def address_id(slug: str) -> uuid.UUID:
    return uuid.uuid5(NAMESPACE, f"address:{slug}")
