"""Published contracts for the delivery service."""

from __future__ import annotations

import uuid
from datetime import datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict

DeliveryStatus = Literal["ASSIGNED", "PICKED_UP", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED"]


class PartnerOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    phone: str
    vehicle: str
    zone: str
    rating: Decimal
    is_active: bool
    active_deliveries: int
    total_deliveries: int


class DeliveryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    order_id: uuid.UUID
    order_number: str
    customer_id: uuid.UUID
    status: DeliveryStatus
    pickup_name: str
    drop_address: str
    eta_minutes: int
    assigned_at: datetime
    delivered_at: datetime | None
    partner: PartnerOut | None


class DeliveryStatusUpdate(BaseModel):
    status: DeliveryStatus


class DeliveryStats(BaseModel):
    total_partners: int
    available_partners: int
    active_deliveries: int
    completed_deliveries: int
    status_breakdown: dict[str, int]
