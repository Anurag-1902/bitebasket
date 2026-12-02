"""Sample data for the user service.

Idempotent: it inserts only what is missing, so it is safe to run on every
start and from `make seed`.
"""

from __future__ import annotations

import logging

from sqlalchemy import select

from .database import new_session
from .ids import address_id, user_id
from .models import Address, User
from .security import hash_password

log = logging.getLogger("seed")

# (slug, name, email, phone, password, role)
ACCOUNTS = [
    ("admin", "Priya Menon", "admin@bitebasket.in", "9845000001", "admin123", "ADMIN"),
    ("ananya", "Ananya Rao", "ananya@bitebasket.in", "9845000002", "bitebasket", "CUSTOMER"),
    ("rahul", "Rahul Shetty", "rahul@bitebasket.in", "9845000003", "bitebasket", "CUSTOMER"),
    ("meera", "Meera Iyer", "meera@bitebasket.in", "9845000004", "bitebasket", "CUSTOMER"),
]

# (slug, owner slug, label, line1, landmark, pincode, default)
ADDRESSES = [
    (
        "ananya-home",
        "ananya",
        "Home",
        "14, 3rd Cross, Jayanagar 4th Block",
        "Near Cool Joint",
        "560011",
        True,
    ),
    (
        "ananya-work",
        "ananya",
        "Work",
        "Prestige Tech Park, Kadubeesanahalli",
        "Gate 3",
        "560103",
        False,
    ),
    (
        "rahul-home",
        "rahul",
        "Home",
        "502, Shobha Apartments, Indiranagar",
        "Off 100 Feet Road",
        "560038",
        True,
    ),
    (
        "meera-home",
        "meera",
        "Home",
        "28, 1st Main, Malleshwaram",
        "Beside Mantri Mall",
        "560003",
        True,
    ),
]


def run() -> None:
    db = new_session()
    try:
        created = 0
        for slug, name, email, phone, password, role in ACCOUNTS:
            if db.scalar(select(User).where(User.email == email)) is not None:
                continue
            db.add(
                User(
                    id=user_id(slug),
                    full_name=name,
                    email=email,
                    phone=phone,
                    password_hash=hash_password(password),
                    role=role,
                )
            )
            created += 1
        db.commit()

        for slug, owner, label, line1, landmark, pincode, default in ADDRESSES:
            if db.get(Address, address_id(slug)) is not None:
                continue
            db.add(
                Address(
                    id=address_id(slug),
                    user_id=user_id(owner),
                    label=label,
                    line1=line1,
                    landmark=landmark,
                    city="Bengaluru",
                    pincode=pincode,
                    is_default=default,
                )
            )
        db.commit()
        log.info("seed complete: %s new account(s)", created)
    finally:
        db.close()


if __name__ == "__main__":
    logging.basicConfig(level="INFO")
    run()
