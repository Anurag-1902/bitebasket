"""The gateway's routing table is the system's map; it deserves tests."""

from __future__ import annotations

import pytest
from conftest import load


@pytest.fixture(scope="module")
def registry():
    return load("api-gateway", "registry")


@pytest.mark.parametrize(
    ("path", "expected"),
    [
        ("auth/login", "user"),
        ("users/me/addresses", "user"),
        ("restaurants", "restaurant"),
        ("restaurants/abc-123/validate", "restaurant"),
        ("categories", "restaurant"),
        ("menu-items/search", "restaurant"),
        ("orders", "order"),
        ("orders/abc-123/saga", "order"),
        ("payments/admin/stats", "payment"),
        ("deliveries/abc/status", "delivery"),
        ("delivery-partners", "delivery"),
        ("notifications/unread-count", "notification"),
    ],
)
def test_every_prefix_resolves_to_one_service(registry, path, expected):
    service = registry.resolve(path)
    assert service is not None, path
    assert service.key == expected


def test_unknown_prefix_does_not_resolve(registry):
    assert registry.resolve("invoices/42") is None


@pytest.mark.parametrize(
    ("method", "path"),
    [
        ("GET", "restaurants"),
        ("GET", "categories"),
        ("POST", "auth/login"),
        ("POST", "auth/register"),
    ],
)
def test_public_endpoints_need_no_token(registry, method, path):
    assert registry.is_public(method, path) is True


@pytest.mark.parametrize(
    ("method", "path"),
    [
        ("GET", "orders"),
        ("POST", "orders"),
        ("GET", "notifications"),
        ("POST", "restaurants/admin"),  # writing the catalogue is never public
        ("GET", "users/me"),
    ],
)
def test_everything_else_requires_a_token(registry, method, path):
    assert registry.is_public(method, path) is False


def test_each_service_has_a_distinct_port(registry):
    ports = [service.port for service in registry.SERVICES]
    assert len(ports) == len(set(ports))
    assert ports == sorted(ports)
