"""Customer-facing order endpoints."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import saga, service
from ..auth import Principal, current_user
from ..catalogue_client import BasketRejected, CatalogueUnavailable
from ..database import get_db
from ..models import Order
from ..schemas import (
    CancelRequest,
    CreateOrderRequest,
    OrderOut,
    SagaStepOut,
)

router = APIRouter(prefix="/orders", tags=["orders"])


def _owned_order(db: Session, order_id: uuid.UUID, principal: Principal) -> Order:
    order = service.find_by_id(db, order_id)
    if order is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")
    if str(order.customer_id) != principal.id and not principal.is_admin:
        # 404 rather than 403, so order ids cannot be probed.
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")
    return order


@router.post(
    "",
    response_model=OrderOut,
    status_code=status.HTTP_201_CREATED,
    summary="Place an order",
    description=(
        "Creates an order in `PENDING_PAYMENT` and publishes `order.created`.\n\n"
        "The basket is priced by the restaurant service first, so prices in the "
        "request body are ignored. Payment is initiated separately: the API "
        "Gateway's `POST /api/checkout` does both calls in one round trip."
    ),
)
def place_order(
    payload: CreateOrderRequest,
    principal: Principal = Depends(current_user),
    db: Session = Depends(get_db),
) -> OrderOut:
    try:
        order = service.create_order(
            db,
            customer_id=uuid.UUID(principal.id),
            customer_name=principal.name or principal.email,
            restaurant_id=payload.restaurant_id,
            basket=[(line.menu_item_id, line.quantity) for line in payload.items],
            delivery_address=payload.delivery_address.strip(),
            payment_method=payload.payment_method,
        )
    except BasketRejected as exc:
        # The catalogue answered, and the answer was no.
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=exc.reasons) from exc
    except CatalogueUnavailable as exc:
        # Fault isolation has a limit: this is the one dependency whose
        # absence must stop an order, because we would not know the total.
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)
        ) from exc

    return OrderOut.model_validate(order)


@router.get("", response_model=list[OrderOut], summary="My orders, newest first")
def my_orders(
    principal: Principal = Depends(current_user), db: Session = Depends(get_db)
) -> list[OrderOut]:
    rows = db.scalars(
        select(Order)
        .where(Order.customer_id == uuid.UUID(principal.id))
        .order_by(Order.placed_at.desc())
    ).all()
    return [OrderOut.model_validate(row) for row in rows]


@router.get(
    "/{order_id}",
    response_model=OrderOut,
    summary="One order, with its full status history",
)
def order_detail(
    order_id: uuid.UUID,
    principal: Principal = Depends(current_user),
    db: Session = Depends(get_db),
) -> OrderOut:
    return OrderOut.model_validate(_owned_order(db, order_id, principal))


@router.post("/{order_id}/cancel", response_model=OrderOut, summary="Cancel an eligible order")
def cancel_order(
    order_id: uuid.UUID,
    payload: CancelRequest,
    principal: Principal = Depends(current_user),
    db: Session = Depends(get_db),
) -> OrderOut:
    order = _owned_order(db, order_id, principal)
    if not service.can_cancel(order):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"An order that is already {order.status} cannot be cancelled",
        )
    return OrderOut.model_validate(service.cancel(db, order, payload.reason))


@router.get(
    "/{order_id}/saga",
    response_model=list[SagaStepOut],
    summary="The saga routing slip for this order",
    description=(
        "Every step of the order placement saga, with its compensating action "
        "and whether that compensation has run. Useful during a demo: force a "
        "payment failure and watch the completed steps flip to `COMPENSATED`."
    ),
)
def order_saga(
    order_id: uuid.UUID,
    principal: Principal = Depends(current_user),
    db: Session = Depends(get_db),
) -> list[SagaStepOut]:
    order = _owned_order(db, order_id, principal)
    return [SagaStepOut.model_validate(step) for step in saga.slip(db, order.id)]
