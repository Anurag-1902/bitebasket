"""The data delegate endpoint.

Unit 2, "The Data Delegate Pattern": when several services need the same
data, you do not let them all read the table. You nominate one owner and
everybody else asks the owner.

Here the catalogue owns menu items and their prices. The order service
needs both, so it calls this endpoint. The consequences are worth saying
out loud in a viva:

  * a browser cannot tamper with prices, because the price in the request
    body is ignored - only this service's number is used
  * a menu that has gone out of stock cannot be ordered, because
    availability is read at order time from the owning service
  * the order service can be deployed without knowing the catalogue's
    schema; it only knows this contract
"""

from __future__ import annotations

import uuid
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import MenuItem, Restaurant
from ..schemas import PricedItem, ValidateRequest, ValidateResponse

router = APIRouter(prefix="/restaurants", tags=["data delegate"])


@router.post(
    "/{restaurant_id}/validate",
    response_model=ValidateResponse,
    summary="Validate a basket and return authoritative prices",
)
def validate_basket(
    restaurant_id: uuid.UUID,
    payload: ValidateRequest,
    db: Session = Depends(get_db),
) -> ValidateResponse:
    restaurant = db.get(Restaurant, restaurant_id)
    if restaurant is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Restaurant not found")
    if not restaurant.is_active:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"{restaurant.name} is not accepting orders right now",
        )

    wanted = {item.menu_item_id: item.quantity for item in payload.items}
    found = db.scalars(select(MenuItem).where(MenuItem.id.in_(wanted.keys()))).all()
    by_id = {item.id: item for item in found}

    priced: list[PricedItem] = []
    rejected: list[str] = []
    subtotal = Decimal("0.00")

    for menu_item_id, quantity in wanted.items():
        item = by_id.get(menu_item_id)

        if item is None:
            rejected.append(f"Item {menu_item_id} is no longer on the menu")
            continue
        if item.restaurant_id != restaurant_id:
            # A basket may only contain items from one restaurant.
            rejected.append(f"{item.name} does not belong to {restaurant.name}")
            continue
        if not item.is_available:
            rejected.append(f"{item.name} is out of stock")
            continue

        line_total = (item.price * quantity).quantize(Decimal("0.01"))
        subtotal += line_total
        priced.append(
            PricedItem(
                menu_item_id=item.id,
                name=item.name,
                unit_price=item.price,
                quantity=quantity,
                line_total=line_total,
                is_vegetarian=item.is_vegetarian,
                image_key=item.image_key,
            )
        )

    return ValidateResponse(
        valid=not rejected and bool(priced),
        restaurant_id=restaurant.id,
        restaurant_name=restaurant.name,
        delivery_fee=restaurant.delivery_fee,
        delivery_minutes=restaurant.delivery_minutes,
        items=priced,
        subtotal=subtotal.quantize(Decimal("0.01")),
        rejected=rejected,
    )
