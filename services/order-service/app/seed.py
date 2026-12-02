"""A handful of historical orders, so the UI and the dashboard are not empty
on a fresh install.

These are written straight to the database rather than pushed through the
saga, because a seed should not depend on the payment, delivery and
notification services being up yet. The restaurant and item ids are derived
from the same slugs the catalogue service uses, so the sample data lines up
across services without either one reading the other's tables.
"""

from __future__ import annotations

import logging
import uuid
from datetime import UTC, datetime, timedelta
from decimal import Decimal

from sqlalchemy import select

from .config import settings
from .database import new_session
from .ids import menu_item_id, order_id, restaurant_id, user_id
from .models import Order, OrderItem, OrderStatusHistory, SagaStep

log = logging.getLogger("seed")

# (item slug, display name, unit price, quantity, vegetarian, image key)
Line = tuple[str, str, str, int, bool, str]

SAMPLE_ORDERS: list[dict] = [
    {
        "slug": "sample-delivered-1",
        "customer": "ananya",
        "customer_name": "Ananya Rao",
        "restaurant": "dosa-darbar",
        "restaurant_name": "Dosa Darbar",
        "address": "14, 3rd Cross, Jayanagar 4th Block, Bengaluru 560011",
        "status": "DELIVERED",
        "payment_method": "ONLINE",
        "payment_status": "PAID",
        "days_ago": 6,
        "partner": ("Imran Pasha", "9845100003"),
        "lines": [
            ("masala-dosa", "Masala Dosa", "90", 2, True, "dosa"),
            ("filter-coffee", "Filter Coffee", "35", 2, True, "beverage"),
        ],
    },
    {
        "slug": "sample-delivered-2",
        "customer": "rahul",
        "customer_name": "Rahul Shetty",
        "restaurant": "biryani-bungalow",
        "restaurant_name": "Biryani Bungalow",
        "address": "502, Shobha Apartments, Indiranagar, Bengaluru 560038",
        "status": "DELIVERED",
        "payment_method": "COD",
        "payment_status": "COLLECTED",
        "days_ago": 3,
        "partner": ("Suresh Kumar", "9845100001"),
        "lines": [
            ("hyderabadi-biryani", "Hyderabadi Chicken Biryani", "320", 1, False, "biryani"),
            ("chicken-65", "Chicken 65", "220", 1, False, "kebab"),
        ],
    },
    {
        "slug": "sample-active-1",
        "customer": "ananya",
        "customer_name": "Ananya Rao",
        "restaurant": "crust-and-co",
        "restaurant_name": "Crust & Co.",
        "address": "Prestige Tech Park, Kadubeesanahalli, Bengaluru 560103",
        "status": "OUT_FOR_DELIVERY",
        "payment_method": "ONLINE",
        "payment_status": "PAID",
        "days_ago": 0,
        "partner": ("Lakshmi Devi", "9845100002"),
        "lines": [
            ("margherita-pizza", "Margherita Pizza", "299", 1, True, "pizza"),
            ("peri-peri-fries", "Peri Peri Fries", "139", 1, True, "fries"),
            ("choco-lava-cake", "Choco Lava Cake", "129", 2, True, "dessert"),
        ],
    },
    {
        "slug": "sample-preparing-1",
        "customer": "meera",
        "customer_name": "Meera Iyer",
        "restaurant": "punjab-express",
        "restaurant_name": "Punjab Express",
        "address": "28, 1st Main, Malleshwaram, Bengaluru 560003",
        "status": "PREPARING",
        "payment_method": "COD",
        "payment_status": "PENDING_COLLECTION",
        "days_ago": 0,
        "partner": None,
        "lines": [
            ("paneer-butter-masala", "Paneer Butter Masala", "280", 1, True, "curry"),
            ("butter-naan", "Butter Naan", "45", 4, True, "roll"),
        ],
    },
    {
        "slug": "sample-cancelled-1",
        "customer": "rahul",
        "customer_name": "Rahul Shetty",
        "restaurant": "wok-this-way",
        "restaurant_name": "Wok This Way",
        "address": "502, Shobha Apartments, Indiranagar, Bengaluru 560038",
        "status": "CANCELLED",
        "payment_method": "ONLINE",
        "payment_status": "REFUNDED",
        "days_ago": 9,
        "partner": None,
        "cancel_reason": "Customer cancelled before the kitchen started",
        "lines": [("veg-hakka-noodles", "Veg Hakka Noodles", "180", 1, True, "noodles")],
    },
]

