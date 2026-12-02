# Designing BiteBasket with SEED(S)

The seven steps of the Seven Essential Evolutions of Design for Services,
applied to this project, in the order the book sets out and in the order the
work was actually done.

The point of the method is that implementation comes **last**. Coding is the
most expensive activity in the list, and recoding on a wrong assumption is
more expensive still.

---

## Step 1 — Actors

The book's rules: each actor must be specific more than precise; overlapping
or too-broad definitions are a red flag; actors are defined in the context
of this service, not reused company-wide; and fewer is better — more than
five per service suggests the scope is wrong.

Four actors, defined by needs, pain points and behaviour rather than by job
title.

### Nikhil — the hungry customer

Ordering for one, at 9pm, already decided he wants biryani. Opens the site
knowing roughly what he wants and no more.

- **Needs:** to find food he wants quickly and know when it will arrive.
- **Pain points:** menus that hide the price until checkout; a total that
  changes between the basket and the bill; not knowing whether the order was
  actually received.
- **Behaviour:** searches a dish name rather than browsing. Adds two or
  three items. Checks the tracking page more than once.

### Divya — the returning customer

Orders from the same three places most weeks, usually the same dishes.

- **Needs:** to repeat a previous order in as few taps as possible, and to
  pay the way she paid last time.
- **Pain points:** re-typing an address she has already given; a saved
  address that is no longer the default; having to rebuild a basket item by
  item.
- **Behaviour:** goes to order history first, not to search. Uses cash on
  delivery about half the time.

### Shalini — the restaurant administrator

Runs the catalogue for all eleven kitchens. Not a developer.

- **Needs:** to take a dish off the menu the moment the kitchen runs out of
  it, and to see which orders are waiting on the kitchen.
- **Pain points:** a customer ordering something unavailable; having to
  guess which orders are hers to act on; losing menu edits.
- **Behaviour:** works in a browser tab she leaves open. Edits
  availability far more often than she edits prices.

### Arun — the delivery coordinator

Watches the fleet and moves deliveries along.

- **Needs:** to see who is free, who is loaded, and what is waiting to be
  picked up.
- **Pain points:** a rider given a second order while still on the first;
  an order marked delivered that was not.
- **Behaviour:** scans a list and acts on a handful of rows. Rarely looks at
  an individual order in detail.

**What this produced:** four actors, two of whom (Nikhil and Divya) are both
customers but want different first screens. That is why the home page leads
with search and the account menu leads with My Orders.

---

## Step 2 — Jobs to be done

Christensen's framing: the job, not the customer, is the unit of analysis.
Captured in Paul Adams's Job Story format and, as SEED(S) prescribes,
written in the **third person**:

> When *<circumstance>*, *<actor>* wants to *<motivation>*, so they can
> *<goal>*.

### Customer jobs

| # | Job story |
|---|---|
| J1 | When they are hungry and have a dish in mind, a customer wants to search for it by name across every restaurant, so they can order without browsing menus one by one. |
| J2 | When they are not sure what they want, a customer wants to browse by food category, so they can narrow the choice without reading everything. |
| J3 | When comparing restaurants, a customer wants to see the rating, delivery time and cost for two together, so they can choose without opening each one. |
| J4 | When looking at a menu, a customer wants to know whether a dish is vegetarian and whether it is in stock, so they can avoid ordering something they cannot eat or will not get. |
| J5 | When adding food to a basket, a customer wants the running total including fees and tax, so they are not surprised at checkout. |
| J6 | When they have already added food from one restaurant, a customer wants to be told clearly if adding another restaurant's dish will empty the basket, so they do not lose their selection by accident. |
| J7 | When checking out, a customer wants to pick a saved address rather than retype one, so ordering takes seconds. |
| J8 | When they would rather not pay online, a customer wants to choose cash on delivery, so they can settle at the door. |
| J9 | When a payment is declined, a customer wants to be told immediately and be certain nothing was charged, so they can retry without worrying. |
| J10 | When an order has been placed, a customer wants to see which stage it has reached and who is delivering it, so they know whether to wait by the door. |
| J11 | When plans change before the food is made, a customer wants to cancel and have any payment returned, so they are not charged for food they will not receive. |
| J12 | When they want the same meal as last time, a customer wants to reorder in one action, so they do not rebuild the basket. |

### Administrator jobs

