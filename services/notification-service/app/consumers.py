"""Event consumer for the notification service.

Queue: `notification-service.events` (durable).

The queue is declared durable and is bound at startup, so once this service
has started even once, RabbitMQ keeps its messages whether or not the
service is running. Stop the container, place three orders, start it again,
and all three notifications appear. That is the fault-isolation
demonstration in the README, and it works because of this one word:
`durable=True`.
"""

from __future__ import annotations

import logging

from . import projection
from .database import new_session
from .events import claim_event, start_consumer

log = logging.getLogger("consumers")

QUEUE = "notification-service.events"
ROUTING_KEYS = [
    "order.confirmed",
    "order.cancelled",
    "order.delivered",
    "payment.failed",
    "payment.collected",
    "delivery.assigned",
    "delivery.status_updated",
]


def _handle(event: dict) -> None:
    event_id = str(event.get("event_id", ""))
    event_type = str(event.get("event_type", ""))
    data = event.get("data") or {}

    db = new_session()
    try:
        if not claim_event(db, event_id, event_type):
            return
        projection.apply(db, event_type, data)
        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


def start() -> None:
    start_consumer(QUEUE, ROUTING_KEYS, _handle)
