"""Published contracts for the order service."""

from __future__ import annotations

import uuid
from datetime import datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

PaymentMethod = Literal["ONLINE", "COD"]


class BasketLine(BaseModel):
    menu_item_id: uuid.UUID
    quantity: int = Field(ge=1, le=20)


class CreateOrderRequest(BaseModel):
    """What the client sends.

    Note what is absent: prices. The client cannot propose a price, because
    the order service asks the catalogue instead.
    """

    restaurant_id: uuid.UUID
    items: list[BasketLine] = Field(min_length=1)
    delivery_address: str = Field(min_length=5, max_length=400)
    payment_method: PaymentMethod = "ONLINE"


class OrderItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    menu_item_id: uuid.UUID
    name: str
    unit_price: Decimal
    quantity: int
    line_total: Decimal
    is_vegetarian: bool
    image_key: str


class StatusEvent(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    status: str
    note: str
    source: str
    created_at: datetime


class SagaStepOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    step: str
    status: str
    compensation: str
    detail: str
    created_at: datetime
    compensated_at: datetime | None


class OrderOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    order_number: str
    customer_id: uuid.UUID
    customer_name: str
    restaurant_id: uuid.UUID
    restaurant_name: str
    delivery_address: str

    status: str
    payment_method: PaymentMethod
    payment_status: str
    payment_id: uuid.UUID | None

    subtotal: Decimal
    delivery_fee: Decimal
    tax: Decimal
    total: Decimal

    delivery_id: uuid.UUID | None
    delivery_partner_name: str | None
    delivery_partner_phone: str | None
    estimated_minutes: int | None
    cancel_reason: str | None

    placed_at: datetime
    updated_at: datetime
    delivered_at: datetime | None

    items: list[OrderItemOut]
    history: list[StatusEvent]


class CancelRequest(BaseModel):
    reason: str = Field(default="Cancelled by customer", max_length=255)


class KitchenStatusUpdate(BaseModel):
    status: Literal["PREPARING", "READY_FOR_PICKUP"]


class OrderStats(BaseModel):
    total_orders: int
    active_orders: int
    delivered_orders: int
    cancelled_orders: int
    gross_order_value: Decimal
    status_breakdown: dict[str, int]
