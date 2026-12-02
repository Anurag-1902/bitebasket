"""Payments for the sample orders, so the dashboard shows real revenue.

The amounts are recomputed here from the same basket figures the order
service seeds. Yes, that is duplication - and it is the honest kind: this
service cannot read `order_db`, so if it needs an amount it has to be told
one. In production that telling happens in the `POST /payments` request;
in a seed it happens here.
"""

from __future__ import annotations

import logging
from decimal import Decimal

from sqlalchemy import select

from .database import new_session
from .ids import order_id, payment_id, user_id
from .models import Payment

log = logging.getLogger("seed")

TAX_RATE = Decimal("0.05")
DELIVERY_FEE = Decimal("25.00")

# (slug, customer slug, order number, method, status, basket subtotal)
SAMPLE_PAYMENTS = [
    ("sample-delivered-1", "ananya", "BB-SEED-1001", "ONLINE", "PAID", "250.00"),
    ("sample-delivered-2", "rahul", "BB-SEED-1002", "COD", "COLLECTED", "540.00"),
    ("sample-active-1", "ananya", "BB-SEED-1003", "ONLINE", "PAID", "696.00"),
    ("sample-preparing-1", "meera", "BB-SEED-1004", "COD", "PENDING_COLLECTION", "460.00"),
    ("sample-cancelled-1", "rahul", "BB-SEED-1005", "ONLINE", "REFUNDED", "180.00"),
]


def _total(subtotal: str) -> Decimal:
    value = Decimal(subtotal)
    tax = (value * TAX_RATE).quantize(Decimal("0.01"))
    return (value + DELIVERY_FEE + tax).quantize(Decimal("0.01"))


def run() -> None:
    db = new_session()
    try:
        created = 0
        for slug, customer, order_number, method, payment_status, subtotal in SAMPLE_PAYMENTS:
            pid = payment_id(slug)
            if db.get(Payment, pid) is not None:
                continue
            db.add(
                Payment(
                    id=pid,
                    order_id=order_id(slug),
                    order_number=order_number,
                    customer_id=user_id(customer),
                    method=method,
                    status=payment_status,
                    amount=_total(subtotal),
                    reference=f"{'PAY' if method == 'ONLINE' else 'COD'}-SEED{slug[-1]}0000",
                    failure_reason="Customer cancelled before the kitchen started"
                    if payment_status == "REFUNDED"
                    else None,
                )
            )
            created += 1
        db.commit()
        log.info(
            "seed complete: %s new payment(s), %s total",
            created,
            len(db.scalars(select(Payment)).all()),
        )
    finally:
        db.close()


if __name__ == "__main__":
    logging.basicConfig(level="INFO")
    run()
