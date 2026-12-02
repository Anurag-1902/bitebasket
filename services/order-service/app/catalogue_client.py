"""The one synchronous, service-to-service call in this system.

Unit 1 is explicit that microservices should avoid invoking each other and
that orchestration belongs in the API layer, and we follow that everywhere
else: the gateway orchestrates checkout. This call is the documented
exception, and ADR-0005 explains why.

The short version: price and availability are owned by the catalogue
(Unit 2, data delegate pattern). If the order service accepted prices from
the browser, a customer could order a biryani for one rupee. Copying the
menu into the order service would mean two writers for the same data, which
is exactly the data coupling microservices exist to avoid. So the order
service asks the owner, synchronously, at the moment of ordering.
"""

from __future__ import annotations

import logging
import uuid
from decimal import Decimal
from typing import Any

import httpx

from .config import settings

log = logging.getLogger("catalogue-client")


class CatalogueUnavailable(RuntimeError):
    """The catalogue could not be reached or answered with an error.

    Deliberately not swallowed: if we cannot price the basket we must not
    create an order, because every later step depends on the total.
    """


class BasketRejected(ValueError):
    """The catalogue priced the basket and said no."""

    def __init__(self, reasons: list[str]) -> None:
        super().__init__("; ".join(reasons) or "Basket could not be validated")
        self.reasons = reasons


def validate_basket(restaurant_id: uuid.UUID, items: list[tuple[uuid.UUID, int]]) -> dict[str, Any]:
    """Ask the catalogue to price a basket. Returns its ValidateResponse."""
    url = f"{settings.restaurant_service_url}/restaurants/{restaurant_id}/validate"
    payload = {
        "items": [
            {"menu_item_id": str(item_id), "quantity": quantity} for item_id, quantity in items
        ]
    }

    try:
        # A timeout is not optional on a synchronous hop: without one, a slow
        # catalogue would hold this service's workers until they ran out.
        response = httpx.post(url, json=payload, timeout=settings.restaurant_timeout_s)
    except httpx.HTTPError as exc:
        log.error("catalogue unreachable: %s", exc)
        raise CatalogueUnavailable(
            "The menu service is unavailable, so the order cannot be priced"
        ) from exc

    if response.status_code == 404:
        raise BasketRejected(["That restaurant no longer exists"])
    if response.status_code == 409:
        raise BasketRejected([response.json().get("detail", "Restaurant is closed")])
    if response.status_code >= 400:
        log.error("catalogue returned %s: %s", response.status_code, response.text[:200])
        raise CatalogueUnavailable(f"The menu service answered with {response.status_code}")

    body = response.json()
    if not body.get("valid"):
        raise BasketRejected(body.get("rejected") or ["Basket could not be validated"])
    return body


def to_decimal(value: Any) -> Decimal:
    """Money arrives over JSON as a string or a number; normalise it."""
    return Decimal(str(value)).quantize(Decimal("0.01"))
