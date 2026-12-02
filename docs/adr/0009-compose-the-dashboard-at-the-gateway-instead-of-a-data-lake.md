# ADR-0009: Compose the dashboard at the gateway instead of a data lake

## Status

Accepted.

## Context

The admin dashboard needs figures that live in five different services:
customer counts from the user service, catalogue counts from the restaurant
service, order counts from the order service, revenue from the payment
service, and fleet load from the delivery service.

With database-per-service there is no query that can produce this. Unit 2
offers **data duplication into a data lake**: each service streams its data
into a shared read-only sink, which is then queried freely.

A data lake is the right answer for analytics — historical trends,
cohorts, machine learning. It is the wrong answer for a dashboard that must
show the current number of pending orders, because a lake is eventually
consistent by construction and a stale "orders awaiting payment" count is
worse than no count.

## Decision

The gateway composes. `GET /api/system/dashboard` calls five services in
parallel with `asyncio.gather` and merges the responses. Each service
exposes its own `/admin/stats` endpoint and computes its own aggregates
over its own data, which is the only place those aggregates can be computed
correctly.

Failures are partial rather than total: `return_exceptions=True` means a
service that does not answer is named in an `unavailable` array while the
other four still render.

## Consequences

The figures are live, and the composition is one request from the
browser's point of view rather than five, which is the Backend for Frontend
pattern doing its job.

Partial degradation is visible: stop the payment service and the dashboard
still loads, with the revenue tile empty and an amber banner naming what is
missing. This is a better demonstration of fault isolation than a dashboard
that either works or shows a spinner forever.

The cost is a fan-out that grows with the number of services, and a
response no faster than the slowest of the five. At thirty services this
pattern would stop being appropriate, and that is the point at which a lake
— or a dedicated reporting service subscribing to events — would earn its
place.

No cross-service aggregate is computed in the gateway. It merges
pre-aggregated answers and never joins them, because joining in the gateway
would put business logic in a layer that is supposed to have none.
