"""The projection: events in, notification rows out.

This service holds no business rules of its own. It subscribes to facts
published by other services and folds each one into a row a customer can
read. That is the read-model half of the CQRS idea from Unit 2, kept at a
sensible size for this project: the write models live in the order, payment
and delivery services, and this is a separate store shaped for one query -
"what should I show in the bell menu?".

Nothing else reads this table, and this service writes nothing anybody else
depends on. Which is exactly why it can be switched off mid-demo without
stopping a single order.
"""

from __future__ import annotations

import logging
import uuid
from datetime import UTC, datetime
from typing import Any

from sqlalchemy.orm import Session

from .models import Notification

log = logging.getLogger("projection")


def _store(
    db: Session,
    *,
    customer_id: str,
    category: str,
    title: str,
    body: str,
    order_id: str | None = None,
    order_number: str = "",
) -> Notification:
    row = Notification(
        id=str(uuid.uuid4()),
        customer_id=customer_id,
        order_id=order_id,
        order_number=order_number,
        category=category,
        title=title,
        body=body,
        is_read=False,
        created_at=datetime.now(tz=UTC),
    )
    db.add(row)
    log.info("notification for %s: %s", customer_id, title)
    return row


def _rupees(value: Any) -> str:
    try:
        return f"₹{float(value):,.2f}".rstrip("0").rstrip(".")
    except (TypeError, ValueError):
        return f"₹{value}"


# Delivery statuses we turn into their own notification. ASSIGNED has its
# own event, and DELIVERED and CANCELLED are covered by the order events,
# so notifying on them here would show the customer the same thing twice.
DELIVERY_MESSAGES = {
    "PICKED_UP": ("Picked up", "has collected your order from"),
    "OUT_FOR_DELIVERY": ("Out for delivery", "is on the way with your order from"),
}


def apply(db: Session, event_type: str, data: dict[str, Any]) -> Notification | None:
    """Fold one event into the read model. Caller commits."""
    customer_id = data.get("customer_id")
    if not customer_id:
        log.info("%s has no customer_id, nothing to notify", event_type)
        return None

    order_id = data.get("order_id")
    order_number = data.get("order_number", "") or ""
    common = {"customer_id": customer_id, "order_id": order_id, "order_number": order_number}

    if event_type == "order.confirmed":
        cash = data.get("payment_method") == "COD"
        tail = (
            f"Please keep {_rupees(data.get('total', 0))} ready for the rider."
            if cash
            else "Your payment has been received."
        )
        return _store(
            db,
            category="ORDER",
            title="Order confirmed",
            body=(
                f"{data.get('restaurant_name', 'The restaurant')} has accepted "
                f"order {order_number}. {tail}"
            ),
            **common,
        )

    if event_type == "payment.failed":
        return _store(
            db,
            category="PAYMENT",
            title="Payment could not be completed",
            body=(
                f"We could not process the payment for {order_number}. "
                f"{data.get('reason', 'Please try another method.')} "
                "Nothing has been charged."
            ),
            **common,
        )

    if event_type == "payment.collected":
        return _store(
            db,
            category="PAYMENT",
            title="Cash collected",
            body=f"{_rupees(data.get('amount', 0))} collected on delivery of {order_number}. Thank you.",
            **common,
        )

    if event_type == "delivery.assigned":
        partner = data.get("partner_name") or "A delivery partner"
        eta = data.get("eta_minutes", 30)
        return _store(
            db,
            category="DELIVERY",
            title=f"{partner} will deliver your order",
            body=f"{partner} has been assigned to {order_number} and should reach you in about {eta} minutes.",
            **common,
        )

    if event_type == "delivery.status_updated":
        message = DELIVERY_MESSAGES.get(str(data.get("status", "")))
        if message is None:
            return None
        title, phrase = message
        partner = data.get("partner_name") or "Your delivery partner"
        return _store(
            db,
            category="DELIVERY",
            title=title,
            body=f"{partner} {phrase} the restaurant. Order {order_number}.",
            **common,
        )

    if event_type == "order.delivered":
        return _store(
            db,
            category="ORDER",
            title="Order delivered",
            body=(
                f"Order {order_number} from {data.get('restaurant_name', 'the restaurant')} "
                "has been delivered. Enjoy your meal."
            ),
            **common,
        )

    if event_type == "order.cancelled":
        return _store(
            db,
            category="ORDER",
            title="Order cancelled",
            body=f"Order {order_number} was cancelled. {data.get('reason', '')}".strip(),
            **common,
        )

    log.info("no projection rule for %s", event_type)
    return None
