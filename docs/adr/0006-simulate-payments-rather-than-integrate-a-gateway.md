# ADR-0006: Simulate payments rather than integrate a gateway

## Status

Accepted.

## Context

The project needs a payment step to make the order saga meaningful: without
a step that can fail, there is nothing to compensate. A real gateway
integration would need a merchant account, API keys, a public callback URL
and the handling of genuinely sensitive data.

## Decision

The payment service simulates outcomes. An online payment succeeds with
probability `PAYMENT_SUCCESS_RATE` (0.85 by default) and otherwise fails
with one of four plausible decline reasons. A request may also carry
`force_outcome: "success" | "failure"` to make the result deterministic.

No card number, UPI id, CVV or expiry is ever requested, accepted or
stored. The `PaymentRequest` model has no field for one.

## Consequences

The failure path can be demonstrated on demand instead of waited for. The
checkout page exposes the forcing switch as a visible control, so an
evaluator can trigger a declined payment and watch the saga compensate
without anyone editing an environment variable.

Setting `PAYMENT_SUCCESS_RATE=0` makes every online payment fail, which is
a useful way to see the compensation path repeatedly.

What is not demonstrated: real gateway concerns — idempotency keys across a
network partition, webhook signature verification, reconciliation against a
settlement file, PCI scope. These are the hard parts of real payments, and
the project does not pretend otherwise.

One real concern *is* handled, because it is a microservices concern rather
than a payments one: submitting checkout twice does not charge twice. The
payment service returns the existing payment if one already exists for that
order in a `PAID`, `PENDING_COLLECTION` or `COLLECTED` state.

Cash on delivery is modelled properly rather than treated as a variant of
paying: the order is confirmed while the money is still owed
(`PENDING_COLLECTION`), and it becomes `COLLECTED` only when the payment
service consumes `order.delivered`. That is a small event-driven loop that
would otherwise have no reason to exist in the project.
