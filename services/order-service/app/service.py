"""Order lifecycle logic, kept out of the routers.

Everything that changes an order goes through `transition`, so that the
append-only history and the published event can never drift apart from the
order row itself.
"""

from __future__ import annotations

import logging
import uuid
from datetime import UTC, datetime
from decimal import Decimal

from sqlalchemy import select, text
from sqlalchemy.orm import Session

from . import saga
from .catalogue_client import to_decimal, validate_basket
from .config import settings
from .events import publish
from .models import CANCELLABLE, KITCHEN_TRANSITIONS, Order, OrderItem, OrderStatusHistory

log = logging.getLogger("order-service")


# ----------------------------------------------------------------------
# helpers
# ----------------------------------------------------------------------
def next_order_number(db: Session) -> str:
    """BB-2512-1001 style numbers, from a database sequence."""
    seq = db.execute(text("SELECT nextval('order_number_seq')")).scalar_one()
    stamp = datetime.now(tz=UTC).strftime("%y%m")
    return f"BB-{stamp}-{int(seq)}"


def compute_totals(
    subtotal: Decimal, delivery_fee: Decimal, tax_rate: float
) -> tuple[Decimal, Decimal]:
    """Return (tax, total), rounded to paise.

    Pulled out as a pure function so the arithmetic can be unit tested
    without a database, a broker or a running catalogue.
    """
    tax = (subtotal * Decimal(str(tax_rate))).quantize(Decimal("0.01"))
    total = (subtotal + delivery_fee + tax).quantize(Decimal("0.01"))
    return tax, total


def transition(
    db: Session,
    order: Order,
    status: str,
    note: str = "",
    source: str = "order-service",
) -> None:
    """Move an order to a new status and append to its history.

    Caller commits. The history row is appended, never updated, which is
    what makes the table an audit trail rather than a cache of the current
    status.
    """
    order.status = status
    db.add(
        OrderStatusHistory(
            id=uuid.uuid4(),
            order_id=order.id,
            status=status,
            note=note[:255],
            source=source,
        )
    )
    log.info("order %s -> %s (%s)", order.order_number, status, note or source)


# ----------------------------------------------------------------------
# saga step 1 + 2: price the basket, then write the order
# ----------------------------------------------------------------------
def create_order(
    db: Session,
    *,
    customer_id: uuid.UUID,
    customer_name: str,
    restaurant_id: uuid.UUID,
    basket: list[tuple[uuid.UUID, int]],
    delivery_address: str,
    payment_method: str,
) -> Order:
    """Create an order in PENDING_PAYMENT and publish `order.created`.

    Raises CatalogueUnavailable or BasketRejected from the catalogue client;
    the router turns those into 503 and 409 respectively.
    """
    # --- step 1: the catalogue prices the basket (data delegate) ---
    priced = validate_basket(restaurant_id, basket)

    subtotal = to_decimal(priced["subtotal"])
    delivery_fee = to_decimal(priced["delivery_fee"])
    tax, total = compute_totals(subtotal, delivery_fee, settings.tax_rate)

    # --- step 2: write the order ---
    order = Order(
        id=uuid.uuid4(),
        order_number=next_order_number(db),
        customer_id=customer_id,
        restaurant_id=restaurant_id,
        customer_name=customer_name,
        restaurant_name=priced["restaurant_name"],
        delivery_address=delivery_address,
        status="PENDING_PAYMENT",
        payment_method=payment_method,
        payment_status="PENDING",
        subtotal=subtotal,
        delivery_fee=delivery_fee,
        tax=tax,
        total=total,
        estimated_minutes=int(priced["delivery_minutes"]),
    )
    db.add(order)
    db.flush()  # we need order.id for the children

    for line in priced["items"]:
        db.add(
            OrderItem(
                id=uuid.uuid4(),
                order_id=order.id,
                menu_item_id=uuid.UUID(line["menu_item_id"]),
                name=line["name"],
                unit_price=to_decimal(line["unit_price"]),
                quantity=int(line["quantity"]),
                line_total=to_decimal(line["line_total"]),
                is_vegetarian=bool(line["is_vegetarian"]),
                image_key=line.get("image_key", "thali"),
            )
        )

    saga.record(db, order.id, "validate_basket", "DONE", "priced by restaurant-service")
    saga.record(db, order.id, "create_order", "DONE", f"total {total}")
    transition(db, order, "PENDING_PAYMENT", "Order placed, awaiting payment")
    db.commit()
    db.refresh(order)

    publish(
        "order.created",
        {
            "order_id": str(order.id),
            "order_number": order.order_number,
            "customer_id": str(order.customer_id),
            "customer_name": order.customer_name,
            "restaurant_id": str(order.restaurant_id),
            "restaurant_name": order.restaurant_name,
            "total": str(order.total),
            "payment_method": order.payment_method,
            "item_count": len(order.items),
        },
    )
    return order


