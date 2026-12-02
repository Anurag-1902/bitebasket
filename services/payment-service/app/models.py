"""ORM mapping for the payment schema."""

from __future__ import annotations

import uuid
from datetime import datetime
from decimal import Decimal

from sqlalchemy import DateTime, Numeric, String, Uuid, func
from sqlalchemy.orm import Mapped, mapped_column

from .database import Base

# What each status means:
#   PENDING             created, not yet decided
#   PAID                online payment succeeded
#   FAILED              online payment was declined
#   PENDING_COLLECTION  cash on delivery, money not yet in hand
#   COLLECTED           cash collected at handover
#   REFUNDED            compensation for a cancelled, already-paid order
#   VOIDED              compensation for a cancelled cash order
PAYMENT_STATUSES = (
    "PENDING",
    "PAID",
    "FAILED",
    "PENDING_COLLECTION",
    "COLLECTED",
    "REFUNDED",
    "VOIDED",
)

# Statuses that represent money actually received.
REVENUE_STATUSES = {"PAID", "COLLECTED"}


class Payment(Base):
    __tablename__ = "payments"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    order_id: Mapped[uuid.UUID] = mapped_column(Uuid, nullable=False, index=True)
    order_number: Mapped[str] = mapped_column(String(24), nullable=False, default="")
    customer_id: Mapped[uuid.UUID] = mapped_column(Uuid, nullable=False, index=True)

    method: Mapped[str] = mapped_column(String(20), nullable=False)
    status: Mapped[str] = mapped_column(String(30), nullable=False)
    amount: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)

    reference: Mapped[str] = mapped_column(String(40), nullable=False)
    failure_reason: Mapped[str | None] = mapped_column(String(255))

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
    settled_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class ProcessedEvent(Base):
    __tablename__ = "processed_events"

    event_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    event_type: Mapped[str] = mapped_column(String(60), nullable=False)
    processed_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
