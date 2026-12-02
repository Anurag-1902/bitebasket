"""Event consumers for the order service.

The order service is the only place that knows how a payment outcome or a
delivery update changes an order's status. The payment and delivery
services publish facts about their own domains; the mapping from those
facts to an order status lives here, which is what keeps the three
services independent.

Queue: `order-service.events` (durable).
Bindings: payment.completed, payment.failed, delivery.assigned,
          delivery.status_updated
"""

from __future__ import annotations

import logging
import uuid

from . import service
from .database import new_session
from .events import claim_event, start_consumer

log = logging.getLogger("consumers")

QUEUE = "order-service.events"
ROUTING_KEYS = [
    "payment.completed",
    "payment.failed",
    "delivery.assigned",
    "delivery.status_updated",
]


def _handle(event: dict) -> None:
    event_id = str(event.get("event_id", ""))
    event_type = str(event.get("event_type", ""))
    data = event.get("data") or {}

    db = new_session()
    try:
        # Idempotency first: a duplicate delivery is normal, not an error.
        if not claim_event(db, event_id, event_type):
            return

        order_id = data.get("order_id")
        if not order_id:
            log.warning("%s carried no order_id, ignoring", event_type)
            db.commit()
            return

        order = service.find_by_id(db, uuid.UUID(order_id))
        if order is None:
            # Can happen if the databases were reset unevenly. Claim the event
            # anyway so it is not redelivered forever.
            log.warning("%s refers to unknown order %s", event_type, order_id)
            db.commit()
            return

        if event_type == "payment.completed":
            service.confirm_after_payment(
                db,
                order,
                payment_id=data.get("payment_id"),
                payment_status=data.get("payment_status", "PAID"),
            )

        elif event_type == "payment.failed":
            service.fail_after_payment(
                db, order, data.get("reason", "The payment could not be completed")
            )

        elif event_type == "delivery.assigned":
            service.apply_delivery_assignment(db, order, data)

        elif event_type == "delivery.status_updated":
            service.apply_delivery_status(db, order, data.get("status", ""))

        else:
            log.info("no handler for %s", event_type)

        # Commit anything the handler left pending, including the ledger row.
        db.commit()
    except Exception:
        db.rollback()
        raise  # the consumer loop logs and nacks
    finally:
        db.close()


def start() -> None:
    start_consumer(QUEUE, ROUTING_KEYS, _handle)
