"""The order placement saga.

Unit 2: an ACID transaction cannot span services, because that would need
locks across databases that do not know about each other. The replacement
is a saga: a sequence of local steps, each with a compensating action, and
a routing slip that records what has been done. A saga does not restore the
system to its initial state; it brings it to a reasonably compensated one.

Our routing slip, in order, with the compensation for each step:

    1. validate_basket     ask the catalogue for prices     (read-only, nothing to undo)
    2. create_order        write the order locally          -> mark it CANCELLED
    3. authorize_payment   charge, or accept cash on delivery -> refund or void the payment
    4. confirm_order       move the order to CONFIRMED      -> publish order.cancelled
    5. assign_delivery     a partner takes the order        -> release the partner

Steps that are harder to compensate sit later in the slip, which is why
delivery assignment is last: releasing a rider who has already collected
food is the messiest undo in the system, so we delay reaching that point
until payment has settled.

The first three steps are driven synchronously by the API Gateway during
checkout. Steps 4 and 5 happen later, driven by events. This module records
every step either way, so the saga's progress is inspectable in one table.
"""

from __future__ import annotations

import logging
import uuid
from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from .models import Order, SagaStep

log = logging.getLogger("saga")

# step name -> what undoing it means
COMPENSATIONS: dict[str, str] = {
    "validate_basket": "",  # a read needs no undo
    "create_order": "cancel order",
    "authorize_payment": "refund or void payment",
    "confirm_order": "publish order.cancelled",
    "assign_delivery": "release delivery partner",
}


def record(
    db: Session,
    order_id: uuid.UUID,
    step: str,
    status: str,
    detail: str = "",
) -> SagaStep:
    """Add a line to the routing slip. Caller commits."""
    entry = SagaStep(
        id=uuid.uuid4(),
        order_id=order_id,
        step=step,
        status=status,
        compensation=COMPENSATIONS.get(step, ""),
        detail=detail[:255],
    )
    db.add(entry)
    log.info("saga order=%s step=%s status=%s", order_id, step, status)
    return entry


def compensate(db: Session, order_id: uuid.UUID, reason: str) -> list[str]:
    """Run the slip backwards, marking each completed step compensated.

    The actual undoing of work in *other* services is not done by reaching
    into them: we publish `order.cancelled` and the payment and delivery
    services compensate themselves. That keeps the services decoupled, and
    it is why the compensation column reads like an instruction rather than
    a function name.
    """
    done = db.scalars(
        select(SagaStep)
        .where(SagaStep.order_id == order_id, SagaStep.status == "DONE")
        .order_by(SagaStep.created_at.desc())
    ).all()

    compensated: list[str] = []
    now = datetime.now(tz=UTC)

    for entry in done:
        if not entry.compensation:
            continue  # read-only step
        entry.status = "COMPENSATED"
        entry.compensated_at = now
        entry.detail = f"{reason}"[:255]
        compensated.append(entry.step)

    log.info("saga order=%s compensated steps=%s reason=%s", order_id, compensated, reason)
    return compensated


def slip(db: Session, order_id: uuid.UUID) -> list[SagaStep]:
    return list(
        db.scalars(
            select(SagaStep).where(SagaStep.order_id == order_id).order_by(SagaStep.created_at)
        ).all()
    )


def order_is_terminal(order: Order) -> bool:
    return order.status in {"DELIVERED", "CANCELLED", "PAYMENT_FAILED"}