# ----------------------------------------------------------------------
# saga step 4: confirmation, driven by a payment event
# ----------------------------------------------------------------------
def confirm_after_payment(
    db: Session, order: Order, *, payment_id: str | None, payment_status: str
) -> None:
    """Payment settled, so confirm the order and let delivery know."""
    if order.status != "PENDING_PAYMENT":
        # Arrived late, or a duplicate that slipped past the ledger.
        log.info(
            "ignoring payment event for order %s in status %s", order.order_number, order.status
        )
        return

    order.payment_id = uuid.UUID(payment_id) if payment_id else None
    order.payment_status = payment_status

    note = (
        "Payment received"
        if payment_status == "PAID"
        else "Cash on delivery accepted, to be collected on handover"
    )
    saga.record(db, order.id, "authorize_payment", "DONE", note)
    saga.record(db, order.id, "confirm_order", "DONE", "")
    transition(db, order, "CONFIRMED", note, source="payment event")
    db.commit()

    publish(
        "order.confirmed",
        {
            "order_id": str(order.id),
            "order_number": order.order_number,
            "customer_id": str(order.customer_id),
            "customer_name": order.customer_name,
            "restaurant_id": str(order.restaurant_id),
            "restaurant_name": order.restaurant_name,
            "delivery_address": order.delivery_address,
            "payment_method": order.payment_method,
            "total": str(order.total),
        },
    )


def fail_after_payment(db: Session, order: Order, reason: str) -> None:
    """Payment failed: record it, compensate the saga, tell everyone."""
    if order.status not in {"PENDING_PAYMENT"}:
        log.info("ignoring failure for order %s in status %s", order.order_number, order.status)
        return

    order.payment_status = "FAILED"
    order.cancel_reason = reason[:255]
    saga.record(db, order.id, "authorize_payment", "FAILED", reason)
    saga.compensate(db, order.id, f"payment failed: {reason}")
    transition(db, order, "PAYMENT_FAILED", reason, source="payment event")
    db.commit()

    publish(
        "order.cancelled",
        {
            "order_id": str(order.id),
            "order_number": order.order_number,
            "customer_id": str(order.customer_id),
            "reason": reason,
            "cause": "PAYMENT_FAILED",
        },
    )


# ----------------------------------------------------------------------
# saga step 5 and onwards: delivery events
# ----------------------------------------------------------------------
DELIVERY_TO_ORDER = {
    "ASSIGNED": None,  # the order stays CONFIRMED or PREPARING
    "PICKED_UP": "OUT_FOR_DELIVERY",
    "OUT_FOR_DELIVERY": "OUT_FOR_DELIVERY",
    "DELIVERED": "DELIVERED",
}


def apply_delivery_assignment(db: Session, order: Order, data: dict) -> None:
    order.delivery_id = uuid.UUID(data["delivery_id"])
    order.delivery_partner_name = data.get("partner_name")
    order.delivery_partner_phone = data.get("partner_phone")
    if data.get("eta_minutes"):
        order.estimated_minutes = int(data["eta_minutes"])

    saga.record(db, order.id, "assign_delivery", "DONE", str(data.get("partner_name") or ""))
    db.add(
        OrderStatusHistory(
            id=uuid.uuid4(),
            order_id=order.id,
            status=order.status,
            note=f"{data.get('partner_name', 'A partner')} will deliver this order",
            source="delivery event",
        )
    )
    db.commit()


def apply_delivery_status(db: Session, order: Order, delivery_status: str) -> None:
    target = DELIVERY_TO_ORDER.get(delivery_status)
    if target is None or order.status == target:
        return
    if order.status in {"CANCELLED", "PAYMENT_FAILED"}:
        return

    if target == "DELIVERED":
        order.delivered_at = datetime.now(tz=UTC)
        transition(db, order, "DELIVERED", "Order delivered", source="delivery event")
        db.commit()
        publish(
            "order.delivered",
            {
                "order_id": str(order.id),
                "order_number": order.order_number,
                "customer_id": str(order.customer_id),
                "restaurant_name": order.restaurant_name,
                "payment_method": order.payment_method,
                "total": str(order.total),
            },
        )
        return

    transition(
        db,
        order,
        target,
        f"Delivery is {delivery_status.lower().replace('_', ' ')}",
        source="delivery event",
    )
    db.commit()


# ----------------------------------------------------------------------
# customer and administrator actions
# ----------------------------------------------------------------------
def cancel(db: Session, order: Order, reason: str) -> Order:
    order.cancel_reason = reason[:255]
    saga.compensate(db, order.id, reason)
    transition(db, order, "CANCELLED", reason, source="customer")
    db.commit()
    db.refresh(order)

    publish(
        "order.cancelled",
        {
            "order_id": str(order.id),
            "order_number": order.order_number,
            "customer_id": str(order.customer_id),
            "reason": reason,
            "cause": "CANCELLED_BY_CUSTOMER",
            "payment_method": order.payment_method,
            "payment_status": order.payment_status,
        },
    )
    return order


def can_cancel(order: Order) -> bool:
    return order.status in CANCELLABLE


def set_kitchen_status(db: Session, order: Order, status: str) -> Order:
    allowed_from = KITCHEN_TRANSITIONS[status]
    if order.status not in allowed_from:
        raise ValueError(
            f"An order in {order.status} cannot move to {status}; "
            f"expected one of {sorted(allowed_from)}"
        )
    transition(
        db,
        order,
        status,
        f"Kitchen marked the order {status.lower().replace('_', ' ')}",
        source="admin",
    )
    db.commit()
    db.refresh(order)
    return order


def find_by_id(db: Session, order_id: uuid.UUID) -> Order | None:
    return db.scalar(select(Order).where(Order.id == order_id))