| # | Job story |
|---|---|
| J13 | When the kitchen runs out of an ingredient, an administrator wants to mark a dish unavailable immediately, so no customer can order it. |
| J14 | When an order is confirmed, an administrator wants to move it through preparing and ready-for-pickup, so the customer and the rider can see where it is. |
| J15 | When reviewing the business, an administrator wants total orders, revenue actually collected and the spread of order statuses on one screen, so they do not have to assemble it from several places. |
| J16 | When a rider collects or delivers an order, a coordinator wants to record it, so the order status and the rider's load both stay correct. |
| J17 | When something looks wrong with the system, an administrator wants to see which services are up and whether each can reach its database, so they can say what is broken rather than guess. |

**What this produced:** J6 and J9 both changed the design. J6 is why
`DishCard` reports a basket replacement rather than silently clearing it.
J9 is why a declined payment produces an explicit `PAYMENT_FAILED` status
with the reason, and why `order.cancelled` makes the payment service void or
refund — a customer being *told* nothing was charged is worth less than the
system actually ensuring it.

---

## Step 3 — Interaction patterns

Job stories are business-centric and do not map one-to-one onto technical
interactions, so SEED(S) uses sequence diagrams to find the real shape.

The book recommends PlantUML in its text form, for the reasons it gives:
editor-agnostic, diffable, reviewable in a pull request, part of the
release process rather than a picture in a folder. Mermaid is used here for
the same reasons, with the practical advantage that it renders directly in
the repository.

### Happy path: an online order (J5, J7, J10)

```mermaid
sequenceDiagram
    autonumber
    actor C as Customer
    participant G as API Gateway
    participant O as Order Service
    participant R as Restaurant Service
    participant P as Payment Service
    participant MQ as RabbitMQ
    participant D as Delivery Service
    participant N as Notification Service

    C->>G: POST /api/checkout
    Note over G: The gateway orchestrates.<br/>The services never call each other here.

    G->>O: POST /orders
    O->>R: POST /restaurants/{id}/validate
    Note over R: Data delegate: the catalogue owns<br/>prices and availability
    R-->>O: priced lines, delivery fee
    O->>O: create order (PENDING_PAYMENT)<br/>saga: validate_basket, create_order
    O--)MQ: order.created
    O-->>G: order

    G->>P: POST /payments
    P->>P: simulate gateway
    P--)MQ: payment.completed
    P-->>G: payment (PAID)
    G-->>C: 201 { order, payment }
    Note over C: Order still reads PENDING_PAYMENT.<br/>This is the eventual-consistency window.

    MQ--)O: payment.completed
    O->>O: CONFIRMED<br/>saga: authorize_payment, confirm_order
    O--)MQ: order.confirmed

    MQ--)D: order.confirmed
    D->>D: assign least-loaded partner
    D--)MQ: delivery.assigned

    MQ--)N: order.confirmed
    MQ--)N: delivery.assigned
    N->>N: write notifications

    MQ--)O: delivery.assigned
    O->>O: store partner name and ETA<br/>saga: assign_delivery

    C->>G: GET /api/orders/{id} (polling)
    G->>O: GET /orders/{id}
    O-->>G: CONFIRMED, partner, ETA
    G-->>C: order
```

### Declined payment: the saga compensates (J9)

```mermaid
sequenceDiagram
    autonumber
    actor C as Customer
    participant G as API Gateway
    participant O as Order Service
    participant P as Payment Service
    participant MQ as RabbitMQ
    participant D as Delivery Service
    participant N as Notification Service

    C->>G: POST /api/checkout
    G->>O: POST /orders
    O-->>G: order (PENDING_PAYMENT)
    G->>P: POST /payments
    P->>P: simulated decline
    P--)MQ: payment.failed
    P-->>G: payment (FAILED)
    G-->>C: 201 { order, payment FAILED }

    MQ--)O: payment.failed
    O->>O: PAYMENT_FAILED
    Note over O: saga.compensate() flips every<br/>completed step to COMPENSATED
    O--)MQ: order.cancelled

    MQ--)P: order.cancelled
    P->>P: void or refund
    MQ--)D: order.cancelled
    D->>D: release the partner, if assigned
    MQ--)N: payment.failed
    N->>N: "Nothing has been charged"

    C->>G: GET /api/orders/{id}/saga
    G-->>C: routing slip, showing the compensations
```

Note what does **not** happen: the order service does not call the payment
service to issue a refund, and does not call the delivery service to free
the rider. It publishes one fact, `order.cancelled`, and each service
compensates its own part. That is what keeps them independently
deployable — and it is why the `compensation` column in `saga_log` reads
like an instruction ("refund or void payment") rather than a function name.

### Cash on delivery: confirmed without being paid (J8)

