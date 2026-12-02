"""Payment processing and the compensations the saga needs from us.

The gateway is simulated. `process` decides the outcome, writes one row and
publishes exactly one event. Nothing here talks to another service over
HTTP: the order service finds out through `payment.completed` or
`payment.failed`, which is what lets payments be deployed, restarted or
scaled without the order service noticing.
"""

from __future__ import annotations

import logging
import random
import uuid
from datetime import UTC, datetime
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from .config import settings
from .events import publish
from .models import Payment

log = logging.getLogger("payment-service")

DECLINE_REASONS = [
    "Issuing bank declined the transaction",
    "Transaction timed out at the payment gateway",
    "Insufficient funds",
    "Risk check failed, please try another method",
]


def _reference(method: str) -> str:
    prefix = "PAY" if method == "ONLINE" else "COD"
    return f"{prefix}-{uuid.uuid4().hex[:10].upper()}"


def _succeeds(force: str | None) -> bool:
    if force == "success":
        return True
    if force == "failure":
        return False
    return random.random() < settings.payment_success_rate  # noqa: S311 - simulation


def process(
    db: Session,
    *,
    order_id: uuid.UUID,
    customer_id: uuid.UUID,
    amount: Decimal,
    method: str,
    order_number: str = "",
    force_outcome: str | None = None,
) -> Payment:
    """Create and settle a payment, then publish the outcome."""
    now = datetime.now(tz=UTC)
    payment = Payment(
        id=uuid.uuid4(),
        order_id=order_id,
        order_number=order_number,
        customer_id=customer_id,
        method=method,
        amount=amount,
        reference=_reference(method),
        status="PENDING",
    )

    if method == "COD":
        # Cash on delivery: the order is confirmed, but no money has moved.
        # The amount stays owed until the rider hands over the food, which
        # is why the status is PENDING_COLLECTION rather than PAID.
        payment.status = "PENDING_COLLECTION"
        event_type = "payment.completed"
        event_payment_status = "PENDING_COLLECTION"
    elif _succeeds(force_outcome):
        payment.status = "PAID"
        payment.settled_at = now
        event_type = "payment.completed"
        event_payment_status = "PAID"
    else:
        payment.status = "FAILED"
        payment.failure_reason = random.choice(DECLINE_REASONS)  # noqa: S311
        event_type = "payment.failed"
        event_payment_status = "FAILED"

    db.add(payment)
    db.commit()
    db.refresh(payment)

    data = {
        "payment_id": str(payment.id),
        "order_id": str(payment.order_id),
        "order_number": payment.order_number,
        "customer_id": str(payment.customer_id),
        "amount": str(payment.amount),
        "method": payment.method,
        "payment_status": event_payment_status,
    }
    if payment.failure_reason:
        data["reason"] = payment.failure_reason

    publish(event_type, data)
    log.info("payment %s for order %s: %s", payment.reference, payment.order_number, payment.status)
    return payment


# ----------------------------------------------------------------------
# event-driven state changes
# ----------------------------------------------------------------------
def collect_on_delivery(db: Session, order_id: uuid.UUID) -> Payment | None:
    """`order.delivered` arrived: cash has now changed hands."""
    payment = db.scalar(
        select(Payment).where(Payment.order_id == order_id, Payment.status == "PENDING_COLLECTION")
    )
    if payment is None:
        return None  # an online order, already paid

    payment.status = "COLLECTED"
    payment.settled_at = datetime.now(tz=UTC)
    db.commit()

    publish(
        "payment.collected",
        {
            "payment_id": str(payment.id),
            "order_id": str(payment.order_id),
            "order_number": payment.order_number,
            "customer_id": str(payment.customer_id),
            "amount": str(payment.amount),
            "method": payment.method,
            "payment_status": "COLLECTED",
        },
    )
    log.info("collected %s on delivery of %s", payment.amount, payment.order_number)
    return payment


def compensate_cancellation(db: Session, order_id: uuid.UUID, reason: str) -> Payment | None:
    """`order.cancelled` arrived: undo our part of the saga.

    This is the compensating action for the `authorize_payment` step. A paid
    order is refunded; a cash order that was never collected is voided. The
    order service does not call us to do this, and it does not wait for us:
    it publishes a fact and we react.
    """
    payment = db.scalar(
        select(Payment).where(Payment.order_id == order_id).order_by(Payment.created_at.desc())
    )
    if payment is None:
        return None

    if payment.status in {"PAID", "COLLECTED"}:
        payment.status = "REFUNDED"
    elif payment.status in {"PENDING", "PENDING_COLLECTION"}:
        payment.status = "VOIDED"
    else:
        return payment  # already FAILED, REFUNDED or VOIDED: nothing to undo

    payment.failure_reason = reason[:255]
    db.commit()
    log.info("compensated payment %s -> %s", payment.reference, payment.status)
    return payment
