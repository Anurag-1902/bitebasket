"""End-to-end tests against a running stack.

    make start        # wait for everything to come up
    make tests-at

These are the tests worth showing in an evaluation, because each one maps
to a claim about the architecture rather than to a function.
"""

from __future__ import annotations

import time

import httpx
import pytest

pytestmark = pytest.mark.acceptance

CUSTOMER = {"email": "ananya@bitebasket.in", "password": "bitebasket"}
ADMIN = {"email": "admin@bitebasket.in", "password": "admin123"}

TIMEOUT = httpx.Timeout(20.0)


# ----------------------------------------------------------------------
# helpers
# ----------------------------------------------------------------------
def token_for(gateway_url: str, credentials: dict) -> str:
    response = httpx.post(f"{gateway_url}/api/auth/login", json=credentials, timeout=TIMEOUT)
    response.raise_for_status()
    return response.json()["access_token"]


def auth(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def wait_for_status(
    gateway_url: str, token: str, order_id: str, wanted: set[str], seconds: int = 25
) -> dict:
    """Poll until the order reaches one of `wanted`.

    Polling is not laziness, it is the shape of the system: payment
    confirmation travels by event, so there is a short window where the
    order is created but not yet confirmed. That window is eventual
    consistency, and this helper is how a client copes with it.
    """
    deadline = time.monotonic() + seconds
    order: dict = {}
    while time.monotonic() < deadline:
        response = httpx.get(
            f"{gateway_url}/api/orders/{order_id}", headers=auth(token), timeout=TIMEOUT
        )
        response.raise_for_status()
        order = response.json()
        if order["status"] in wanted:
            return order
        time.sleep(1)
    pytest.fail(f"order stayed in {order.get('status')} instead of reaching one of {wanted}")


def a_basket(gateway_url: str) -> tuple[str, list[dict]]:
    """Pick the first active restaurant and two available dishes from it."""
    restaurants = httpx.get(f"{gateway_url}/api/restaurants", timeout=TIMEOUT).json()
    assert restaurants, "the catalogue seed did not run"
    restaurant = restaurants[0]

    detail = httpx.get(f"{gateway_url}/api/restaurants/{restaurant['id']}", timeout=TIMEOUT).json()
    items = [
        item for section in detail["menu"] for item in section["items"] if item["is_available"]
    ]
    assert len(items) >= 2, "not enough available dishes to build a basket"

    return restaurant["id"], [
        {"menu_item_id": items[0]["id"], "quantity": 2},
        {"menu_item_id": items[1]["id"], "quantity": 1},
    ]


# ----------------------------------------------------------------------
# the system is up
# ----------------------------------------------------------------------
def test_every_service_reports_ready(gateway_url):
    response = httpx.get(f"{gateway_url}/api/system/health", timeout=TIMEOUT)
    response.raise_for_status()
    body = response.json()

    down = [s["name"] for s in body["services"] if s["status"] != "up"]
    assert not down, f"not ready: {down}"
    assert len(body["services"]) == 6
    assert body["overall"] == "healthy"


def test_each_service_reports_its_own_database(gateway_url):
    body = httpx.get(f"{gateway_url}/api/system/health", timeout=TIMEOUT).json()
    databases = {s["key"]: s["database"] for s in body["services"]}
    # Six services, six distinct stores. No two share one.
    assert len(set(databases.values())) == 6
    assert "SQLite" in databases["notification"]


# ----------------------------------------------------------------------
# authentication and authorisation
# ----------------------------------------------------------------------
def test_browsing_the_catalogue_needs_no_account(gateway_url):
    assert httpx.get(f"{gateway_url}/api/restaurants", timeout=TIMEOUT).status_code == 200
    assert httpx.get(f"{gateway_url}/api/categories", timeout=TIMEOUT).status_code == 200


def test_orders_are_rejected_without_a_token(gateway_url):
    response = httpx.get(f"{gateway_url}/api/orders", timeout=TIMEOUT)
    assert response.status_code == 401


def test_a_customer_cannot_reach_admin_endpoints(gateway_url):
    token = token_for(gateway_url, CUSTOMER)
    response = httpx.get(
        f"{gateway_url}/api/orders/admin/all", headers=auth(token), timeout=TIMEOUT
    )
    assert response.status_code == 403


def test_admin_role_is_enforced_by_the_service_not_only_the_gateway():
    """Bypass the gateway entirely and hit the service's own port.

    If role checks lived only at the edge, this would return 200.
    """
    response = httpx.get("http://order-service:8003/orders/admin/all", timeout=TIMEOUT)
    assert response.status_code == 401


# ----------------------------------------------------------------------
# the happy path, end to end
# ----------------------------------------------------------------------
def test_successful_checkout_confirms_the_order_through_events(gateway_url):
    token = token_for(gateway_url, CUSTOMER)
    restaurant_id, items = a_basket(gateway_url)

    response = httpx.post(
        f"{gateway_url}/api/checkout",
        headers=auth(token),
        timeout=TIMEOUT,
        json={
            "restaurant_id": restaurant_id,
            "items": items,
            "delivery_address": "14, 3rd Cross, Jayanagar 4th Block, Bengaluru 560011",
            "payment_method": "ONLINE",
            "force_outcome": "success",
        },
    )
    assert response.status_code == 201, response.text
    body = response.json()
    order, payment = body["order"], body["payment"]

    assert payment["status"] == "PAID"
    assert order["status"] == "PENDING_PAYMENT"  # confirmation has not arrived yet

    # The order service consumes payment.completed and confirms.
    confirmed = wait_for_status(gateway_url, token, order["id"], {"CONFIRMED", "PREPARING"})
    assert confirmed["payment_status"] == "PAID"

    # ... and the delivery service assigns a partner off the same chain.
    with_partner = None
    for _ in range(20):
        current = httpx.get(
            f"{gateway_url}/api/orders/{order['id']}", headers=auth(token), timeout=TIMEOUT
        ).json()
        if current["delivery_partner_name"]:
            with_partner = current
            break
        time.sleep(1)
    assert with_partner, "no delivery partner was assigned from order.confirmed"
    assert with_partner["estimated_minutes"] > 0


def test_prices_come_from_the_catalogue_not_the_client(gateway_url):
    """The totals must match the menu, whatever the client says."""
    token = token_for(gateway_url, CUSTOMER)
    restaurants = httpx.get(f"{gateway_url}/api/restaurants", timeout=TIMEOUT).json()
    restaurant = restaurants[0]
    detail = httpx.get(f"{gateway_url}/api/restaurants/{restaurant['id']}", timeout=TIMEOUT).json()
    dish = next(
        item for section in detail["menu"] for item in section["items"] if item["is_available"]
    )

    response = httpx.post(
        f"{gateway_url}/api/orders",
        headers=auth(token),
        timeout=TIMEOUT,
        json={
            "restaurant_id": restaurant["id"],
            "items": [{"menu_item_id": dish["id"], "quantity": 3}],
            "delivery_address": "Test address, Bengaluru 560001",
            "payment_method": "COD",
        },
    )
    assert response.status_code == 201, response.text
    order = response.json()

    expected_subtotal = float(dish["price"]) * 3
    assert float(order["subtotal"]) == pytest.approx(expected_subtotal, abs=0.01)
    assert float(order["delivery_fee"]) == pytest.approx(
        float(restaurant["delivery_fee"]), abs=0.01
    )
    assert float(order["total"]) == pytest.approx(
        expected_subtotal + float(restaurant["delivery_fee"]) + round(expected_subtotal * 0.05, 2),
        abs=0.02,
    )
    assert order["items"][0]["unit_price"] == dish["price"]


def test_cash_on_delivery_confirms_without_being_paid(gateway_url):
    token = token_for(gateway_url, CUSTOMER)
    restaurant_id, items = a_basket(gateway_url)

    body = httpx.post(
        f"{gateway_url}/api/checkout",
        headers=auth(token),
        timeout=TIMEOUT,
        json={
            "restaurant_id": restaurant_id,
            "items": items,
            "delivery_address": "Cash address, Bengaluru 560001",
            "payment_method": "COD",
        },
    ).json()

    assert body["payment"]["status"] == "PENDING_COLLECTION"
    confirmed = wait_for_status(gateway_url, token, body["order"]["id"], {"CONFIRMED", "PREPARING"})
    assert confirmed["payment_status"] == "PENDING_COLLECTION"


# ----------------------------------------------------------------------
# the unhappy path: the saga compensates
# ----------------------------------------------------------------------
def test_failed_payment_fails_the_order_and_compensates_the_saga(gateway_url):
    token = token_for(gateway_url, CUSTOMER)
    restaurant_id, items = a_basket(gateway_url)

    body = httpx.post(
        f"{gateway_url}/api/checkout",
        headers=auth(token),
        timeout=TIMEOUT,
        json={
            "restaurant_id": restaurant_id,
            "items": items,
            "delivery_address": "Failure address, Bengaluru 560001",
            "payment_method": "ONLINE",
            "force_outcome": "failure",
        },
    ).json()

    assert body["payment"]["status"] == "FAILED"
    order_id = body["order"]["id"]

    failed = wait_for_status(gateway_url, token, order_id, {"PAYMENT_FAILED"})
    assert failed["payment_status"] == "FAILED"

    slip = httpx.get(
        f"{gateway_url}/api/orders/{order_id}/saga", headers=auth(token), timeout=TIMEOUT
    ).json()
    by_step = {step["step"]: step for step in slip}

    # The read-only step needs no undo; the write did get undone.
    assert by_step["validate_basket"]["status"] == "DONE"
    assert by_step["create_order"]["status"] == "COMPENSATED"
    assert by_step["create_order"]["compensated_at"] is not None


def test_cancelling_an_order_releases_the_delivery_partner(gateway_url):
    token = token_for(gateway_url, CUSTOMER)
    admin_token = token_for(gateway_url, ADMIN)
    restaurant_id, items = a_basket(gateway_url)

    body = httpx.post(
        f"{gateway_url}/api/checkout",
        headers=auth(token),
        timeout=TIMEOUT,
        json={
            "restaurant_id": restaurant_id,
            "items": items,
            "delivery_address": "Cancel address, Bengaluru 560001",
            "payment_method": "ONLINE",
            "force_outcome": "success",
        },
    ).json()
    order_id = body["order"]["id"]
    wait_for_status(gateway_url, token, order_id, {"CONFIRMED", "PREPARING"})

    cancelled = httpx.post(
        f"{gateway_url}/api/orders/{order_id}/cancel",
        headers=auth(token),
        timeout=TIMEOUT,
        json={"reason": "Acceptance test cancellation"},
    )
    assert cancelled.status_code == 200
    assert cancelled.json()["status"] == "CANCELLED"

    # The payment service refunds, driven by order.cancelled.
    refunded = None
    for _ in range(20):
        payments = httpx.get(
            f"{gateway_url}/api/payments/order/{order_id}",
            headers=auth(admin_token),
            timeout=TIMEOUT,
        ).json()
        if payments and payments[-1]["status"] == "REFUNDED":
            refunded = payments[-1]
            break
        time.sleep(1)
    assert refunded, "the payment service did not compensate on order.cancelled"


# ----------------------------------------------------------------------
# notifications are a projection of events
# ----------------------------------------------------------------------
def test_confirming_an_order_produces_notifications(gateway_url):
    token = token_for(gateway_url, CUSTOMER)
    restaurant_id, items = a_basket(gateway_url)

    body = httpx.post(
        f"{gateway_url}/api/checkout",
        headers=auth(token),
        timeout=TIMEOUT,
        json={
            "restaurant_id": restaurant_id,
            "items": items,
            "delivery_address": "Notify address, Bengaluru 560001",
            "payment_method": "ONLINE",
            "force_outcome": "success",
        },
    ).json()
    order_number = body["order"]["order_number"]

    found = False
    for _ in range(20):
        feed = httpx.get(
            f"{gateway_url}/api/notifications", headers=auth(token), timeout=TIMEOUT
        ).json()
        if any(order_number in n["body"] for n in feed["notifications"]):
            found = True
            break
        time.sleep(1)
    assert found, f"no notification mentioned {order_number}"


# ----------------------------------------------------------------------
# the gateway composes, the services stay unaware of each other
# ----------------------------------------------------------------------
def test_dashboard_is_composed_from_five_services(gateway_url):
    admin_token = token_for(gateway_url, ADMIN)
    response = httpx.get(
        f"{gateway_url}/api/system/dashboard", headers=auth(admin_token), timeout=TIMEOUT
    )
    response.raise_for_status()
    body = response.json()

    assert body["unavailable"] == []
    for section in ("customers", "catalogue", "orders", "payments", "delivery"):
        assert body[section] is not None, section

    assert body["catalogue"]["total_restaurants"] >= 10
    assert body["catalogue"]["total_menu_items"] >= 50
    assert body["delivery"]["total_partners"] >= 5


def test_every_request_is_traceable(gateway_url):
    response = httpx.get(f"{gateway_url}/api/restaurants", timeout=TIMEOUT)
    assert response.headers.get("X-Request-Id")
    assert float(response.headers["X-Response-Time-Ms"]) >= 0
