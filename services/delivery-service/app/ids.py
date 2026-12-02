"""Deterministic identifiers, matching the other services' seed slugs."""

from __future__ import annotations

import uuid

NAMESPACE = uuid.UUID("11111111-2222-3333-4444-555555555555")


def user_id(slug: str) -> uuid.UUID:
    return uuid.uuid5(NAMESPACE, f"user:{slug}")


def order_id(slug: str) -> uuid.UUID:
    return uuid.uuid5(NAMESPACE, f"order:{slug}")


def partner_id(slug: str) -> uuid.UUID:
    return uuid.uuid5(NAMESPACE, f"partner:{slug}")


def delivery_id(slug: str) -> uuid.UUID:
    return uuid.uuid5(NAMESPACE, f"delivery:{slug}")