# Which statuses an order of each kind passed through, for the history trail.
TRAIL: dict[str, list[tuple[str, str]]] = {
    "DELIVERED": [
        ("PENDING_PAYMENT", "Order placed, awaiting payment"),
        ("CONFIRMED", "Payment received"),
        ("PREPARING", "Kitchen marked the order preparing"),
        ("READY_FOR_PICKUP", "Kitchen marked the order ready for pickup"),
        ("OUT_FOR_DELIVERY", "Delivery is picked up"),
        ("DELIVERED", "Order delivered"),
    ],
    "OUT_FOR_DELIVERY": [
        ("PENDING_PAYMENT", "Order placed, awaiting payment"),
        ("CONFIRMED", "Payment received"),
        ("PREPARING", "Kitchen marked the order preparing"),
        ("READY_FOR_PICKUP", "Kitchen marked the order ready for pickup"),
        ("OUT_FOR_DELIVERY", "Delivery is picked up"),
    ],
    "PREPARING": [
        ("PENDING_PAYMENT", "Order placed, awaiting payment"),
        ("CONFIRMED", "Cash on delivery accepted, to be collected on handover"),
        ("PREPARING", "Kitchen marked the order preparing"),
    ],
    "CANCELLED": [
        ("PENDING_PAYMENT", "Order placed, awaiting payment"),
        ("CONFIRMED", "Payment received"),
        ("CANCELLED", "Customer cancelled before the kitchen started"),
    ],
}

SAGA_TRAIL = ["validate_basket", "create_order", "authorize_payment", "confirm_order"]


def run() -> None:
    db = new_session()
    try:
        created = 0
        for index, sample in enumerate(SAMPLE_ORDERS, start=1):
            oid = order_id(sample["slug"])
            if db.get(Order, oid) is not None:
                continue

            placed = datetime.now(tz=UTC) - timedelta(
                days=sample["days_ago"], minutes=35 + index * 7
            )

            lines: list[Line] = sample["lines"]
            subtotal = sum(
                (Decimal(price) * quantity for _, _, price, quantity, _, _ in lines),
                Decimal("0.00"),
            )
            delivery_fee = Decimal("25.00")
            tax = (subtotal * Decimal(str(settings.tax_rate))).quantize(Decimal("0.01"))
            total = (subtotal + delivery_fee + tax).quantize(Decimal("0.01"))

            partner = sample.get("partner")
            order = Order(
                id=oid,
                order_number=f"BB-SEED-{1000 + index}",
                customer_id=user_id(sample["customer"]),
                restaurant_id=restaurant_id(sample["restaurant"]),
                customer_name=sample["customer_name"],
                restaurant_name=sample["restaurant_name"],
                delivery_address=sample["address"],
                status=sample["status"],
                payment_method=sample["payment_method"],
                payment_status=sample["payment_status"],
                subtotal=subtotal,
                delivery_fee=delivery_fee,
                tax=tax,
                total=total,
                delivery_partner_name=partner[0] if partner else None,
                delivery_partner_phone=partner[1] if partner else None,
                estimated_minutes=32,
                cancel_reason=sample.get("cancel_reason"),
                placed_at=placed,
                updated_at=placed,
                delivered_at=placed + timedelta(minutes=34)
                if sample["status"] == "DELIVERED"
                else None,
            )
            db.add(order)
            db.flush()

            for item_slug, name, price, quantity, vegetarian, image_key in lines:
                db.add(
                    OrderItem(
                        id=uuid.uuid4(),
                        order_id=order.id,
                        menu_item_id=menu_item_id(item_slug),
                        name=name,
                        unit_price=Decimal(price),
                        quantity=quantity,
                        line_total=(Decimal(price) * quantity).quantize(Decimal("0.01")),
                        is_vegetarian=vegetarian,
                        image_key=image_key,
                    )
                )

            for offset, (status_name, note) in enumerate(TRAIL[sample["status"]]):
                db.add(
                    OrderStatusHistory(
                        id=uuid.uuid4(),
                        order_id=order.id,
                        status=status_name,
                        note=note,
                        source="seed",
                        created_at=placed + timedelta(minutes=offset * 6),
                    )
                )

            cancelled = sample["status"] == "CANCELLED"
            for offset, step in enumerate(SAGA_TRAIL):
                db.add(
                    SagaStep(
                        id=uuid.uuid4(),
                        order_id=order.id,
                        step=step,
                        status="COMPENSATED" if cancelled and step != "validate_basket" else "DONE",
                        compensation="" if step == "validate_basket" else "see saga.COMPENSATIONS",
                        detail="seeded",
                        created_at=placed + timedelta(seconds=offset * 20),
                        compensated_at=placed + timedelta(minutes=12)
                        if cancelled and step != "validate_basket"
                        else None,
                    )
                )

            created += 1

        db.commit()
        total_orders = len(db.scalars(select(Order)).all())
        log.info("seed complete: %s new order(s), %s total", created, total_orders)
    finally:
        db.close()


if __name__ == "__main__":
    logging.basicConfig(level="INFO")
    run()
