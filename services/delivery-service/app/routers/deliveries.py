"""Delivery tracking and partner management."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .. import service
from ..auth import Principal, current_user, require_admin
from ..database import get_db
from ..models import DELIVERY_STATUSES, Delivery, DeliveryPartner
from ..schemas import DeliveryOut, DeliveryStats, DeliveryStatusUpdate, PartnerOut

router = APIRouter(tags=["delivery"])


# ---------------------------- partners ----------------------------
@router.get(
    "/delivery-partners",
    response_model=list[PartnerOut],
    summary="The delivery fleet (admin only)",
)
def list_partners(
    _: Principal = Depends(require_admin), db: Session = Depends(get_db)
) -> list[PartnerOut]:
    rows = db.scalars(select(DeliveryPartner).order_by(DeliveryPartner.name)).all()
    return [PartnerOut.model_validate(row) for row in rows]


# ---------------------------- deliveries ----------------------------
@router.get("/deliveries/admin/stats", response_model=DeliveryStats, summary="Fleet and load")
def stats(_: Principal = Depends(require_admin), db: Session = Depends(get_db)) -> DeliveryStats:
    rows = db.execute(select(Delivery.status, func.count()).group_by(Delivery.status)).all()
    breakdown = dict.fromkeys(DELIVERY_STATUSES, 0)
    for name, count in rows:
        breakdown[name] = count

    return DeliveryStats(
        total_partners=db.scalar(select(func.count()).select_from(DeliveryPartner)) or 0,
        available_partners=db.scalar(
            select(func.count())
            .select_from(DeliveryPartner)
            .where(DeliveryPartner.is_active.is_(True), DeliveryPartner.active_deliveries == 0)
        )
        or 0,
        active_deliveries=breakdown["ASSIGNED"]
        + breakdown["PICKED_UP"]
        + breakdown["OUT_FOR_DELIVERY"],
        completed_deliveries=breakdown["DELIVERED"],
        status_breakdown=breakdown,
    )


@router.get("/deliveries", response_model=list[DeliveryOut], summary="Every delivery (admin only)")
def list_deliveries(
    _: Principal = Depends(require_admin),
    db: Session = Depends(get_db),
    delivery_status: str | None = Query(default=None, alias="status"),
    limit: int = Query(default=100, ge=1, le=500),
) -> list[DeliveryOut]:
    stmt = select(Delivery).order_by(Delivery.assigned_at.desc()).limit(limit)
    if delivery_status:
        if delivery_status not in DELIVERY_STATUSES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Unknown status. Expected one of {list(DELIVERY_STATUSES)}",
            )
        stmt = stmt.where(Delivery.status == delivery_status)
    return [DeliveryOut.model_validate(row) for row in db.scalars(stmt).all()]


@router.get(
    "/deliveries/order/{order_id}",
    response_model=DeliveryOut,
    summary="The delivery for one order",
)
def delivery_for_order(
    order_id: uuid.UUID,
    principal: Principal = Depends(current_user),
    db: Session = Depends(get_db),
) -> DeliveryOut:
    delivery = db.scalar(select(Delivery).where(Delivery.order_id == order_id))
    if delivery is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No delivery has been assigned for that order yet",
        )
    if str(delivery.customer_id) != principal.id and not principal.is_admin:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not found")
    return DeliveryOut.model_validate(delivery)


@router.patch(
    "/deliveries/{delivery_id}/status",
    response_model=DeliveryOut,
    summary="Advance a delivery (admin only)",
    description=(
        "Publishes `delivery.status_updated`. Moving to `DELIVERED` is what "
        "eventually makes the order service mark the order delivered and the "
        "payment service collect cash on delivery."
    ),
)
def update_delivery_status(
    delivery_id: uuid.UUID,
    payload: DeliveryStatusUpdate,
    _: Principal = Depends(require_admin),
    db: Session = Depends(get_db),
) -> DeliveryOut:
    delivery = db.get(Delivery, delivery_id)
    if delivery is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Delivery not found")
    try:
        updated = service.update_status(db, delivery, payload.status)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    return DeliveryOut.model_validate(updated)
