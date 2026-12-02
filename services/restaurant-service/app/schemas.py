"""Published contracts for the catalogue service."""

from __future__ import annotations

import uuid
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field


# ---------------------------- queries ----------------------------
class CategoryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    slug: str
    image_key: str


class MenuItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    restaurant_id: uuid.UUID
    category_id: uuid.UUID | None
    name: str
    description: str
    price: Decimal
    image_key: str
    is_vegetarian: bool
    is_available: bool
    is_bestseller: bool


class RestaurantOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    slug: str
    description: str
    cuisine: str
    area: str
    image_key: str
    rating: Decimal
    rating_count: int
    delivery_fee: Decimal
    delivery_minutes: int
    price_for_two: Decimal
    is_active: bool


class MenuSection(BaseModel):
    """Menu items grouped under one category heading."""

    category: str
    items: list[MenuItemOut]


class RestaurantDetail(RestaurantOut):
    menu: list[MenuSection]


class DishSearchResult(MenuItemOut):
    """A dish, plus enough of its restaurant to render a search row."""

    restaurant_name: str
    restaurant_slug: str
    restaurant_rating: Decimal
    delivery_minutes: int


# ------------------- the data delegate contract -------------------
class ValidateItem(BaseModel):
    menu_item_id: uuid.UUID
    quantity: int = Field(ge=1, le=20)


class ValidateRequest(BaseModel):
    """What the order service sends when a customer places an order."""

    items: list[ValidateItem] = Field(min_length=1)


class PricedItem(BaseModel):
    menu_item_id: uuid.UUID
    name: str
    unit_price: Decimal
    quantity: int
    line_total: Decimal
    is_vegetarian: bool
    image_key: str


class ValidateResponse(BaseModel):
    """The authoritative answer: what these items are, and what they cost.

    The order service never trusts prices sent by the browser; it trusts
    only this response, because this service owns the menu.
    """

    valid: bool
    restaurant_id: uuid.UUID
    restaurant_name: str
    delivery_fee: Decimal
    delivery_minutes: int
    items: list[PricedItem]
    subtotal: Decimal
    rejected: list[str] = Field(
        default_factory=list,
        description="Human-readable reasons an item could not be ordered.",
    )


# ------------------------ admin write models ------------------------
class RestaurantWrite(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    description: str = ""
    cuisine: str = Field(min_length=2, max_length=120)
    area: str = "Bengaluru"
    image_key: str = "thali"
    rating: Decimal = Decimal("4.0")
    rating_count: int = 0
    delivery_fee: Decimal = Decimal("25")
    delivery_minutes: int = 30
    price_for_two: Decimal = Decimal("400")
    is_active: bool = True


class MenuItemWrite(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    description: str = ""
    price: Decimal = Field(gt=0)
    category_id: uuid.UUID | None = None
    image_key: str = "thali"
    is_vegetarian: bool = True
    is_available: bool = True
    is_bestseller: bool = False


class AvailabilityUpdate(BaseModel):
    is_available: bool


class CatalogueStats(BaseModel):
    total_restaurants: int
    active_restaurants: int
    total_menu_items: int
    unavailable_menu_items: int
