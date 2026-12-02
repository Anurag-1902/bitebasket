"""Profile and address management, plus the administrator's customer view."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..auth import Principal, current_user, require_admin
from ..database import get_db
from ..models import Address, User
from ..schemas import AddressIn, AddressOut, UserOut, UserStats, UserUpdate

router = APIRouter(prefix="/users", tags=["users"])


def _load(db: Session, principal: Principal) -> User:
    record = db.get(User, uuid.UUID(principal.id))
    if record is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    return record


# ----------------------------- profile -----------------------------
@router.get("/me", response_model=UserOut, summary="Get my profile")
def get_profile(
    principal: Principal = Depends(current_user), db: Session = Depends(get_db)
) -> UserOut:
    return UserOut.model_validate(_load(db, principal))


@router.patch("/me", response_model=UserOut, summary="Update my profile")
def update_profile(
    payload: UserUpdate,
    principal: Principal = Depends(current_user),
    db: Session = Depends(get_db),
) -> UserOut:
    record = _load(db, principal)
    if payload.full_name is not None:
        record.full_name = payload.full_name.strip()
    if payload.phone is not None:
        record.phone = payload.phone
    db.commit()
    db.refresh(record)
    return UserOut.model_validate(record)


# ---------------------------- addresses ----------------------------
@router.get("/me/addresses", response_model=list[AddressOut], summary="List my addresses")
def list_addresses(
    principal: Principal = Depends(current_user), db: Session = Depends(get_db)
) -> list[AddressOut]:
    rows = db.scalars(
        select(Address)
        .where(Address.user_id == uuid.UUID(principal.id))
        .order_by(Address.is_default.desc(), Address.created_at)
    ).all()
    return [AddressOut.model_validate(row) for row in rows]


@router.post(
    "/me/addresses",
    response_model=AddressOut,
    status_code=status.HTTP_201_CREATED,
    summary="Save a delivery address",
)
def create_address(
    payload: AddressIn,
    principal: Principal = Depends(current_user),
    db: Session = Depends(get_db),
) -> AddressOut:
    user_uuid = uuid.UUID(principal.id)
    existing = db.scalars(select(Address).where(Address.user_id == user_uuid)).all()

    address = Address(
        id=uuid.uuid4(),
        user_id=user_uuid,
        **payload.model_dump(exclude={"is_default"}),
        # The first address a customer saves is their default, whatever they asked for.
        is_default=payload.is_default or not existing,
    )
    if address.is_default:
        for other in existing:
            other.is_default = False

    db.add(address)
    db.commit()
    db.refresh(address)
    return AddressOut.model_validate(address)


@router.patch("/me/addresses/{address_id}", response_model=AddressOut, summary="Edit an address")
def update_address(
    address_id: uuid.UUID,
    payload: AddressIn,
    principal: Principal = Depends(current_user),
    db: Session = Depends(get_db),
) -> AddressOut:
    address = db.get(Address, address_id)
    if address is None or str(address.user_id) != principal.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Address not found")

    for field, value in payload.model_dump(exclude={"is_default"}).items():
        setattr(address, field, value)

    if payload.is_default:
        others = db.scalars(
            select(Address).where(Address.user_id == address.user_id, Address.id != address.id)
        ).all()
        for other in others:
            other.is_default = False
        address.is_default = True

    db.commit()
    db.refresh(address)
    return AddressOut.model_validate(address)


@router.delete(
    "/me/addresses/{address_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    # `response_model=None` is required, not decorative: this module uses
    # `from __future__ import annotations`, which makes FastAPI resolve the
    # `-> None` return annotation to NoneType rather than None. NoneType is
    # truthy, so FastAPI would treat it as a response body and refuse to
    # start a 204 route. Saying None explicitly skips that inference.
    response_model=None,
    summary="Remove an address",
)
def delete_address(
    address_id: uuid.UUID,
    principal: Principal = Depends(current_user),
    db: Session = Depends(get_db),
) -> None:
    address = db.get(Address, address_id)
    if address is None or str(address.user_id) != principal.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Address not found")
    db.delete(address)
    db.commit()


# ------------------------------ admin ------------------------------
@router.get(
    "/admin/stats",
    response_model=UserStats,
    summary="Customer counts for the admin dashboard",
)
def admin_stats(_: Principal = Depends(require_admin), db: Session = Depends(get_db)) -> UserStats:
    """Role-based access control is enforced here, in the service.

    The gateway also checks the role, but this check is what actually
    protects the data if someone calls port 8001 directly.
    """
    week_ago = datetime.now(tz=UTC) - timedelta(days=7)
    return UserStats(
        total_customers=db.scalar(
            select(func.count()).select_from(User).where(User.role == "CUSTOMER")
        )
        or 0,
        total_admins=db.scalar(select(func.count()).select_from(User).where(User.role == "ADMIN"))
        or 0,
        customers_this_week=db.scalar(
            select(func.count())
            .select_from(User)
            .where(User.role == "CUSTOMER", User.created_at >= week_ago)
        )
        or 0,
    )


@router.get("/admin/all", response_model=list[UserOut], summary="List every account (admin only)")
def admin_list_users(
    _: Principal = Depends(require_admin), db: Session = Depends(get_db)
) -> list[UserOut]:
    rows = db.scalars(select(User).order_by(User.created_at.desc())).all()
    return [UserOut.model_validate(row) for row in rows]


# ------------------------- internal lookup -------------------------
@router.get(
    "/internal/{user_id}",
    response_model=UserOut,
    summary="Look up one account (used by the gateway when composing views)",
)
def internal_lookup(user_id: uuid.UUID, db: Session = Depends(get_db)) -> UserOut:
    record = db.get(User, user_id)
    if record is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    return UserOut.model_validate(record)
