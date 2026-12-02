"""Event consumers for the payment service.

Queue: `payment-service.events` (durable).
Bindings: order.delivered  -> collect cash on delivery
          order.cancelled  -> refund or void (the saga's compensation)
"""

from __future__ import annotations

import logging
import uuid

from . import service
from .database import new_session
from .events import claim_event, start_consumer

log = logging.getLogger("consumers")

QUEUE = "payment-service.events"
ROUTING_KEYS = ["order.delivered", "order.cancelled"]


def _handle(event: dict) -> None:
    event_id = str(event.get("event_id", ""))
    event_type = str(event.get("event_type", ""))
    data = event.get("data") or {}

    db = new_session()
    try:
        if not claim_event(db, event_id, event_type):
            return

        order_id = data.get("order_id")
        if not order_id:
            log.warning("%s carried no order_id", event_type)
            db.commit()
            return

        if event_type == "order.delivered":
            service.collect_on_delivery(db, uuid.UUID(order_id))
        elif event_type == "order.cancelled":
            service.compensate_cancellation(
                db, uuid.UUID(order_id), data.get("reason", "Order cancelled")
            )

        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


def start() -> None:
    start_consumer(QUEUE, ROUTING_KEYS, _handle)
