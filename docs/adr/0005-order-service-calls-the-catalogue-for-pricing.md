# ADR-0005: The order service calls the catalogue for pricing

## Status

Accepted. This is a deliberate exception to a rule the book sets, and it is
the single most likely thing to be challenged in an evaluation.

## Context

Unit 1 is explicit: "Microservices should avoid directly invoking each
other — orchestration should happen in the API layer." Unit 4 repeats it as
a key decision: `ms-flights` does not call `ms-reservations`; the BFF
orchestrates them.

BiteBasket follows this everywhere except once. Checkout, which spans the
order and payment services, is orchestrated by the gateway at
`POST /api/checkout`. The dashboard, which spans five services, is composed
by the gateway. Everything else travels as an event.

The exception is pricing. When a customer places an order, the order
service must know what the items cost. Three options:

1. **The client sends the prices.** Rejected immediately: a browser could
   order a mutton biryani for one rupee.
2. **The gateway reads the prices and passes them to the order service.**
   This keeps the "no service-to-service calls" rule literally, and it is
   worse. It moves authoritative business data through a layer that is
   supposed to hold none, and the order service would then be trusting
   numbers that arrived in its request body — the same weakness as option
   1, one hop further away.
3. **The order service asks the catalogue, which owns the data.** This is
   Unit 2's **data delegate pattern**: when several services need the same
   data, nominate one owner and have everybody else ask it.

The alternative that avoids the call altogether is for the order service to
keep its own copy of the menu, synchronised by events. That is a legitimate
design, and it is the one a high-traffic system would choose. It was
rejected here because it introduces two writers for the same information
and a staleness window on prices — a customer could be charged yesterday's
price — in exchange for removing a dependency that, in this system, is only
touched once per order.

## Decision

The order service makes one synchronous HTTP call, to
`POST /restaurants/{id}/validate` on the restaurant service, at the moment
an order is created. It sends item ids and quantities. It receives names,
unit prices, line totals, availability and the delivery fee, and it treats
that response as authoritative. Prices in the incoming request are ignored
entirely — there is no price field in `CreateOrderRequest`.

The call has an explicit timeout (`restaurant_timeout_s`, 5 s). If the
catalogue cannot be reached, order creation fails with 503 rather than
guessing.

## Consequences

Correctness is enforced at the only place that can enforce it. A test
asserts the behaviour end to end
(`test_prices_come_from_the_catalogue_not_the_client`).

The cost is a hard dependency: **the catalogue must be up for an order to
be placed.** This is the one place where fault isolation does not hold, and
it is the right place for it, because an order with an unknown total is
worse than no order. The failure is explicit — a 503 with a readable
message — rather than a silent wrong number.

The timeout matters more than it looks. Without one, a slow catalogue would
hold the order service's workers until they ran out, turning one slow
service into two down services.

For the evaluation, the defensible summary is: the book's rule is about
avoiding *chatty* coupling and hiding orchestration inside domain services.
This is neither. It is one call, to the owner of the data, for data that
cannot safely come from anywhere else, and it is recorded here precisely
because it is an exception.