```mermaid
sequenceDiagram
    autonumber
    participant O as Order Service
    participant P as Payment Service
    participant MQ as RabbitMQ
    participant D as Delivery Service

    O->>O: order (PENDING_PAYMENT, method COD)
    Note over P: No money moves. The amount is owed.
    P->>P: payment (PENDING_COLLECTION)
    P--)MQ: payment.completed { payment_status: PENDING_COLLECTION }

    MQ--)O: payment.completed
    O->>O: CONFIRMED, payment_status PENDING_COLLECTION
    O--)MQ: order.confirmed

    MQ--)D: order.confirmed
    D->>D: assign a partner
    D->>D: ... rider delivers ...
    D--)MQ: delivery.status_updated { DELIVERED }

    MQ--)O: delivery.status_updated
    O->>O: DELIVERED
    O--)MQ: order.delivered

    MQ--)P: order.delivered
    P->>P: PENDING_COLLECTION to COLLECTED
    P--)MQ: payment.collected
```

**What this produced:** step 3 is where the design changed most. The first
sketch had the order service calling the payment service directly, and the
payment service calling the delivery service. Drawing it showed a chain
where each service knew the next one — so a change to delivery would ripple
back through payment to ordering. Replacing the chain with events published
to one exchange is what made the services independent, and it is why
`order.confirmed` has two consumers that know nothing about each other.

---

## Step 4 — Actions and queries

Following Meyer's Command Query Separation, as SEED(S) prescribes: queries
are lookups with no side effects; actions exist for their side effects.

### Restaurant service — queries

| Query | Input | Response |
|---|---|---|
| List categories | — | Category name, slug, illustration key |
| List restaurants | search, cuisine, category, sort | Restaurant summaries |
| Get restaurant detail | restaurant id | Restaurant plus menu grouped by category |
| Search dishes | search term | Dishes with their restaurant's name, rating and delivery time |
| Featured dishes | limit | Bestselling available dishes |
| Catalogue statistics | — (admin) | Restaurant and menu-item counts |

### Restaurant service — actions

| Action | Input | Side effect | Response |
|---|---|---|---|
| Validate a basket | restaurant id, item ids and quantities | None — this is the one borderline case | Authoritative prices, line totals, delivery fee, rejection reasons |
| Add a restaurant | restaurant fields (admin) | A restaurant exists | The created restaurant |
| Edit a restaurant | id, fields (admin) | Its details change | The updated restaurant |
| Remove a restaurant | id (admin) | It and its menu are gone | 204 |
| Add a menu item | restaurant id, fields (admin) | A dish exists | The created dish |
| Set availability | item id, available (admin) | The dish can or cannot be ordered | The updated dish |

> **A note on the first row.** Validating a basket has no side effects, so
> by CQS it is a query — and it is implemented as `POST` with a request
> body. That is a deliberate break. A basket of twenty items does not fit
> safely in a query string, and the alternative, `GET` with a long encoded
> parameter, is worse to read and worse to log. The honest description is:
> a query by nature, a POST by transport.

### Order service — queries

| Query | Input | Response |
|---|---|---|
| My orders | customer (from the token) | Orders, newest first |
| Order detail | order id | The order, its items and its full status history |
| Saga routing slip | order id | Every saga step, its compensating action, whether it ran |
| Order statistics | — (admin) | Counts by status, gross order value |
| All orders | status filter (admin) | Orders |

### Order service — actions

| Action | Input | Side effect | Response |
|---|---|---|---|
| Place an order | restaurant id, items, address, payment method | Order created `PENDING_PAYMENT`; `order.created` published | The order |
| Cancel an order | order id, reason | Order `CANCELLED`; saga compensated; `order.cancelled` published | The order |
| Advance the kitchen status | order id, `PREPARING` or `READY_FOR_PICKUP` (admin) | Status and history change | The order |

### Payment service

| Kind | Name | Input | Side effect / response |
|---|---|---|---|
| Action | Process a payment | order id, customer id, amount, method | Payment settled or declined; `payment.completed` or `payment.failed` published |
| Query | My payments | customer | Payment history |
| Query | Payments for an order | order id | Payments, in order |
| Query | Payment statistics | — (admin) | Revenue collected, pending, refunded; outcome counts |

### Delivery service

| Kind | Name | Input | Side effect / response |
|---|---|---|---|
| Query | List partners | — (admin) | The fleet, with current load |
| Query | List deliveries | status filter (admin) | Deliveries |
| Query | Delivery for an order | order id | The delivery and its partner |
| Action | Advance a delivery | delivery id, status (admin) | Status changes, partner load adjusts, `delivery.status_updated` published |

### Notification service

| Kind | Name | Input | Side effect / response |
|---|---|---|---|
| Query | My feed | customer | Notifications and an unread count |
| Query | Unread count | customer | Just the badge number |
| Action | Mark one read | notification id | It is read |
| Action | Mark all read | customer | All are read |

