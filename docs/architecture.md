# Architecture

How BiteBasket is put together, and why each part is the way it is.

- [The system at a glance](#the-system-at-a-glance)
- [Why microservices instead of a monolith](#why-microservices-instead-of-a-monolith)
- [Team topology](#team-topology)
- [Context map](#context-map)
- [Database per service](#database-per-service)
- [The API Gateway pattern](#the-api-gateway-pattern)
- [Communication](#communication)
- [Events](#events)
- [The order placement saga](#the-order-placement-saga)
- [Loose coupling](#loose-coupling)
- [Independent deployment](#independent-deployment)
- [Fault isolation](#fault-isolation)
- [Eventual consistency](#eventual-consistency)
- [Security](#security)
- [Limitations](#limitations)
- [Future improvements](#future-improvements)

---

## The system at a glance

```mermaid
graph TB
    subgraph client["Browser"]
        UI["React 18 + Vite + TypeScript<br/>customer site and admin section<br/>:5173"]
    end

    subgraph edge["Edge"]
        GW["API Gateway · FastAPI · :8000<br/>routing · JWT verification · request logging<br/>timeouts · checkout orchestration · health aggregation<br/><b>owns no database</b>"]
    end

    subgraph services["Business microservices"]
        US["User<br/>:8001"]
        RS["Restaurant<br/>:8002"]
        OS["Order<br/>:8003"]
        PS["Payment<br/>:8004"]
        DS["Delivery<br/>:8005"]
        NS["Notification<br/>:8006"]
    end

    subgraph data["Data · one store per service, never shared"]
        UD[("user_db")]
        RD[("restaurant_db")]
        OD[("order_db")]
        PD[("payment_db")]
        DD[("delivery_db")]
        ND[("notification.db<br/>SQLite")]
    end

    MQ{{"RabbitMQ · bitebasket.events<br/>durable topic exchange"}}

    UI -->|"HTTPS · one origin"| GW

    GW --> US
    GW --> RS
    GW --> OS
    GW --> PS
    GW --> DS
    GW --> NS

    OS -.->|"REST · data delegate<br/>authoritative pricing"| RS

    US --- UD
    RS --- RD
    OS --- OD
    PS --- PD
    DS --- DD
    NS --- ND

    OS ==>|"publishes"| MQ
    PS ==>|"publishes"| MQ
    DS ==>|"publishes"| MQ
    MQ ==>|"consumes"| OS
    MQ ==>|"consumes"| PS
    MQ ==>|"consumes"| DS
    MQ ==>|"consumes"| NS

    classDef gateway fill:#E8793E,stroke:#C9602B,color:#fff
    classDef svc fill:#FBEEE5,stroke:#E8793E,color:#252525
    classDef store fill:#EAF1EB,stroke:#507A58,color:#252525
    classDef broker fill:#F9F4EC,stroke:#757575,color:#252525
    classDef front fill:#fff,stroke:#EAE7E1,color:#252525

    class GW gateway
    class US,RS,OS,PS,DS,NS svc
    class UD,RD,OD,PD,DD,ND store
    class MQ broker
    class UI front
```

Nine containers: the frontend, the gateway, six services, PostgreSQL and
RabbitMQ. Solid arrows are synchronous HTTP; the dotted arrow is the one
documented service-to-service call; the heavy arrows are events.

| Service | Port | Owns | Publishes | Consumes |
|---|---|---|---|---|
| API Gateway | 8000 | nothing, by design | — | — |
| User | 8001 | `users`, `addresses` | — | — |
| Restaurant | 8002 | `restaurants`, `categories`, `menu_items` | — | — |
| Order | 8003 | `orders`, `order_items`, `order_status_history`, `saga_log` | `order.created`, `order.confirmed`, `order.cancelled`, `order.delivered` | `payment.completed`, `payment.failed`, `delivery.assigned`, `delivery.status_updated` |
| Payment | 8004 | `payments` | `payment.completed`, `payment.failed`, `payment.collected` | `order.delivered`, `order.cancelled` |
| Delivery | 8005 | `delivery_partners`, `deliveries` | `delivery.assigned`, `delivery.status_updated` | `order.confirmed`, `order.cancelled` |
| Notification | 8006 | `notifications` (SQLite) | — | seven event types |

Two services publish nothing and consume nothing: the user service and the
restaurant service. They are pure upstream providers. Two services are
almost pure consumers: delivery, which is driven entirely by events, and
notification, which publishes nothing at all.

---

## Why microservices instead of a monolith

A single FastAPI application with one PostgreSQL database would be smaller,
faster to build, easier to deploy and — for a system with eleven
restaurants — the right engineering choice. That should be said first,
because the honest answer to "why microservices here?" is partly "because
the subject is microservices".

The defensible answer is the one Unit 1 gives: the benefit of the style is a
**reduction in coordination costs** in a multi-team environment, traded
against the complexity of a distributed system. The costs are visible
everywhere in this repository — a saga instead of a transaction, event
tables for idempotency, eventual consistency the UI has to poll for. Those
costs buy four specific things, and they are worth naming individually.

**Independent deployability.** The notification service can be rewritten,
restarted or replaced without touching anything else. Demonstrably: stop it,
keep ordering, start it again.

**Fault isolation.** A dead notification service does not stop a customer
ordering food. In a monolith, an unhandled exception in the notification
module in the request path for placing an order takes the order with it.

**Independent data models.** The order service stores twenty-three columns
about an order; the delivery service stores twelve about the same
real-world thing. Neither has to accommodate the other, and neither has a
column it does not need. A single `orders` table serving both would have to
hold the union, and every change to it would risk both.

**Independent scaling and technology choice.** Notifications use SQLite
because that fits an append-mostly per-customer list; the rest use
PostgreSQL. In a monolith, that choice does not exist.

Where a monolith would clearly win, and this project pays the price: one
checkout spans three services and cannot be a single ACID transaction. The
saga is a replacement, not an equivalent — it compensates to a reasonable
state rather than rolling back to the initial one.

---

## Team topology

Unit 2's inverse Conway manoeuvre: design the teams first and let the
architecture follow. Notional, as this is a single-developer project
([ADR-0002](adr/0002-one-team-owns-one-service.md)), but the boundaries were
drawn so that this allocation would work.

| Team | Type | Size | Owns | Interaction with others |
|---|---|---|---|---|
| Identity | Stream-aligned | 5 | User service | X-as-a-Service |
| Catalogue | Stream-aligned | 6 | Restaurant service | X-as-a-Service; open host service for pricing |
| Ordering | Stream-aligned | 8 | Order service, the saga | X-as-a-Service; consumes events |
| Payments | Stream-aligned | 5 | Payment service | X-as-a-Service; consumes events |
| Fulfilment | Stream-aligned | 5 | Delivery and notification services | Consumes events only |
| Platform | Platform | 6 | API Gateway, Compose, the CI pipeline | X-as-a-Service to every team |
| System design | Enabling | 3 | ADRs, standards, the service template | Facilitating |

The interaction mode that matters is **X-as-a-Service**: every team consumes
every other through a published contract at `/docs`, with no shared code and
no shared tables. That is the mode the book says scales; collaboration mode
is reserved for the system design team, which facilitates rather than ships.

Six stream-aligned teams of five to eight people fits the two-pizza rule and
the Dunbar reasoning behind it.

---

## Context map

```mermaid
graph LR
    ID["Identity and Addresses"]
    CAT["Catalogue"]
    ORD["Ordering"]
    PAY["Payment"]
    DEL["Delivery"]
    NOT["Notification"]

    ID -->|"upstream / downstream<br/>customer–supplier"| ORD
    CAT -->|"<b>open host service</b><br/>POST /validate"| ORD
    ORD -->|"upstream / downstream<br/>via events"| PAY
    ORD -->|"upstream / downstream<br/>via events"| DEL
    ORD -->|"conformist<br/>via events"| NOT
    PAY -->|"via events"| ORD
    DEL -->|"via events"| ORD
    PAY -->|"conformist<br/>via events"| NOT
    DEL -->|"conformist<br/>via events"| NOT

    classDef ctx fill:#FBEEE5,stroke:#E8793E,color:#252525
    class ID,CAT,ORD,PAY,DEL,NOT ctx
```

The relationship types, in the book's vocabulary:

**Open host service** — the catalogue publishes
`POST /restaurants/{id}/validate` as a stable contract for any consumer. It
is versioned by being additive: new fields may appear in the response, and
the order service ignores what it does not know.

**Customer–supplier** — the user service supplies the customer ids that the
ordering context carries. It bears the backwards-compatibility overhead; the
ordering context carries the risk of an upstream change.

**Conformist** — the notification service takes the event payloads exactly
as the ordering, payment and delivery contexts publish them. It gets no say
in their shape, and it accepts that rather than translating. Appropriate
because it is a read model: if an event's shape changes, the worst outcome
is a notification that reads oddly, not a corrupted order.

**No shared kernel, and no anti-corruption layer.** The first is avoided
deliberately
([ADR-0003](adr/0003-duplicate-the-boilerplate-rather-than-share-a-library.md));
the second is unnecessary because all six contexts were designed together
and none inherited a vocabulary it did not choose.

---

## Database per service

Unit 2 states the rule and its qualification: microservices must embed their
data, but may share a physical installation as long as they never share a
logical table space.

One PostgreSQL container holds five logical databases with **five separate
logins**, each database owned by its service's own role. The notification
service is not in that container at all.

```
postgres (one container)
├── user_db          owner: user_svc
├── restaurant_db    owner: restaurant_svc
├── order_db         owner: order_svc
├── payment_db       owner: payment_svc
└── delivery_db      owner: delivery_svc

notification-service
└── /app/data/notification.db   (SQLite, on a named volume)
```

The separation is enforced by PostgreSQL, not by convention. This is refused:

```bash
docker compose exec postgres psql -U order_svc -d restaurant_db
```

### Schemas

**`user_db`** — foreign keys inside the service only.

```
users         id (PK) · full_name · email (unique) · phone · password_hash
              role (CUSTOMER | ADMIN) · created_at · updated_at
addresses     id (PK) · user_id (FK → users) · label · line1 · landmark
              city · pincode · is_default · created_at
```

**`restaurant_db`** — the catalogue, and the authority on prices.

```
categories    id (PK) · name (unique) · slug (unique) · image_key · sort_order
restaurants   id (PK) · name · slug (unique) · description · cuisine · area
              image_key · rating · rating_count · delivery_fee
              delivery_minutes · price_for_two · is_active · timestamps
menu_items    id (PK) · restaurant_id (FK) · category_id (FK) · name
              description · price · image_key · is_vegetarian
              is_available · is_bestseller · timestamps
```

**`order_db`** — note what is absent: no users table, no restaurants table.

```
orders                id (PK) · order_number (unique)
                      customer_id      ← external, no FK
                      restaurant_id    ← external, no FK
                      customer_name · restaurant_name · delivery_address  (snapshots)
                      status · payment_method · payment_status · payment_id
                      subtotal · delivery_fee · tax · total
                      delivery_id · delivery_partner_name
                      delivery_partner_phone · estimated_minutes
                      cancel_reason · placed_at · updated_at · delivered_at
order_items           id (PK) · order_id (FK) · menu_item_id ← external
                      name · unit_price · quantity · line_total   (price snapshot)
                      is_vegetarian · image_key
order_status_history  id (PK) · order_id (FK) · status · note · source · created_at
                      — append only; never updated, never deleted
saga_log              id (PK) · order_id (FK) · step · status · compensation
                      detail · created_at · compensated_at
processed_events      event_id (PK) · event_type · processed_at
```

**`payment_db`**

```
payments          id (PK) · order_id ← external · order_number · customer_id ← external
                  method (ONLINE | COD) · status · amount · reference
                  failure_reason · created_at · updated_at · settled_at
processed_events  event_id (PK) · event_type · processed_at
```

**`delivery_db`** — `partner_id` *is* a foreign key, because this service
owns both tables.

```
delivery_partners id (PK) · name · phone · vehicle · zone · rating
                  is_active · active_deliveries · total_deliveries · created_at
deliveries        id (PK) · order_id ← external, unique · order_number
                  customer_id ← external · partner_id (FK → delivery_partners)
                  status · pickup_name · drop_address · eta_minutes
                  assigned_at · updated_at · delivered_at
processed_events  event_id (PK) · event_type · processed_at
```

**`notification.db`** (SQLite)

```
notifications     id (PK) · customer_id ← external · order_id ← external
                  order_number · category · title · body · is_read · created_at
processed_events  event_id (PK) · event_type · processed_at
```

Conventions throughout: UUID primary keys; `NUMERIC(10,2)` for money, never
a float; `TIMESTAMPTZ` timestamps; indexes on every column that is filtered
or sorted; `CHECK` constraints on every status column so an invalid status
cannot be written even by hand.

### Snapshots, and why they are not denormalisation by accident

`orders.restaurant_name` and `order_items.unit_price` duplicate data the
catalogue owns. That is intentional, and it is not a cache. An order is a
record of what the customer agreed to buy and at what price. If a restaurant
renames a dish or raises its price tomorrow, last week's order must still
show what was actually bought for what was actually paid. The snapshot is
the correct model; reading the live price would be the bug.

---

## The API Gateway pattern

Unit 1's distinction between web APIs and microservices: APIs are the
outward-facing interface and act as a thin orchestration layer; microservices
are the implementation. The gateway is that layer.

What it does:

1. **Single entry point.** The browser knows one origin. The six services
   behind it are an implementation detail — `services/api-gateway/app/registry.py`
   is the entire routing table, and adding a service means adding one line.
2. **JWT verification at the edge.** An invalid token is rejected once,
   before it reaches a service. Each service verifies again
   ([ADR-0012](adr/0012-verify-the-jwt-in-every-service.md)).
3. **Request logging.** Every request gets an id, logged with its duration
   and forwarded as `X-Request-Id`, so one customer action can be traced
   across six services' logs. This is the cheapest useful answer to Unit 1's
   "too many moving parts".
4. **Timeouts.** Connect and read timeouts on every downstream call. A
   gateway without them hangs when one service slows down, and takes the
   whole site with it.
5. **Error translation.** A refused connection becomes 503, a slow service
   becomes 504, anything else becomes 502 — each naming the service
   involved. Never a stack trace.
6. **Orchestration**, the part that is more than a proxy:
   - `POST /api/checkout` creates the order and then starts the payment, so
     neither service has to know the other exists. If the payment step
     fails, the order is kept and a `warning` is returned, because an order
     the customer can see and retry beats one that vanished.
   - `GET /api/system/dashboard` calls five services in parallel and merges
     the results, naming any that did not answer.
   - `GET /api/system/health` probes all six readiness endpoints for the
     Service Monitor page.

What it deliberately does not do: hold business logic, or own a database. It
has no database driver installed at all, which is the simplest way to
guarantee it stays thin.

---

## Communication

Both styles, chosen per interaction rather than by default.

### Synchronous, over REST — three places only

| From | To | Why synchronous |
|---|---|---|
| Browser | Gateway | The user is waiting for an answer. |
| Gateway | Any service | Routing, and the two orchestrated flows. The caller needs the response to build its own. |
| Order service | Restaurant service | The order cannot be created without an authoritative total. Fully documented in [ADR-0005](adr/0005-order-service-calls-the-catalogue-for-pricing.md). |

### Asynchronous, over RabbitMQ — everything else

One durable topic exchange, `bitebasket.events`. The routing key is the
event type. Each consumer owns a durable queue bound to the keys it cares
about.

```
bitebasket.events  (topic, durable)
├── order-service.events          ← payment.completed, payment.failed,
│                                   delivery.assigned, delivery.status_updated
├── payment-service.events        ← order.delivered, order.cancelled
├── delivery-service.events       ← order.confirmed, order.cancelled
└── notification-service.events   ← order.confirmed, order.cancelled,
                                    order.delivered, payment.failed,
                                    payment.collected, delivery.assigned,
                                    delivery.status_updated
```

Every message carries an envelope:

```json
{
  "event_id":   "uuid",
  "event_type": "order.confirmed",
  "source":     "order-service",
  "occurred_at":"2026-12-02T12:34:56Z",
  "data":       { }
}
```

**Delivery guarantees, kept deliberately simple.** The exchange and every
queue are durable and messages are persistent, so a stopped consumer loses
nothing. Consumers acknowledge only after their handler has committed. Every
consumer is idempotent: `claim_event()` inserts the `event_id` into
`processed_events` **in the same transaction** as the handler's work, so a
duplicate delivery is a no-op and a failed handler rolls back the claim and
lets the message be redelivered.

A handler that raises is nacked without requeue, so a poisoned message does
not spin forever. There is no dead-letter queue; the failure is logged. That
is a known gap, listed under [Limitations](#limitations).

---

## Events

| Event | Published by | Consumed by | Effect |
|---|---|---|---|
| `order.created` | Order | — (audit) | Records that an order exists and awaits payment. |
| `payment.completed` | Payment | Order | Order becomes `CONFIRMED`. A cash order is confirmed while still owed. |
| `payment.failed` | Payment | Order, Notification | Order becomes `PAYMENT_FAILED`; the saga compensates. |
| `order.confirmed` | Order | Delivery, Notification | A partner is assigned; the customer is told. |
| `delivery.assigned` | Delivery | Order, Notification | The order gains a partner name and an ETA. |
| `delivery.status_updated` | Delivery | Order, Notification | Order follows the rider: `OUT_FOR_DELIVERY`, then `DELIVERED`. |
| `order.delivered` | Order | Payment, Notification | Cash on delivery is marked collected. |
| `order.cancelled` | Order | Payment, Delivery, Notification | Compensation: refund or void; release the rider. |
| `payment.collected` | Payment | Notification | Receipt for a cash order. |

The live version of this table is at `GET /api/system/architecture`, and the
Service Monitor page renders it. It is kept next to the routing table it
describes so the two cannot drift apart silently, and
`tests/unit/test_event_contracts.py` fails if a service subscribes to an
event nobody publishes, if two services share a queue, or if any service
subscribes to its own events.

---

## The order placement saga

An ACID transaction cannot span three databases that do not know about each
other, so Unit 2's replacement is used: a sequence of local steps, each with
a compensating action, recorded on a routing slip.

| # | Step | Where it runs | Compensating action |
|---|---|---|---|
| 1 | `validate_basket` | Order → Restaurant, synchronous | none — a read needs no undo |
| 2 | `create_order` | Order, local | mark the order cancelled |
| 3 | `authorize_payment` | Gateway → Payment, synchronous | refund or void the payment |
| 4 | `confirm_order` | Order, on `payment.completed` | publish `order.cancelled` |
| 5 | `assign_delivery` | Delivery, on `order.confirmed` | release the delivery partner |

The routing slip is the `saga_log` table: one row per step, with the step
name, its state (`STARTED`, `DONE`, `FAILED`, `COMPENSATED`), its
compensating action and when that action ran. It is visible in the UI on the
order tracking page, and at `GET /api/orders/{id}/saga`.

**Compensation does not reach into other services.** When the order service
compensates, it publishes `order.cancelled` and the payment and delivery
services undo their own part. That is why the `compensation` column reads
like an instruction rather than a function name, and it is what keeps the
services independently deployable.

**Step order is a design decision.** Unit 2's guidance is to put the steps
that are harder to compensate for towards the end. `assign_delivery` is
last, because releasing a rider who has already collected food is the
messiest undo in the system — so the saga does not reach that point until
payment has settled. A test asserts the ordering
(`tests/unit/test_saga_definition.py::test_harder_compensations_come_later`),
because a saga whose steps get reordered by a careless refactor is a saga
that compensates in the wrong order.

**What the saga does not promise.** It does not restore the initial state.
A compensated order still exists, with a `CANCELLED` status, a cancel
reason and a full history. That is the reasonable state the book describes,
and it is more useful than deletion would be: the customer can see what
happened.

---

## Loose coupling

Four kinds, each with the mechanism that provides it.

| Coupling avoided | Mechanism |
|---|---|
| **Code** | No shared library. Each service owns its boilerplate ([ADR-0003](adr/0003-duplicate-the-boilerplate-rather-than-share-a-library.md)). No service imports another. |
| **Data** | Database per service, separate credentials, no cross-service foreign keys, no joins across a boundary. |
| **Temporal** | Events. The delivery service does not need to be running when an order is confirmed; the message waits in its durable queue. |
| **Deployment** | Each service has its own image, dependency list and migrations. Rebuilding one touches nothing else. |

The clearest single piece of evidence: the notification service consumes
seven event types, publishes none, and has no HTTP caller other than the
browser. Nothing in the system knows its schema, its language or its
database engine. It could be rewritten in Go over Redis and the only file
that would change is its own.

---

## Independent deployment

Each service has:

- its own `Dockerfile` (multistage: a builder stage for wheels, a slim
  runtime stage with no compilers)
- its own `requirements.txt` — six different ones; the notification service
  has no PostgreSQL driver at all
- its own `migrations/`, applied on startup and recorded in its own
  `schema_migrations` table
- its own `.env.example` and its own `Makefile`

```bash
docker compose build order-service        # builds one image
docker compose up -d --no-deps order-service   # replaces one container
cd services/order-service && make start   # that service plus only its infrastructure
```

A schema change in one service is applied by that service's own migration
runner at its own startup, so a deploy is one container and one migration,
not a coordinated release.

---

## Fault isolation

The property that most justifies the architecture here, and the one the
project is built to demonstrate.

| If this stops | What still works | What breaks |
|---|---|---|
| Notification | Everything: browsing, checkout, confirmation, delivery, tracking | The bell menu says notifications are unavailable. Events queue up durably and are applied on restart. |
| Delivery | Browsing, checkout, payment, confirmation, order history | No partner is assigned. The order sits `CONFIRMED`; `order.confirmed` waits in the queue. |
| Payment | Browsing, order history, tracking, the admin catalogue | Checkout returns the order with a `warning`; the order stays `PENDING_PAYMENT` and can be retried. |
| User | Browsing the catalogue (it is public) | Sign-in and registration. Existing tokens keep working for a while, since each service verifies them locally. |
| Order | Browsing, sign-in, the catalogue, the Service Monitor | Placing an order, and order history. |
| **Restaurant** | Sign-in, order history, notifications | **Browsing and placing orders.** This is the one hard dependency, and it is deliberate ([ADR-0005](adr/0005-order-service-calls-the-catalogue-for-pricing.md)). |
| Gateway | Nothing, from the browser's point of view | Everything. The single entry point is also a single point of failure, which in production is answered by running several replicas behind a load balancer. |

The mechanisms that produce this: durable queues that hold a backlog;
timeouts so a slow service cannot exhaust a caller; status-code translation
in the gateway; and `return_exceptions=True` on the dashboard fan-out, so
one dead service costs one tile instead of the page.

### The demonstration

```bash
docker compose stop notification-service     # its row goes red on /admin/services
# place two or three orders in the customer site — all of them work
docker compose start notification-service    # the backlog drains; the bell fills up
```

`make demo-isolation` walks through it. The reason it works is one word in
`events.py`: `durable=True`. One caveat worth knowing before demonstrating:
a queue only exists once the service that declares it has started at least
once, so bring the whole system up first.

---

## Eventual consistency

The window is real, visible and documented rather than hidden.

When a customer completes checkout, the response says the payment succeeded
and the order is still `PENDING_PAYMENT`. For a second or two, two services
disagree. Then the order service consumes `payment.completed`, confirms the
order, and they agree.

Three consequences the project handles explicitly:

**The UI polls, and says so.** The order tracking page refetches every four
seconds and shows "Updating every 4s", stopping once the order reaches a
terminal status. Polling rather than websockets is deliberate: it is the
simplest honest way to show the window instead of papering over it.

**Reads can be stale.** The admin dashboard's figures are a moment old. For
counts and revenue that is acceptable; for anything where it would not be,
the read goes to the owning service directly.

**Writes must be idempotent.** At-least-once delivery means a consumer can
see the same event twice, so every handler claims the event id in the same
transaction as its work. Additionally, each handler checks the current state
before acting — `confirm_after_payment` ignores an event for an order that
is no longer `PENDING_PAYMENT` — so a late or out-of-order event cannot move
an order backwards.

In CAP terms: partition tolerance is not optional in a distributed system,
so the choice is between consistency and availability, and this system picks
availability. An order is accepted and becomes consistent shortly after,
rather than being refused because three services could not agree
simultaneously.

---

## Security

| Concern | How it is handled |
|---|---|
| Passwords | bcrypt with a per-password salt. Never logged, never returned. |
| Tokens | JWT, HS256, 12-hour expiry, 60-byte development secret. Verified at the gateway **and** independently in every service ([ADR-0012](adr/0012-verify-the-jwt-in-every-service.md)). |
| Role-based access | `require_admin` on every administrative route, inside each service. Asserted by an acceptance test that bypasses the gateway entirely. |
| Privilege escalation | Registration always creates a `CUSTOMER`. The role is not a field on the request. The administrator account exists only via the seed. |
| Price tampering | The order service ignores any price from the client and uses only the catalogue's answer. |
| Ownership | A customer can read only their own orders, payments, addresses and notifications. A missing or foreign resource returns 404 rather than 403, so ids cannot be probed. |
| Payment data | None is collected. No card number, UPI id, CVV or expiry field exists anywhere in the system. |
| Containers | Every service runs as a non-root user. |

Known gaps for a local project: CORS is `*`; the development secret is
committed; there is no rate limiting, no refresh-token rotation and no
HTTPS. Each would be a required change before any real deployment.

---

## Limitations

Stated plainly, because being able to name them is worth more in an
evaluation than pretending they are absent.

1. **One PostgreSQL container is one failure domain.** Five of six services
   lose their database together. The code is unaffected by fixing this —
   each service reads its own `DATABASE_URL`.
2. **The gateway is a single point of failure.** One replica. Production
   would run several behind a load balancer.
3. **No dead-letter queue.** A handler that keeps failing nacks without
   requeue and the message is dropped with a log line. A DLQ with a replay
   path is the obvious next step.
4. **No distributed tracing.** `X-Request-Id` is propagated and logged, but
   there are no spans, so there is no timeline across services —
   OpenTelemetry would provide one.
5. **The catalogue is a hard dependency for ordering.** Deliberate, and the
   only break in fault isolation.
6. **Search will not scale.** `ILIKE '%term%'` cannot use an index. At
   thousands of dishes, PostgreSQL full-text search with a GIN index is the
   first fix, not Elasticsearch.
7. **Delivery assignment is naive.** Least-loaded partner, no geography, no
   batching, no rider acceptance. Real dispatch is a much harder problem.
8. **Not event sourcing.** The history is append-only and auditable, but
   current state is stored rather than derived
   ([ADR-0007](adr/0007-append-only-history-instead-of-event-sourcing.md)).
9. **Publishing is a connection per event.** Simple and readable, slower
   than a pooled channel. Fine at this volume; a connection pool would be
   needed at scale.
10. **No transactional outbox.** A service commits its database change and
    then publishes. If the process dies in between, the event is lost. An
    outbox table drained by a separate publisher is the standard fix and is
    the most significant correctness gap in the system.
11. **The frontend route guard is cosmetic.** Documented as such in the
    code. Real enforcement is in the services.
12. **Local only.** No Kubernetes, no cloud, no TLS. See
    [`deployment-path.md`](deployment-path.md).

---

## Future improvements

In the order they would actually be worth doing:

1. **A transactional outbox** in the order, payment and delivery services —
   the real correctness gap, and the one a reviewer should raise.
2. **A dead-letter queue** with an admin replay endpoint.
3. **OpenTelemetry tracing** through the gateway and all six services, so
   the existing request id becomes a real distributed trace.
4. **AsyncAPI documents** for the event contracts, so the asynchronous half
   of the system is specified as formally as the synchronous half.
5. **Separate database instances** per service, removing the shared failure
   domain. Configuration only.
6. **PostgreSQL full-text search** with a GIN index, before any thought of
   a separate search engine.
7. **Asymmetric JWT signing** — the user service signs with a private key,
   every service verifies with the public one, so only one service holds a
   secret.
8. **The two splits identified by the sizing formula**: Catalogue → Search,
   and Ordering → Kitchen
   ([`event-storming.md`](event-storming.md#where-the-next-split-would-be)) —
   once there is a coordination cost to justify them, and not before.
