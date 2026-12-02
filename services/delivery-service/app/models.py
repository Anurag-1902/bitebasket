"""ORM mapping for the delivery schema."""

from __future__ import annotations

import uuid
from datetime import datetime
from decimal import Decimal

from sqlalchemy import (
    Boolean,
    DateTime,
    ForeignKey,
    Integer,
    Numeric,
    String,
    Text,
    Uuid,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .database import Base

DELIVERY_STATUSES = (
    "ASSIGNED",
    "PICKED_UP",
    "OUT_FOR_DELIVERY",
    "DELIVERED",
    "CANCELLED",
)

# A rider may only move forward, and only one step at a time.
ALLOWED_TRANSITIONS: dict[str, set[str]] = {
    "ASSIGNED": {"PICKED_UP", "CANCELLED"},
    "PICKED_UP": {"OUT_FOR_DELIVERY", "CANCELLED"},
    "OUT_FOR_DELIVERY": {"DELIVERED"},
    "DELIVERED": set(),
    "CANCELLED": set(),
}

CLOSED_STATUSES = {"DELIVERED", "CANCELLED"}


class DeliveryPartner(Base):
    __tablename__ = "delivery_partners"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    phone: Mapped[str] = mapped_column(String(20), nullable=False)
    vehicle: Mapped[str] = mapped_column(String(40), nullable=False, default="Two-wheeler")
    zone: Mapped[str] = mapped_column(String(80), nullable=False, default="Bengaluru")
    rating: Mapped[Decimal] = mapped_column(Numeric(2, 1), nullable=False, default=Decimal("4.5"))
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    active_deliveries: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    total_deliveries: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    deliveries: Mapped[list[Delivery]] = relationship(back_populates="partner")


class Delivery(Base):
    __tablename__ = "deliveries"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    order_id: Mapped[uuid.UUID] = mapped_column(Uuid, nullable=False, unique=True)
    order_number: Mapped[str] = mapped_column(String(24), nullable=False, default="")
    customer_id: Mapped[uuid.UUID] = mapped_column(Uuid, nullable=False)
    partner_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("delivery_partners.id", ondelete="SET NULL"), index=True
    )

    status: Mapped[str] = mapped_column(String(30), nullable=False, default="ASSIGNED")
    pickup_name: Mapped[str] = mapped_column(String(120), nullable=False, default="")
    drop_address: Mapped[str] = mapped_column(Text, nullable=False, default="")
    eta_minutes: Mapped[int] = mapped_column(Integer, nullable=False, default=30)

    assigned_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
    delivered_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    partner: Mapped[DeliveryPartner | None] = relationship(
        back_populates="deliveries", lazy="selectin"
    )


class ProcessedEvent(Base):
    __tablename__ = "processed_events"

    event_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    event_type: Mapped[str] = mapped_column(String(60), nullable=False)
    processed_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
