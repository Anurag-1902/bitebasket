"""ORM mapping for the notification read model.

Types are chosen to suit SQLite: ids are stored as plain strings rather
than a UUID column type, and timestamps are set in Python rather than by a
server default, because SQLite has no timezone-aware timestamp type.
"""

from __future__ import annotations

from datetime import UTC, datetime

from sqlalchemy import Boolean, DateTime, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from .database import Base

CATEGORIES = ("ORDER", "PAYMENT", "DELIVERY")


def _now() -> datetime:
    return datetime.now(tz=UTC)


class Notification(Base):
    __tablename__ = "notifications"

    id: Mapped[str] = mapped_column(String(36), primary_key=True)
    customer_id: Mapped[str] = mapped_column(String(36), nullable=False, index=True)
    order_id: Mapped[str | None] = mapped_column(String(36))
    order_number: Mapped[str] = mapped_column(String(24), nullable=False, default="")
    category: Mapped[str] = mapped_column(String(20), nullable=False)
    title: Mapped[str] = mapped_column(String(120), nullable=False)
    body: Mapped[str] = mapped_column(Text, nullable=False)
    is_read: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=_now)


class ProcessedEvent(Base):
    __tablename__ = "processed_events"

    event_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    event_type: Mapped[str] = mapped_column(String(60), nullable=False)
    processed_at: Mapped[str] = mapped_column(String(40), nullable=False, default="")
