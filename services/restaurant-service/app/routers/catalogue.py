"""Public catalogue queries: browse, search, filter, sort."""

from __future__ import annotations

import uuid
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Category, MenuItem, Restaurant
from ..schemas import (
    CategoryOut,
    DishSearchResult,
    MenuItemOut,
    MenuSection,
    RestaurantDetail,
    RestaurantOut,
)

router = APIRouter(tags=["catalogue"])

SortKey = Literal["rating", "delivery_time", "price", "name"]


@router.get("/categories", response_model=list[CategoryOut], summary="List food categories")
def list_categories(db: Session = Depends(get_db)) -> list[CategoryOut]:
    rows = db.scalars(select(Category).order_by(Category.sort_order, Category.name)).all()
    return [CategoryOut.model_validate(row) for row in rows]


@router.get(
    "/restaurants",
    response_model=list[RestaurantOut],
    summary="List restaurants, with search, filter and sort",
)
def list_restaurants(
    db: Session = Depends(get_db),
    search: str | None = Query(default=None, description="Matches name, cuisine or area"),
    cuisine: str | None = Query(default=None, description="Substring of the cuisine field"),
    category: str | None = Query(
        default=None, description="Category slug; keeps restaurants that serve it"
    ),
    sort: SortKey = Query(default="rating"),
    include_inactive: bool = Query(default=False, description="Admin listings only"),
) -> list[RestaurantOut]:
    stmt = select(Restaurant)

    if not include_inactive:
        stmt = stmt.where(Restaurant.is_active.is_(True))

    if search:
        needle = f"%{search.strip().lower()}%"
        stmt = stmt.where(
            or_(
                func.lower(Restaurant.name).like(needle),
                func.lower(Restaurant.cuisine).like(needle),
                func.lower(Restaurant.area).like(needle),
            )
        )

    if cuisine:
        stmt = stmt.where(func.lower(Restaurant.cuisine).like(f"%{cuisine.strip().lower()}%"))

    if category:
        # A join inside this service's own database is perfectly fine;
        # what we never do is join across a service boundary.
        stmt = stmt.where(
            Restaurant.id.in_(
                select(MenuItem.restaurant_id)
                .join(Category, MenuItem.category_id == Category.id)
                .where(Category.slug == category)
            )
        )

    order = {
        "rating": (Restaurant.rating.desc(), Restaurant.rating_count.desc()),
        "delivery_time": (Restaurant.delivery_minutes.asc(),),
        "price": (Restaurant.price_for_two.asc(),),
        "name": (Restaurant.name.asc(),),
    }[sort]
    stmt = stmt.order_by(*order)

    return [RestaurantOut.model_validate(row) for row in db.scalars(stmt).all()]


@router.get(
    "/restaurants/featured",
    response_model=list[MenuItemOut],
    summary="Featured dishes for the home page",
)
def featured_dishes(
    db: Session = Depends(get_db), limit: int = Query(default=8, ge=1, le=24)
) -> list[MenuItemOut]:
    rows = db.scalars(
        select(MenuItem)
        .join(Restaurant, MenuItem.restaurant_id == Restaurant.id)
        .where(
            MenuItem.is_bestseller.is_(True),
            MenuItem.is_available.is_(True),
            Restaurant.is_active.is_(True),
        )
        .order_by(Restaurant.rating.desc())
        .limit(limit)
    ).all()
    return [MenuItemOut.model_validate(row) for row in rows]


@router.get(
    "/menu-items/search",
    response_model=list[DishSearchResult],
    summary="Search dishes across every restaurant",
)
def search_dishes(
    q: str = Query(min_length=1, description="Dish name or description fragment"),
    db: Session = Depends(get_db),
    limit: int = Query(default=30, ge=1, le=60),
) -> list[DishSearchResult]:
    needle = f"%{q.strip().lower()}%"
    rows = db.execute(
        select(MenuItem, Restaurant)
        .join(Restaurant, MenuItem.restaurant_id == Restaurant.id)
        .where(
            Restaurant.is_active.is_(True),
            or_(
                func.lower(MenuItem.name).like(needle),
                func.lower(MenuItem.description).like(needle),
            ),
        )
        .order_by(MenuItem.is_bestseller.desc(), Restaurant.rating.desc())
        .limit(limit)
    ).all()

    return [
        DishSearchResult(
            **MenuItemOut.model_validate(item).model_dump(),
            restaurant_name=restaurant.name,
            restaurant_slug=restaurant.slug,
            restaurant_rating=restaurant.rating,
            delivery_minutes=restaurant.delivery_minutes,
        )
        for item, restaurant in rows
    ]


def _grouped_menu(db: Session, restaurant_id: uuid.UUID) -> list[MenuSection]:
    rows = db.execute(
        select(MenuItem, Category)
        .outerjoin(Category, MenuItem.category_id == Category.id)
        .where(MenuItem.restaurant_id == restaurant_id)
        .order_by(func.coalesce(Category.sort_order, 999), MenuItem.name)
    ).all()

    sections: dict[str, list[MenuItemOut]] = {}
    for item, category in rows:
        heading = category.name if category is not None else "More"
        sections.setdefault(heading, []).append(MenuItemOut.model_validate(item))

    return [MenuSection(category=name, items=items) for name, items in sections.items()]


@router.get(
    "/restaurants/{restaurant_id}",
    response_model=RestaurantDetail,
    summary="Restaurant details with its menu grouped by category",
)
def restaurant_detail(restaurant_id: uuid.UUID, db: Session = Depends(get_db)) -> RestaurantDetail:
    restaurant = db.get(Restaurant, restaurant_id)
    if restaurant is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Restaurant not found")
    return RestaurantDetail(
        **RestaurantOut.model_validate(restaurant).model_dump(),
        menu=_grouped_menu(db, restaurant.id),
    )


@router.get(
    "/restaurants/{restaurant_id}/menu",
    response_model=list[MenuSection],
    summary="Just the menu for one restaurant",
)
def restaurant_menu(restaurant_id: uuid.UUID, db: Session = Depends(get_db)) -> list[MenuSection]:
    if db.get(Restaurant, restaurant_id) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Restaurant not found")
    return _grouped_menu(db, restaurant_id)
