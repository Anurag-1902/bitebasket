"""Administrator order management."""

from __future__ import annotations

import uuid
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .. import service
from ..auth import Principal, require_admin
from ..database import get_db
from ..models import ORDER_STATUSES, Order
from ..schemas import KitchenStatusUpdate, OrderOut, OrderStats

router = APIRouter(prefix="/orders/admin", tags=["administration"])


@router.get("/stats", response_model=OrderStats, summary="Order counts and value")
def stats(_: Principal = Depends(require_admin), db: Session = Depends(get_db)) -> OrderStats:
    rows = db.execute(
        select(Order.status, func.count(), func.coalesce(func.sum(Order.total), 0)).group_by(
            Order.status
        )
    ).all()

    breakdown = dict.fromkeys(ORDER_STATUSES, 0)
    total_orders = 0
    gross = Decimal("0.00")
    active = 0
    for status_name, count, value in rows:
        breakdown[status_name] = count
        total_orders += count
        if status_name not in {"CANCELLED", "PAYMENT_FAILED"}:
            gross += Decimal(str(value))
        if status_name in {"CONFIRMED", "PREPARING", "READY_FOR_PICKUP", "OUT_FOR_DELIVERY"}:
            active += count

    return OrderStats(
        total_orders=total_orders,
        active_orders=active,
        delivered_orders=breakdown["DELIVERED"],
        cancelled_orders=breakdown["CANCELLED"] + breakdown["PAYMENT_FAILED"],
        gross_order_value=gross.quantize(Decimal("0.01")),
        status_breakdown=breakdown,
    )


@router.get("/all", response_model=list[OrderOut], summary="Every order, filterable")
def all_orders(
    _: Principal = Depends(require_admin),
    db: Session = Depends(get_db),
    order_status: str | None = Query(default=None, alias="status"),
    limit: int = Query(default=100, ge=1, le=500),
) -> list[OrderOut]:
    stmt = select(Order).order_by(Order.placed_at.desc()).limit(limit)
    if order_status:
        if order_status not in ORDER_STATUSES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Unknown status. Expected one of {list(ORDER_STATUSES)}",
            )
        stmt = stmt.where(Order.status == order_status)
    return [OrderOut.model_validate(row) for row in db.scalars(stmt).all()]


@router.patch(
    "/{order_id}/status",
    response_model=OrderOut,
    summary="Advance the kitchen status (PREPARING, READY_FOR_PICKUP)",
)
def update_kitchen_status(
    order_id: uuid.UUID,
    payload: KitchenStatusUpdate,
    _: Principal = Depends(require_admin),
    db: Session = Depends(get_db),
) -> OrderOut:
    order = service.find_by_id(db, order_id)
    if order is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")
    try:
        updated = service.set_kitchen_status(db, order, payload.status)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    return OrderOut.model_validate(updated)
