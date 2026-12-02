# ADR-0007: An append-only history instead of event sourcing

## Status

Accepted.

## Context

Unit 2 covers event sourcing and CQRS in detail: store facts rather than
state, derive current state by folding events through a projection, keep
rolling snapshots so the fold stays cheap, and separate the query side into
indices built by subscribers.

The book also says, in the same chapter, not to overuse them: "do not
overuse them; conventional relational models are simpler for many use
cases." The project brief says the same thing more directly.

The requirement that event sourcing would actually serve here is
auditability: an evaluator should be able to see how an order reached its
current status, and who caused each transition.

## Decision

A conventional relational model, plus an **append-only** history table.

`orders` holds current state. `order_status_history` holds one row per
transition — status, note, source and timestamp — and rows are only ever
inserted. Nothing in the codebase updates or deletes from it. All writes go
through one function, `service.transition()`, so the order row and its
history cannot drift apart.

The notification service is a **projection**, and that part is genuine: it
subscribes to seven event types and folds them into rows shaped for one
query. It stores nothing authoritative, so its store could be deleted and
rebuilt by replaying the exchange.

## Consequences

Auditability is achieved: the vertical timeline on the order tracking page
is that table rendered, including which service caused each change
(`payment event`, `delivery event`, `admin`, `customer`).

This is **not** event sourcing, and claiming it would be would be wrong on
two counts: current state is stored rather than derived, and the history is
secondary to the `orders` row rather than the source of truth. Unit 2 draws
exactly this distinction — "with regular logs the relational model is the
source of truth and logs are secondary" — and this project is on the logs
side of it.

Nor is it full CQRS. There is a separate read store on a different engine,
which is the shape of CQRS, but there is no rebuild-from-the-event-store
path, because there is no event store. RabbitMQ is a transport, not a log:
once a message is acknowledged it is gone.

What would have to change to go further: a durable append-only event table
per aggregate, a replay command, projections rebuilt from it, and snapshots
once orders grew long. That is a larger project than this one, and the
right answer for an evaluation is to describe it as the deliberate next
step rather than to imply it is already there.
