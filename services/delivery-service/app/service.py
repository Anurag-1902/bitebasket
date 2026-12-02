"""Assignment and tracking.

Nothing in this module calls another service. A delivery is created because
`order.confirmed` arrived, and the rest of the system learns what happened
from `delivery.assigned` and `delivery.status_updated`. If the order service
is down when a status changes, the event waits in its durable queue and is
applied when it comes back.
"""

from __future__ import annotations

import logging
import uuid
from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from .events import publish
from .models import ALLOWED_TRANSITIONS, CLOSED_STATUSES, Delivery, DeliveryPartner

log = logging.getLogger("delivery-service")


def pick_partner(db: Session) -> DeliveryPartner | None:
    """Least-loaded active partner.

    Deliberately simple: no geography, no routing, no real-time location.
    Ordering by current load spreads work evenly and is easy to defend as a
    scheduling policy without pretending to be a dispatch system.
    """
    return db.scalar(
        select(DeliveryPartner)
        .where(DeliveryPartner.is_active.is_(True))
        .order_by(DeliveryPartner.active_deliveries.asc(), DeliveryPartner.rating.desc())
        .limit(1)
    )


def assign(db: Session, data: dict) -> Delivery | None:
    """Handle `order.confirmed` by assigning a partner."""
    order_id = uuid.UUID(data["order_id"])

    existing = db.scalar(select(Delivery).where(Delivery.order_id == order_id))
    if existing is not None:
        log.info("order %s already has a delivery, skipping", data.get("order_number"))
        return existing

    partner = pick_partner(db)
    if partner is None:
        # Every partner is inactive. We do not fail the order: we record the
        # delivery unassigned so an administrator can see the backlog.
        log.warning("no active delivery partner available for %s", data.get("order_number"))

    delivery = Delivery(
        id=uuid.uuid4(),
        order_id=order_id,
        order_number=data.get("order_number", ""),
        customer_id=uuid.UUID(data["customer_id"]),
        partner_id=partner.id if partner else None,
        status="ASSIGNED",
        pickup_name=data.get("restaurant_name", ""),
        drop_address=data.get("delivery_address", ""),
        eta_minutes=int(data.get("eta_minutes") or 32),
    )
    db.add(delivery)

    if partner is not None:
        partner.active_deliveries += 1

    db.commit()
    db.refresh(delivery)

    publish(
        "delivery.assigned",
        {
            "delivery_id": str(delivery.id),
            "order_id": str(delivery.order_id),
            "order_number": delivery.order_number,
            "customer_id": str(delivery.customer_id),
            "partner_name": partner.name if partner else None,
            "partner_phone": partner.phone if partner else None,
            "eta_minutes": delivery.eta_minutes,
            "status": "ASSIGNED",
        },
    )
    log.info("assigned %s to %s", delivery.order_number, partner.name if partner else "nobody")
    return delivery


def update_status(db: Session, delivery: Delivery, new_status: str) -> Delivery:
    """Advance a delivery and publish the change."""
    if new_status not in ALLOWED_TRANSITIONS[delivery.status]:
        raise ValueError(
            f"A delivery that is {delivery.status} cannot become {new_status}; "
            f"expected one of {sorted(ALLOWED_TRANSITIONS[delivery.status]) or ['nothing']}"
        )

    delivery.status = new_status

    if new_status in CLOSED_STATUSES:
        if new_status == "DELIVERED":
            delivery.delivered_at = datetime.now(tz=UTC)
        if delivery.partner is not None:
            delivery.partner.active_deliveries = max(0, delivery.partner.active_deliveries - 1)
            if new_status == "DELIVERED":
                delivery.partner.total_deliveries += 1

    db.commit()
    db.refresh(delivery)

    publish(
        "delivery.status_updated",
        {
            "delivery_id": str(delivery.id),
            "order_id": str(delivery.order_id),
            "order_number": delivery.order_number,
            "customer_id": str(delivery.customer_id),
            "status": delivery.status,
            "partner_name": delivery.partner.name if delivery.partner else None,
            "eta_minutes": delivery.eta_minutes,
        },
    )
    log.info("delivery %s -> %s", delivery.order_number, new_status)
    return delivery


def release_for_cancelled_order(db: Session, order_id: uuid.UUID) -> Delivery | None:
    """Compensating action for `order.cancelled`: free the rider.

    This is the undo for the saga's `assign_delivery` step. The order service
    does not ask us to do it and does not wait for us to finish: it published
    a fact, and we react to it.
    """
    delivery = db.scalar(select(Delivery).where(Delivery.order_id == order_id))
    if delivery is None or delivery.status in CLOSED_STATUSES:
        return delivery

    delivery.status = "CANCELLED"
    if delivery.partner is not None:
        delivery.partner.active_deliveries = max(0, delivery.partner.active_deliveries - 1)
    db.commit()
    db.refresh(delivery)

    publish(
        "delivery.status_updated",
        {
            "delivery_id": str(delivery.id),
            "order_id": str(delivery.order_id),
            "order_number": delivery.order_number,
            "customer_id": str(delivery.customer_id),
            "status": "CANCELLED",
            "partner_name": delivery.partner.name if delivery.partner else None,
            "eta_minutes": delivery.eta_minutes,
        },
    )
    log.info("released partner for cancelled order %s", delivery.order_number)
    return delivery
