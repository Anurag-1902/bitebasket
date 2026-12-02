"""Published contracts for the payment service."""

from __future__ import annotations

import uuid
from datetime import datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

Method = Literal["ONLINE", "COD"]


class PaymentRequest(BaseModel):
    """Start a payment for an order.

    There is no card number, UPI id, CVV or expiry here, and there never
    will be: the gateway is simulated, so asking for real instrument details
    would be collecting sensitive data for no reason.
    """

    order_id: uuid.UUID
    customer_id: uuid.UUID
    amount: Decimal = Field(gt=0)
    method: Method = "ONLINE"
    order_number: str = Field(default="", max_length=24)
    force_outcome: Literal["success", "failure"] | None = Field(
        default=None,
        description=(
            "Demo switch. Forces the simulated gateway to succeed or fail, "
            "so a failure can be shown on demand instead of waited for."
        ),
    )


class PaymentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    order_id: uuid.UUID
    order_number: str
    customer_id: uuid.UUID
    method: Method
    status: str
    amount: Decimal
    reference: str
    failure_reason: str | None
    created_at: datetime
    settled_at: datetime | None


class PaymentStats(BaseModel):
    collected_revenue: Decimal
    pending_collection: Decimal
    refunded: Decimal
    successful_payments: int
    failed_payments: int
    status_breakdown: dict[str, int]
