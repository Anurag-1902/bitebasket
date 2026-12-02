"""The gateway's own behaviour, with nothing running behind it.

Every downstream service is deliberately unreachable here, which is exactly
the interesting case: it proves the gateway turns a dead dependency into a
503 for the affected route and still answers everything else. That is fault
isolation at the edge, tested rather than asserted in a README.
"""

from __future__ import annotations

import os

import jwt
import pytest
from conftest import load
from fastapi.testclient import TestClient

# 32+ bytes, the minimum for HMAC-SHA256; a shorter key makes PyJWT warn.
SECRET = "gateway-test-secret-at-least-32-bytes-long"


def token_for(role: str = "CUSTOMER") -> dict[str, str]:
    value = jwt.encode(
        {"sub": "11111111-1111-1111-1111-111111111111", "email": "t@t.in", "role": role},
        SECRET,
        algorithm="HS256",
    )
    return {"Authorization": f"Bearer {value}"}


@pytest.fixture(scope="module")
def client():
    os.environ["JWT_SECRET"] = SECRET
    # Point every service at a host that cannot resolve.
    for name in ("USER", "RESTAURANT", "ORDER", "PAYMENT", "DELIVERY", "NOTIFICATION"):
        os.environ[f"{name}_SERVICE_URL"] = f"http://unreachable-{name.lower()}.invalid:9"
    os.environ["CONNECT_TIMEOUT"] = "1.0"
    os.environ["HEALTH_TIMEOUT"] = "1.0"

    app = load("api-gateway", "main").app
    with TestClient(app) as test_client:
        yield test_client


# ----------------------------- the gateway itself -----------------------------
def test_liveness_needs_no_downstream(client):
    response = client.get("/ping")
    assert response.status_code == 200
    assert response.json()["status"] == "pass"


def test_readiness_says_it_owns_no_database(client):
    body = client.get("/health").json()
    assert body["status"] == "pass"
    assert "no database" in body["checks"]["database"]["detail"]


def test_every_response_carries_a_request_id(client):
    response = client.get("/ping")
    assert response.headers["X-Request-Id"]
    assert float(response.headers["X-Response-Time-Ms"]) >= 0


def test_a_supplied_request_id_is_echoed_back(client):
    response = client.get("/ping", headers={"X-Request-Id": "abc123"})
    assert response.headers["X-Request-Id"] == "abc123"


# -------------------------------- routing -------------------------------------
def test_an_unregistered_prefix_is_404_not_502(client):
    """The gateway knows its own routing table, so it can say "no such thing"
    without trying to call anybody."""
    response = client.get("/api/invoices/42")
    assert response.status_code == 404
    assert "invoices" in response.json()["detail"]


# ------------------------------ authentication --------------------------------
def test_a_protected_route_without_a_token_is_401(client):
    assert client.get("/api/orders").status_code == 401


def test_a_malformed_token_is_401_even_on_a_public_route(client):
    """A broken token is an error worth reporting, not something to forward."""
    response = client.get("/api/restaurants", headers={"Authorization": "Bearer nonsense"})
    assert response.status_code == 401


def test_an_expired_token_says_so(client):
    import datetime as dt

    expired = jwt.encode(
        {
            "sub": "x",
            "role": "CUSTOMER",
            "exp": dt.datetime.now(tz=dt.UTC) - dt.timedelta(hours=1),
        },
        SECRET,
        algorithm="HS256",
    )
    response = client.get("/api/orders", headers={"Authorization": f"Bearer {expired}"})
    assert response.status_code == 401
    assert "expired" in response.json()["detail"].lower()


def test_a_token_signed_with_the_wrong_secret_is_rejected(client):
    forged = jwt.encode({"sub": "x", "role": "ADMIN"}, "not-the-secret", algorithm="HS256")
    response = client.get("/api/orders", headers={"Authorization": f"Bearer {forged}"})
    assert response.status_code == 401


# -------------------------- role checks at the edge ---------------------------
def test_checkout_requires_a_signed_in_customer(client):
    response = client.post("/api/checkout", json={})
    assert response.status_code == 401


def test_the_dashboard_requires_the_admin_role(client):
    assert client.get("/api/system/dashboard").status_code == 401
    assert client.get("/api/system/dashboard", headers=token_for("CUSTOMER")).status_code == 403


# --------------------- downstream failure becomes a 5xx -----------------------
def test_an_unreachable_service_is_a_503_naming_the_service(client):
    """Not a 500, and not a stack trace: a status the browser can act on."""
    response = client.get("/api/restaurants")
    assert response.status_code == 503
    assert "Restaurant Service" in response.json()["detail"]


def test_an_unreachable_service_behind_a_valid_token_is_also_503(client):
    response = client.get("/api/orders", headers=token_for())
    assert response.status_code == 503
    assert "Order Service" in response.json()["detail"]


def test_the_dashboard_degrades_instead_of_failing(client):
    """Five services are down, so every section is null and all five are
    named as unavailable - but the endpoint still returns 200, because a
    partial dashboard beats a blank page."""
    response = client.get("/api/system/dashboard", headers=token_for("ADMIN"))
    assert response.status_code == 200

    body = response.json()
    assert len(body["unavailable"]) == 5
    for section in ("customers", "catalogue", "orders", "payments", "delivery"):
        assert body[section] is None


# ------------------------------ the monitor -----------------------------------
def test_the_monitor_reports_services_as_down(client):
    body = client.get("/api/system/health").json()

    assert body["overall"] == "degraded"
    assert body["gateway"]["status"] == "up"
    assert len(body["services"]) == 6
    assert all(service["status"] == "down" for service in body["services"])
    assert all(service["response_time_ms"] is None for service in body["services"])


def test_the_monitor_lists_distinct_ports_and_stores(client):
    services = client.get("/api/system/health").json()["services"]
    assert sorted(s["port"] for s in services) == [8001, 8002, 8003, 8004, 8005, 8006]
    assert len({s["database"] for s in services}) == 6


def test_the_architecture_endpoint_describes_the_wiring(client):
    body = client.get("/api/system/architecture").json()

    assert len(body["services"]) == 6
    # The one documented service-to-service call, and no others.
    service_to_service = [
        call for call in body["synchronous_calls"] if "Gateway" not in call["from"]
    ]
    assert len(service_to_service) == 1
    assert service_to_service[0]["from"] == "Order Service"
    assert service_to_service[0]["to"] == "Restaurant Service"

    events = {event["event"] for event in body["events"]}
    assert "order.created" in events
    assert "order.cancelled" in events
    assert len(events) == 9
