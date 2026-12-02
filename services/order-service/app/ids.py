"""Deterministic identifiers, so seeded sample orders line up with the
restaurants, menu items and customers seeded by the other services.
"""

from __future__ import annotations

import uuid

NAMESPACE = uuid.UUID("11111111-2222-3333-4444-555555555555")


def user_id(slug: str) -> uuid.UUID:
    return uuid.uuid5(NAMESPACE, f"user:{slug}")


def restaurant_id(slug: str) -> uuid.UUID:
    return uuid.uuid5(NAMESPACE, f"restaurant:{slug}")


def menu_item_id(slug: str) -> uuid.UUID:
    return uuid.uuid5(NAMESPACE, f"menu:{slug}")


def order_id(slug: str) -> uuid.UUID:
    return uuid.uuid5(NAMESPACE, f"order:{slug}")
