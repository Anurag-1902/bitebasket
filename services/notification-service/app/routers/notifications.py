"""Reading and dismissing notifications."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..auth import Principal, current_user, require_admin
from ..consumers import QUEUE, ROUTING_KEYS
from ..database import get_db
from ..models import Notification, ProcessedEvent
from ..schemas import ConsumerStats, NotificationFeed, NotificationOut, UnreadCount

router = APIRouter(prefix="/notifications", tags=["notifications"])


def _unread(db: Session, customer_id: str) -> int:
    return (
        db.scalar(
            select(func.count())
            .select_from(Notification)
            .where(Notification.customer_id == customer_id, Notification.is_read.is_(False))
        )
        or 0
    )


@router.get(
    "/admin/consumer-stats",
    response_model=ConsumerStats,
    summary="Queue and projection counters (admin only)",
    description=(
        "Shows how many events this service has folded into its read model. "
        "Useful during the fault-isolation demo: stop the service, place "
        "orders, restart it, and watch `events_processed` jump as the durable "
        "queue drains."
    ),
)
def consumer_stats(
    _: Principal = Depends(require_admin), db: Session = Depends(get_db)
) -> ConsumerStats:
    return ConsumerStats(
        queue=QUEUE,
        bound_event_types=ROUTING_KEYS,
        notifications_stored=db.scalar(select(func.count()).select_from(Notification)) or 0,
        unread=db.scalar(
            select(func.count()).select_from(Notification).where(Notification.is_read.is_(False))
        )
        or 0,
        events_processed=db.scalar(select(func.count()).select_from(ProcessedEvent)) or 0,
        last_event_at=db.scalar(select(func.max(Notification.created_at))),
    )


@router.get("", response_model=NotificationFeed, summary="My notifications")
def feed(
    principal: Principal = Depends(current_user),
    db: Session = Depends(get_db),
    limit: int = Query(default=30, ge=1, le=100),
) -> NotificationFeed:
    rows = db.scalars(
        select(Notification)
        .where(Notification.customer_id == principal.id)
        .order_by(Notification.created_at.desc())
        .limit(limit)
    ).all()
    return NotificationFeed(
        unread_count=_unread(db, principal.id),
        notifications=[NotificationOut.model_validate(row) for row in rows],
    )


@router.get("/unread-count", response_model=UnreadCount, summary="Just the badge number")
def unread_count(
    principal: Principal = Depends(current_user), db: Session = Depends(get_db)
) -> UnreadCount:
    """Polled by the bell icon. Kept separate from the feed so the badge can
    refresh often without shipping the whole list each time."""
    return UnreadCount(unread_count=_unread(db, principal.id))


@router.patch("/{notification_id}/read", response_model=NotificationOut, summary="Mark one as read")
def mark_read(
    notification_id: str,
    principal: Principal = Depends(current_user),
    db: Session = Depends(get_db),
) -> NotificationOut:
    row = db.get(Notification, notification_id)
    if row is None or row.customer_id != principal.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Notification not found")
    row.is_read = True
    db.commit()
    db.refresh(row)
    return NotificationOut.model_validate(row)


@router.post("/read-all", response_model=UnreadCount, summary="Mark everything as read")
def mark_all_read(
    principal: Principal = Depends(current_user), db: Session = Depends(get_db)
) -> UnreadCount:
    rows = db.scalars(
        select(Notification).where(
            Notification.customer_id == principal.id, Notification.is_read.is_(False)
        )
    ).all()
    for row in rows:
        row.is_read = True
    db.commit()
    return UnreadCount(unread_count=0)
