"""Payment endpoints."""

from __future__ import annotations

import uuid
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .. import service
from ..auth import Principal, current_user, require_admin
from ..database import get_db
from ..models import PAYMENT_STATUSES, Payment
from ..schemas import PaymentOut, PaymentRequest, PaymentStats

router = APIRouter(prefix="/payments", tags=["payments"])


# ------------------------------ admin ------------------------------
# Declared before /{payment_id} so that "admin" is not parsed as a UUID.
@router.get("/admin/stats", response_model=PaymentStats, summary="Revenue and outcomes")
def admin_stats(
    _: Principal = Depends(require_admin), db: Session = Depends(get_db)
) -> PaymentStats:
    rows = db.execute(
        select(Payment.status, func.count(), func.coalesce(func.sum(Payment.amount), 0)).group_by(
            Payment.status
        )
    ).all()

    breakdown = dict.fromkeys(PAYMENT_STATUSES, 0)
    totals = {name: Decimal("0.00") for name in PAYMENT_STATUSES}
    for name, count, amount in rows:
        breakdown[name] = count
        totals[name] = Decimal(str(amount))

    return PaymentStats(
        # Revenue means money actually received: an online payment that
        # settled, or cash collected at the door.
        collected_revenue=(totals["PAID"] + totals["COLLECTED"]).quantize(Decimal("0.01")),
        pending_collection=totals["PENDING_COLLECTION"].quantize(Decimal("0.01")),
        refunded=totals["REFUNDED"].quantize(Decimal("0.01")),
        successful_payments=breakdown["PAID"] + breakdown["COLLECTED"],
        failed_payments=breakdown["FAILED"],
        status_breakdown=breakdown,
    )


@router.get("/admin/all", response_model=list[PaymentOut], summary="Every payment")
def admin_all(
    _: Principal = Depends(require_admin),
    db: Session = Depends(get_db),
    limit: int = Query(default=100, ge=1, le=500),
) -> list[PaymentOut]:
    rows = db.scalars(select(Payment).order_by(Payment.created_at.desc()).limit(limit)).all()
    return [PaymentOut.model_validate(row) for row in rows]


# ---------------------------- processing ----------------------------
@router.post(
    "",
    response_model=PaymentOut,
    status_code=status.HTTP_201_CREATED,
    summary="Process a payment for an order",
    description=(
        "Simulated. An ONLINE payment succeeds with probability "
        "`PAYMENT_SUCCESS_RATE`; a COD payment is recorded as "
        "`PENDING_COLLECTION` and collected when the order is delivered.\n\n"
        "Publishes `payment.completed` or `payment.failed`. No real card, UPI "
        "or bank details are requested or stored."
    ),
)
def create_payment(
    payload: PaymentRequest,
    principal: Principal = Depends(current_user),
    db: Session = Depends(get_db),
) -> PaymentOut:
    # A customer may only pay for their own order.
    if str(payload.customer_id) != principal.id and not principal.is_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="A payment can only be made for your own order",
        )

    existing = db.scalar(
        select(Payment).where(
            Payment.order_id == payload.order_id,
            Payment.status.in_(["PAID", "PENDING_COLLECTION", "COLLECTED"]),
        )
    )
    if existing is not None:
        # Idempotent in the way that matters: a double-submitted checkout
        # returns the original payment instead of charging twice.
        return PaymentOut.model_validate(existing)

    payment = service.process(
        db,
        order_id=payload.order_id,
        customer_id=payload.customer_id,
        amount=payload.amount,
        method=payload.method,
        order_number=payload.order_number,
        force_outcome=payload.force_outcome,
    )
    return PaymentOut.model_validate(payment)


@router.get("", response_model=list[PaymentOut], summary="My payment history")
def my_payments(
    principal: Principal = Depends(current_user), db: Session = Depends(get_db)
) -> list[PaymentOut]:
    rows = db.scalars(
        select(Payment)
        .where(Payment.customer_id == uuid.UUID(principal.id))
        .order_by(Payment.created_at.desc())
    ).all()
    return [PaymentOut.model_validate(row) for row in rows]


@router.get("/order/{order_id}", response_model=list[PaymentOut], summary="Payments for one order")
def payments_for_order(
    order_id: uuid.UUID,
    principal: Principal = Depends(current_user),
    db: Session = Depends(get_db),
) -> list[PaymentOut]:
    rows = db.scalars(
        select(Payment).where(Payment.order_id == order_id).order_by(Payment.created_at)
    ).all()
    if rows and str(rows[0].customer_id) != principal.id and not principal.is_admin:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not found")
    return [PaymentOut.model_validate(row) for row in rows]


@router.get("/{payment_id}", response_model=PaymentOut, summary="One payment")
def payment_detail(
    payment_id: uuid.UUID,
    principal: Principal = Depends(current_user),
    db: Session = Depends(get_db),
) -> PaymentOut:
    payment = db.get(Payment, payment_id)
    if payment is None or (str(payment.customer_id) != principal.id and not principal.is_admin):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Payment not found")
    return PaymentOut.model_validate(payment)
