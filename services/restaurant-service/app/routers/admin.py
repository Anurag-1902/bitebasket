"""Administrator writes: restaurants, menus and availability.

Every route here depends on `require_admin`, which verifies the JWT and the
role inside this service. The gateway checks too, but this is the check
that matters: it still holds if somebody calls port 8002 directly.
"""

from __future__ import annotations

import re
import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..auth import Principal, require_admin
from ..database import get_db
from ..models import MenuItem, Restaurant
from ..schemas import (
    AvailabilityUpdate,
    CatalogueStats,
    MenuItemOut,
    MenuItemWrite,
    RestaurantOut,
    RestaurantWrite,
)

router = APIRouter(prefix="/restaurants/admin", tags=["administration"])


def _slugify(value: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-") or "restaurant"


@router.get("/stats", response_model=CatalogueStats, summary="Catalogue counts")
def stats(_: Principal = Depends(require_admin), db: Session = Depends(get_db)) -> CatalogueStats:
    count = lambda stmt: db.scalar(stmt) or 0  # noqa: E731
    return CatalogueStats(
        total_restaurants=count(select(func.count()).select_from(Restaurant)),
        active_restaurants=count(
            select(func.count()).select_from(Restaurant).where(Restaurant.is_active.is_(True))
        ),
        total_menu_items=count(select(func.count()).select_from(MenuItem)),
        unavailable_menu_items=count(
            select(func.count()).select_from(MenuItem).where(MenuItem.is_available.is_(False))
        ),
    )


# --------------------------- restaurants ---------------------------
@router.post(
    "",
    response_model=RestaurantOut,
    status_code=status.HTTP_201_CREATED,
    summary="Add a restaurant",
)
def create_restaurant(
    payload: RestaurantWrite,
    _: Principal = Depends(require_admin),
    db: Session = Depends(get_db),
) -> RestaurantOut:
    slug = _slugify(payload.name)
    if db.scalar(select(Restaurant).where(Restaurant.slug == slug)) is not None:
        slug = f"{slug}-{uuid.uuid4().hex[:4]}"

    restaurant = Restaurant(id=uuid.uuid4(), slug=slug, **payload.model_dump())
    db.add(restaurant)
    db.commit()
    db.refresh(restaurant)
    return RestaurantOut.model_validate(restaurant)


@router.patch("/{restaurant_id}", response_model=RestaurantOut, summary="Edit a restaurant")
def update_restaurant(
    restaurant_id: uuid.UUID,
    payload: RestaurantWrite,
    _: Principal = Depends(require_admin),
    db: Session = Depends(get_db),
) -> RestaurantOut:
    restaurant = db.get(Restaurant, restaurant_id)
    if restaurant is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Restaurant not found")

    for field, value in payload.model_dump().items():
        setattr(restaurant, field, value)
    db.commit()
    db.refresh(restaurant)
    return RestaurantOut.model_validate(restaurant)


@router.delete(
    "/{restaurant_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    # `response_model=None` is required, not decorative: this module uses
    # `from __future__ import annotations`, which makes FastAPI resolve the
    # `-> None` return annotation to NoneType rather than None. NoneType is
    # truthy, so FastAPI would treat it as a response body and refuse to
    # start a 204 route. Saying None explicitly skips that inference.
    response_model=None,
    summary="Remove a restaurant and its menu",
)
def delete_restaurant(
    restaurant_id: uuid.UUID,
    _: Principal = Depends(require_admin),
    db: Session = Depends(get_db),
) -> None:
    restaurant = db.get(Restaurant, restaurant_id)
    if restaurant is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Restaurant not found")
    # Orders already placed keep their own snapshot of the items, so deleting
    # a restaurant here cannot corrupt order history in the order service.
    db.delete(restaurant)
    db.commit()


# ---------------------------- menu items ----------------------------
@router.post(
    "/{restaurant_id}/menu-items",
    response_model=MenuItemOut,
    status_code=status.HTTP_201_CREATED,
    summary="Add a menu item",
)
def create_menu_item(
    restaurant_id: uuid.UUID,
    payload: MenuItemWrite,
    _: Principal = Depends(require_admin),
    db: Session = Depends(get_db),
) -> MenuItemOut:
    if db.get(Restaurant, restaurant_id) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Restaurant not found")

    item = MenuItem(id=uuid.uuid4(), restaurant_id=restaurant_id, **payload.model_dump())
    db.add(item)
    db.commit()
    db.refresh(item)
    return MenuItemOut.model_validate(item)


@router.patch("/menu-items/{item_id}", response_model=MenuItemOut, summary="Edit a menu item")
def update_menu_item(
    item_id: uuid.UUID,
    payload: MenuItemWrite,
    _: Principal = Depends(require_admin),
    db: Session = Depends(get_db),
) -> MenuItemOut:
    item = db.get(MenuItem, item_id)
    if item is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Menu item not found")

    for field, value in payload.model_dump().items():
        setattr(item, field, value)
    db.commit()
    db.refresh(item)
    return MenuItemOut.model_validate(item)


@router.patch(
    "/menu-items/{item_id}/availability",
    response_model=MenuItemOut,
    summary="Mark an item in or out of stock",
)
def set_availability(
    item_id: uuid.UUID,
    payload: AvailabilityUpdate,
    _: Principal = Depends(require_admin),
    db: Session = Depends(get_db),
) -> MenuItemOut:
    item = db.get(MenuItem, item_id)
    if item is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Menu item not found")
    item.is_available = payload.is_available
    db.commit()
    db.refresh(item)
    return MenuItemOut.model_validate(item)


@router.delete(
    "/menu-items/{item_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    # `response_model=None` is required, not decorative: this module uses
    # `from __future__ import annotations`, which makes FastAPI resolve the
    # `-> None` return annotation to NoneType rather than None. NoneType is
    # truthy, so FastAPI would treat it as a response body and refuse to
    # start a 204 route. Saying None explicitly skips that inference.
    response_model=None,
    summary="Remove a menu item",
)
def delete_menu_item(
    item_id: uuid.UUID,
    _: Principal = Depends(require_admin),
    db: Session = Depends(get_db),
) -> None:
    item = db.get(MenuItem, item_id)
    if item is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Menu item not found")
    db.delete(item)
    db.commit()
