"""Publishers and consumers must agree on event names.

Nobody checks a routing key at compile time, so a typo in one service's
binding is a silent bug: the event is published, nothing consumes it, and
the order sits there. This test is the compile-time check we do not get.
"""

from __future__ import annotations

import pytest
from conftest import load

# What each service publishes, taken from the code that calls publish().
PUBLISHED = {
    "order-service": {
        "order.created",
        "order.confirmed",
        "order.cancelled",
        "order.delivered",
    },
    "payment-service": {"payment.completed", "payment.failed", "payment.collected"},
    "delivery-service": {"delivery.assigned", "delivery.status_updated"},
}

CONSUMER_SERVICES = ["order-service", "payment-service", "delivery-service", "notification-service"]


def _subscribed() -> set[str]:
    keys: set[str] = set()
    for service in CONSUMER_SERVICES:
        keys.update(load(service, "consumers").ROUTING_KEYS)
    return keys


def test_every_subscription_matches_something_published():
    all_published = set().union(*PUBLISHED.values())
    orphans = _subscribed() - all_published
    assert not orphans, f"these bindings listen for events nobody publishes: {orphans}"


def test_queue_names_are_unique_per_service():
    queues = [load(service, "consumers").QUEUE for service in CONSUMER_SERVICES]
    assert len(queues) == len(set(queues)), (
        "two services share a queue and would steal each other's events"
    )


@pytest.mark.parametrize("service", CONSUMER_SERVICES)
def test_no_service_consumes_its_own_events(service):
    """A service reacting to its own event is a loop waiting to happen."""
    own = PUBLISHED.get(service, set())
    subscribed = set(load(service, "consumers").ROUTING_KEYS)
    assert not (own & subscribed), f"{service} subscribes to its own {own & subscribed}"


def test_notification_service_publishes_nothing():
    """It is a read model. If it started publishing it would stop being one."""
    source = load("notification-service", "projection").__file__
    with open(source, encoding="utf-8") as fh:
        body = fh.read()
    assert "publish(" not in body