### User service

| Kind | Name | Input | Side effect / response |
|---|---|---|---|
| Action | Register | name, email, phone, password | Account created; a JWT returned |
| Action | Log in | email, password | A JWT returned |
| Query | My profile | token | The account |
| Action | Update my profile | name, phone | The account changes |
| Query | My addresses | token | Saved addresses |
| Action | Save an address | address fields | It exists; it may become the default |
| Action | Remove an address | address id | It is gone |

**What this produced:** separating the two columns is what surfaced the
`unread-count` query. The bell badge and the notification list had been one
endpoint; splitting them meant the badge could be polled every fifteen
seconds without shipping the whole list each time.

---

## Step 5 — Specification in an open standard

The book uses the OpenAPI Specification, and names the alternatives
(GraphQL schemas, gRPC, asynchronous event descriptions). A codified
contract is a mutually agreed understanding between producer and consumers,
and converts into documentation and an interactive playground.

Here the contract is OpenAPI 3.1, generated by FastAPI from the Pydantic
models in each service's `schemas.py`. Generated rather than hand-written on
purpose: a hand-written specification drifts from the code within weeks,
and a drifted contract is worse than none.

| Service | Specification | Browsable |
|---|---|---|
| API Gateway | `localhost:8000/openapi.json` | `/docs`, `/redoc` |
| User | `localhost:8001/openapi.json` | `/docs` |
| Restaurant | `localhost:8002/openapi.json` | `/docs` |
| Order | `localhost:8003/openapi.json` | `/docs` |
| Payment | `localhost:8004/openapi.json` | `/docs` |
| Delivery | `localhost:8005/openapi.json` | `/docs` |
| Notification | `localhost:8006/openapi.json` | `/docs` |

The asynchronous half of the contract is not in OpenAPI, which has no
vocabulary for it. The book mentions this gap. Here the event contract is
documented in three places and checked in one: the table in
[`architecture.md`](architecture.md#events), the live
`GET /api/system/architecture` endpoint, and
`tests/unit/test_event_contracts.py`, which fails if a service subscribes to
an event nobody publishes, if two services share a queue, or if a service
subscribes to its own events. AsyncAPI would be the formal answer and is
noted as future work.

---

## Step 6 — Feedback that changed the design

SEED(S) says the design is not done until it has been shown to the
developers who will consume it, and their feedback applied. Two groups: end
users, interviewed at the start for job stories, and client developers,
interviewed to test whether the design is usable before it is coded. The
first makes sure the right thing is built; the second, that it is built the
right way.

The client developer here is the frontend. Three contracts changed as a
result of building against them.

**1. Checkout was two calls; it became one.** The first design had the
browser call `POST /orders` and then `POST /payments` itself. Writing the
checkout page showed the problem: if the second call failed, the browser
held an unpaid order and had to decide what to do about it, in a component
that had no business making that decision. The gateway grew
`POST /api/checkout`, which does both and returns a `warning` field when
the payment step could not be started. The order is never silently
discarded, because an order the customer can see and retry is better than
one that vanished.

**2. The order history did not carry enough to render a row.** `GET /orders`
returned order ids and totals, so the list page had to fetch each
restaurant to show its name. Order items now carry a name, a unit price and
an illustration key as a **snapshot**, taken at order time. This also fixed
a correctness bug nobody had noticed: an order's history should show what
the customer actually bought at the price they actually paid, even after
the restaurant renames the dish or raises the price.

**3. The status timeline needed to say who caused each change.** The history
rows were status and timestamp. Rendering the timeline made it obvious that
"Confirmed" is more useful when it says it came from a payment event rather
than from an administrator. A `source` column was added, and it is now the
clearest evidence on screen that the system is event-driven.

---

## Step 7 — Implementation

Last, deliberately. The order the repository was built in:

1. Event storming, producing bounded contexts →
   [`event-storming.md`](event-storming.md)
2. Actors and job stories → this document, steps 1 and 2
3. Sequence diagrams → step 3, which is where the service-to-service chain
   was replaced by events
4. Actions and queries → step 4
5. Schemas and migrations per service — the contract in SQL
6. Pydantic models and routers — the contract in OpenAPI
7. Saga, consumers, and the gateway's orchestration
8. The frontend, which fed step 6's changes back into steps 4 and 5
9. Tests, documentation and the CI pipeline

The two reorderings that came out of this — events instead of a call chain,
and one checkout call instead of two — would both have been expensive to
discover after the code existed. That is the argument for the method, and
in this project it held.
