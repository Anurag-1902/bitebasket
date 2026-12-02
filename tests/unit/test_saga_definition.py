"""The saga's routing slip must be internally consistent.

A step with no compensation entry would silently never be undone, which is
the kind of bug a saga exists to prevent.
"""

from __future__ import annotations

import pytest
from conftest import load


@pytest.fixture(scope="module")
def saga():
    return load("order-service", "saga")


EXPECTED_STEPS = [
    "validate_basket",
    "create_order",
    "authorize_payment",
    "confirm_order",
    "assign_delivery",
]


def test_every_step_is_declared(saga):
    assert list(saga.COMPENSATIONS) == EXPECTED_STEPS


def test_only_the_read_only_step_lacks_a_compensation(saga):
    without = [step for step, undo in saga.COMPENSATIONS.items() if not undo]
    assert without == ["validate_basket"]


def test_harder_compensations_come_later(saga):
    """Unit 2: put the steps that are harder to compensate for at the end."""
    steps = list(saga.COMPENSATIONS)
    assert steps.index("authorize_payment") < steps.index("assign_delivery")
