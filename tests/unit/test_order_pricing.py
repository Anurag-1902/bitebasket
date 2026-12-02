"""Money arithmetic. Floats would be wrong here, so this checks it is not."""

from __future__ import annotations

from decimal import Decimal

import pytest
from conftest import load


@pytest.fixture(scope="module")
def order_service():
    return load("order-service", "service")


def test_tax_and_total(order_service):
    tax, total = order_service.compute_totals(Decimal("250.00"), Decimal("25.00"), 0.05)
    assert tax == Decimal("12.50")
    assert total == Decimal("287.50")


def test_totals_are_exact_not_floating(order_service):
    # 0.1 + 0.2 in binary floating point is famously not 0.3.
    tax, total = order_service.compute_totals(Decimal("0.10"), Decimal("0.20"), 0.0)
    assert total == Decimal("0.30")
    assert str(total) == "0.30"


def test_rounding_is_to_paise(order_service):
    tax, total = order_service.compute_totals(Decimal("99.99"), Decimal("0"), 0.05)
    assert tax == Decimal("5.00")
    assert total == Decimal("104.99")


@pytest.mark.parametrize("subtotal", ["0.00", "1.00", "9999.99"])
def test_zero_tax_rate_leaves_subtotal_plus_fee(order_service, subtotal):
    tax, total = order_service.compute_totals(Decimal(subtotal), Decimal("25.00"), 0.0)
    assert tax == Decimal("0.00")
    assert total == Decimal(subtotal) + Decimal("25.00")
