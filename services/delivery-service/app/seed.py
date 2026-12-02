"""Five delivery partners, and deliveries for the sample orders."""

from __future__ import annotations

import logging
from datetime import UTC, datetime, timedelta
from decimal import Decimal

from sqlalchemy import select

from .database import new_session
from .ids import delivery_id, order_id, partner_id, user_id
from .models import Delivery, DeliveryPartner

log = logging.getLogger("seed")

# (slug, name, phone, vehicle, zone, rating)
PARTNERS = [
    ("suresh", "Suresh Kumar", "9845100001", "Two-wheeler", "South Bengaluru", "4.7"),
    ("lakshmi", "Lakshmi Devi", "9845100002", "Two-wheeler", "East Bengaluru", "4.8"),
    ("imran", "Imran Pasha", "9845100003", "Two-wheeler", "Central Bengaluru", "4.6"),
    ("vinod", "Vinod Gowda", "9845100004", "Bicycle", "Jayanagar", "4.4"),
    ("fatima", "Fatima Begum", "9845100005", "Two-wheeler", "North Bengaluru", "4.9"),
]

# (order slug, customer slug, order number, partner slug, status, pickup, drop, days ago)
DELIVERIES = [
    (
        "sample-delivered-1",
        "ananya",
        "BB-SEED-1001",
        "imran",
        "DELIVERED",
        "Dosa Darbar",
        "14, 3rd Cross, Jayanagar 4th Block, Bengaluru 560011",
        6,
    ),
    (
        "sample-delivered-2",
        "rahul",
        "BB-SEED-1002",
        "suresh",
        "DELIVERED",
        "Biryani Bungalow",
        "502, Shobha Apartments, Indiranagar, Bengaluru 560038",
        3,
    ),
    (
        "sample-active-1",
        "ananya",
        "BB-SEED-1003",
        "lakshmi",
        "OUT_FOR_DELIVERY",
        "Crust & Co.",
        "Prestige Tech Park, Kadubeesanahalli, Bengaluru 560103",
        0,
    ),
]


def run() -> None:
    db = new_session()
    try:
        for slug, name, phone, vehicle, zone, rating in PARTNERS:
            if db.get(DeliveryPartner, partner_id(slug)) is None:
                db.add(
                    DeliveryPartner(
                        id=partner_id(slug),
                        name=name,
                        phone=phone,
                        vehicle=vehicle,
                        zone=zone,
                        rating=Decimal(rating),
                        is_active=True,
                    )
                )
        db.commit()

        created = 0
        for (
            order_slug,
            customer,
            order_number,
            partner_slug,
            delivery_status,
            pickup,
            drop,
            days_ago,
        ) in DELIVERIES:
            did = delivery_id(order_slug)
            if db.get(Delivery, did) is not None:
                continue

            assigned = datetime.now(tz=UTC) - timedelta(days=days_ago, minutes=30)
            partner = db.get(DeliveryPartner, partner_id(partner_slug))

            db.add(
                Delivery(
                    id=did,
                    order_id=order_id(order_slug),
                    order_number=order_number,
                    customer_id=user_id(customer),
                    partner_id=partner_id(partner_slug),
                    status=delivery_status,
                    pickup_name=pickup,
                    drop_address=drop,
                    eta_minutes=32,
                    assigned_at=assigned,
                    delivered_at=assigned + timedelta(minutes=29)
                    if delivery_status == "DELIVERED"
                    else None,
                )
            )

            if partner is not None:
                if delivery_status == "DELIVERED":
                    partner.total_deliveries += 1
                else:
                    partner.active_deliveries += 1

            created += 1

        db.commit()
        log.info(
            "seed complete: %s partners, %s new delivery(ies)",
            len(db.scalars(select(DeliveryPartner)).all()),
            created,
        )
    finally:
        db.close()


if __name__ == "__main__":
    logging.basicConfig(level="INFO")
    run()
