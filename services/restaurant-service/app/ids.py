"""Deterministic identifiers for seed data.

The order service seeds a few historical orders that point at restaurants
and menu items owned by this service. Both services derive the same UUID
from the same slug, so the sample data lines up without either service
reading the other's database.
"""

from __future__ import annotations

import uuid

NAMESPACE = uuid.UUID("11111111-2222-3333-4444-555555555555")


def restaurant_id(slug: str) -> uuid.UUID:
    return uuid.uuid5(NAMESPACE, f"restaurant:{slug}")


def menu_item_id(slug: str) -> uuid.UUID:
    return uuid.uuid5(NAMESPACE, f"menu:{slug}")


def category_id(slug: str) -> uuid.UUID:
    return uuid.uuid5(NAMESPACE, f"category:{slug}")
