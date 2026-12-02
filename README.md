# BiteBasket

A food delivery web application built as a microservices architecture, for
the Microservices Architecture course (IS373TA, VII semester, ISE).

Seven independently deployable services, six separate data stores, both
synchronous and event-driven communication, a distributed transaction
implemented as a saga, and a React frontend that makes all of it visible.

> ### Answering "which syllabus concepts did you use?"
>
> **[`docs/syllabus-mapping.md`](docs/syllabus-mapping.md)** maps every
> concept from Units 1 to 4 of *Microservices: Up and Running* to the file
> that implements it — including the concepts deliberately **not** used, and
> why. That is the document to open in an evaluation.

---

## Contents

- [What it does](#what-it-does)
- [Objectives](#objectives)
- [Technology stack](#technology-stack)
- [Architecture](#architecture)
- [The services](#the-services)
- [Communication](#communication)
- [Placing an order, end to end](#placing-an-order-end-to-end)
- [Databases](#databases)
- [API summary](#api-summary)
- [Running it](#running-it)
- [Demo credentials](#demo-credentials)
- [Things worth demonstrating](#things-worth-demonstrating)
- [Testing](#testing)
- [Project structure](#project-structure)
- [Troubleshooting](#troubleshooting)
- [Documentation](#documentation)

---

## What it does

### For a customer

- Browse eleven fictional Bengaluru restaurants and sixty-six dishes, by
  category, cuisine, area or dish name
- Sort restaurants by rating, delivery time or cost for two
- See ratings, delivery times, fees, vegetarian and non-vegetarian marks,
  and stock status before ordering
- Build a basket (one restaurant at a time) with a live subtotal, delivery
  fee and GST
- Check out with a saved address, paying online (simulated) or with cash on
  delivery
- Track an order through eight statuses on a live timeline that shows which
  service caused each change, plus the delivery partner's name and ETA
- Cancel an eligible order and have the payment returned automatically
- Reorder a previous order in one action
- See in-app notifications with an unread badge, produced by a service
  reacting to events
- Manage a profile and saved delivery addresses

### For an administrator

- A dashboard composed from five services in one request: orders, revenue
  actually collected, restaurant and customer counts, order status
  distribution and recent orders
- Full catalogue management: add, edit and remove restaurants and dishes,
  and toggle a dish in or out of stock
- Order management: filter by status, see payment and delivery information,
  and advance the kitchen status
- Delivery management: the fleet with current load, and advancing deliveries
  through pickup, out-for-delivery and delivered
- A **Service Monitor** page showing every service's live status, port,
  response time, database connectivity and last health check — the page
  turns a row red within seconds of a container stopping

---

## Objectives

What this project set out to demonstrate, which is also what it should be
evaluated against:

1. **Clean service boundaries** derived from bounded contexts, not from
   technical layers
2. **Database per service**, with the boundary enforced by the database
   rather than by convention
3. **Both communication styles**, each used where it belongs: REST where a
   caller needs an answer, events everywhere else
4. **A distributed transaction without two-phase commit** — a saga with
   compensating actions and an inspectable routing slip
5. **Fault isolation that can be demonstrated**, not just claimed
6. **Independent deployability**, down to separate dependency lists and
   separate migrations
7. **Readable code**, because the architecture has to be explainable in a
   viva rather than merely correct

---

## Technology stack

| Layer | Choice | Why |
|---|---|---|
| Frontend | React 18, Vite, TypeScript | Fast dev server, strict types across every API contract |
| Styling | Tailwind CSS 3 | A design system in one config file rather than scattered CSS |
| Server state | TanStack Query | Polling, caching and loading states without hand-written effects |
| Client state | Zustand | The basket, persisted — small enough to read in one sitting |
| Icons | Lucide React | Real icons, not emoji |
| Backend | Python 3.12, FastAPI | OpenAPI generated from the code, so contracts cannot drift |
| ORM | SQLAlchemy 2.0 | Typed models, explicit sessions |
| Validation | Pydantic v2 | The request and response contracts *are* the schema |
| Databases | PostgreSQL 16, SQLite | Five services on PostgreSQL, one on SQLite — deliberately heterogeneous |
| Messaging | RabbitMQ 3.13 | Durable topic exchange; the management UI makes the event flow visible |
| Auth | JWT (PyJWT), bcrypt | Verified at the gateway *and* in every service |
| Infrastructure | Docker, Docker Compose | The only two things needed on the host |
| CI | GitHub Actions | Lint, typecheck, build, and end-to-end tests against a live system |

---

## Architecture

```mermaid
graph TB
    subgraph browser["Browser"]
        UI["React · TypeScript · Tailwind<br/>customer site + admin section<br/><b>:5173</b>"]
    end

    GW["<b>API Gateway</b> · FastAPI · <b>:8000</b><br/>single entry point · JWT verification · request logging<br/>timeouts · error translation · checkout orchestration<br/><i>owns no database</i>"]

    subgraph svc["Six business microservices"]
        direction LR
        US["User<br/>:8001"]
        RS["Restaurant<br/>:8002"]
        OS["Order<br/>:8003"]
        PS["Payment<br/>:8004"]
        DS["Delivery<br/>:8005"]
        NS["Notification<br/>:8006"]
    end

    subgraph db["One store per service · never shared"]
        direction LR
        UD[("user_db")]
        RD[("restaurant_db")]
        OD[("order_db")]
        PD[("payment_db")]
        DD[("delivery_db")]
        ND[("notification.db<br/><i>SQLite</i>")]
    end

    MQ{{"<b>RabbitMQ</b> · bitebasket.events<br/>durable topic exchange · 9 event types"}}

    UI --> GW
    GW --> US & RS & OS & PS & DS & NS
    OS -.->|"data delegate<br/>authoritative pricing"| RS

    US --- UD
    RS --- RD
    OS --- OD
    PS --- PD
    DS --- DD
    NS --- ND

    OS & PS & DS ==> MQ
    MQ ==> OS & PS & DS & NS

    classDef gateway fill:#E8793E,stroke:#C9602B,color:#fff
    classDef service fill:#FBEEE5,stroke:#E8793E,color:#252525
    classDef store fill:#EAF1EB,stroke:#507A58,color:#252525
    classDef broker fill:#F9F4EC,stroke:#757575,color:#252525
    classDef front fill:#fff,stroke:#EAE7E1,color:#252525
    class GW gateway
    class US,RS,OS,PS,DS,NS service
    class UD,RD,OD,PD,DD,ND store
    class MQ broker
    class UI front
```

Full discussion — why microservices, the context map, the saga, loose
coupling, fault isolation, eventual consistency, and an honest list of
limitations — is in [`docs/architecture.md`](docs/architecture.md).

---

## The services

| Service | Port | Responsibility | Data | Publishes | Consumes |
|---|---|---|---|---|---|
| **API Gateway** | 8000 | One entry point. Routes by path prefix, verifies JWTs, logs every request with an id and a duration, applies timeouts, translates downstream failures into 502/503/504, and orchestrates the two flows that span services | none, by design | — | — |
| **User** | 8001 | Accounts, registration, login, JWT issue, customer and administrator roles, profiles, saved delivery addresses | `user_db` | — | — |
| **Restaurant** | 8002 | The catalogue: restaurants, categories, menu items, search, filtering, availability. **The authority on prices** — the data delegate for everything on a menu | `restaurant_db` | — | — |
| **Order** | 8003 | The order lifecycle and the placement saga. Validates baskets through the catalogue, calculates totals server-side, keeps price snapshots and an append-only status history | `order_db` | `order.created`, `order.confirmed`, `order.cancelled`, `order.delivered` | `payment.completed`, `payment.failed`, `delivery.assigned`, `delivery.status_updated` |
| **Payment** | 8004 | Simulated online payments and cash on delivery. Refunds and voids as the saga's compensating action | `payment_db` | `payment.completed`, `payment.failed`, `payment.collected` | `order.delivered`, `order.cancelled` |
| **Delivery** | 8005 | Five delivery partners, least-loaded assignment, delivery status tracking, estimated times | `delivery_db` | `delivery.assigned`, `delivery.status_updated` | `order.confirmed`, `order.cancelled` |
| **Notification** | 8006 | In-app notifications, built as a read model from events. Publishes nothing | `notification.db` (SQLite) | — | seven event types |

Every service has its own FastAPI application, its own `Dockerfile`, its own
dependency list, its own environment configuration, its own migrations, its
own `Makefile`, Swagger documentation at `/docs`, and separate `/ping`
(liveness) and `/health` (readiness) probes.

---

## Communication

### Synchronous, over REST — three places only

| From | To | Why |
|---|---|---|
| Browser | Gateway | The user is waiting for the answer |
| Gateway | Any service | Routing, plus checkout and dashboard orchestration |
| **Order → Restaurant** | `POST /restaurants/{id}/validate` | The only service-to-service call in the system. The catalogue owns prices, so the order service asks it rather than trusting the browser. Documented in [ADR-0005](docs/adr/0005-order-service-calls-the-catalogue-for-pricing.md) |

Unit 1's rule is that microservices should avoid invoking each other and
that orchestration belongs in the API layer. This project follows it: the
gateway's `POST /api/checkout` composes the order and payment services so
neither needs to know the other exists. The one exception above is recorded
as a decision, with the reasoning, rather than left unexplained.

### Asynchronous, over RabbitMQ

One durable topic exchange, `bitebasket.events`. Four durable queues, one
per consuming service.

| Event | Published by | Consumed by | Effect |
|---|---|---|---|
| `order.created` | Order | — (audit) | An order exists, awaiting payment |
| `payment.completed` | Payment | Order | Order becomes `CONFIRMED` |
| `payment.failed` | Payment | Order, Notification | Order becomes `PAYMENT_FAILED`; the saga compensates |
| `order.confirmed` | Order | Delivery, Notification | A partner is assigned; the customer is told |
| `delivery.assigned` | Delivery | Order, Notification | The order gains a partner name and an ETA |
| `delivery.status_updated` | Delivery | Order, Notification | Order follows the rider |
| `order.delivered` | Order | Payment, Notification | Cash on delivery is marked collected |
| `order.cancelled` | Order | Payment, Delivery, Notification | Compensation: refund or void; release the rider |
| `payment.collected` | Payment | Notification | Receipt for a cash order |

**Duplicates are handled** by an idempotent consumer pattern: every handler
inserts the `event_id` into its own `processed_events` table *in the same
transaction* as its work, so a redelivered message is a no-op and a failed
handler rolls back the claim.

### The saga

A checkout spans three services, so it cannot be one database transaction.
Unit 2's replacement is used: local steps, each with a compensating action,
recorded on a routing slip in the `saga_log` table.

| # | Step | Compensating action |
|---|---|---|
| 1 | `validate_basket` | none — a read needs no undo |
| 2 | `create_order` | mark the order cancelled |
| 3 | `authorize_payment` | refund or void the payment |
| 4 | `confirm_order` | publish `order.cancelled` |
| 5 | `assign_delivery` | release the delivery partner |

Compensation does not reach into other services: the order service publishes
`order.cancelled` and each service undoes its own part. The slip is visible
in the UI on the order tracking page, and at `GET /api/orders/{id}/saga`.

Harder-to-compensate steps come last, as the book advises — releasing a rider
who has already collected food is the messiest undo, so the saga does not
reach that point until payment has settled.

---

## Placing an order, end to end

```mermaid
sequenceDiagram
    autonumber
    actor C as Customer
    participant G as API Gateway
    participant O as Order
    participant R as Restaurant
    participant P as Payment
    participant MQ as RabbitMQ
    participant D as Delivery
    participant N as Notification

    C->>G: POST /api/checkout
    G->>O: POST /orders
    O->>R: POST /restaurants/{id}/validate
    Note over R: data delegate:<br/>authoritative prices
    R-->>O: priced lines + delivery fee
    O->>O: create order (PENDING_PAYMENT)
    O--)MQ: order.created
    O-->>G: order

    G->>P: POST /payments
    P--)MQ: payment.completed
    P-->>G: payment (PAID)
    G-->>C: 201 { order, payment }
    Note over C: order still PENDING_PAYMENT —<br/>the eventual-consistency window

    MQ--)O: payment.completed
    O->>O: CONFIRMED
    O--)MQ: order.confirmed

    MQ--)D: order.confirmed
    D->>D: assign least-loaded partner
    D--)MQ: delivery.assigned
    MQ--)O: delivery.assigned
    O->>O: store partner + ETA
    MQ--)N: order.confirmed, delivery.assigned
    N->>N: write notifications

    C->>G: GET /api/orders/{id} (polling)
    G-->>C: CONFIRMED, partner, ETA
```

For cash on delivery, the order is confirmed while the money is still owed:
the payment sits at `PENDING_COLLECTION` and becomes `COLLECTED` only when
the payment service consumes `order.delivered`.

The declined-payment and cash-on-delivery diagrams are in
[`docs/seeds.md`](docs/seeds.md#step-3--interaction-patterns).

### Order statuses

```
PENDING_PAYMENT → CONFIRMED → PREPARING → READY_FOR_PICKUP
                → OUT_FOR_DELIVERY → DELIVERED

                ↘ CANCELLED          (customer, or compensation)
                ↘ PAYMENT_FAILED     (declined payment)
```

---

## Databases

One PostgreSQL container, **five logical databases with five separate
logins**, plus one SQLite file owned by the notification service. Unit 2's
rule exactly: services may share a physical installation, never a logical
table space.

```
postgres (one container)
├── user_db          owner: user_svc
├── restaurant_db    owner: restaurant_svc
├── order_db         owner: order_svc
├── payment_db       owner: payment_svc
└── delivery_db      owner: delivery_svc

notification-service
└── /app/data/notification.db   (SQLite, named volume)
```

| Database | Tables |
|---|---|
| `user_db` | `users`, `addresses` |
| `restaurant_db` | `restaurants`, `categories`, `menu_items` |
| `order_db` | `orders`, `order_items`, `order_status_history`, `saga_log`, `processed_events` |
| `payment_db` | `payments`, `processed_events` |
| `delivery_db` | `delivery_partners`, `deliveries`, `processed_events` |
| `notification.db` | `notifications`, `processed_events` |

Conventions: UUID primary keys; `NUMERIC(10,2)` for money, never a float;
`TIMESTAMPTZ` timestamps; foreign keys **only inside** a service's own
database; external ids (`customer_id`, `restaurant_id`, `menu_item_id`) with
no constraint, because a constraint across a boundary would make two
services deploy together; `CHECK` constraints on every status column.

Full column-level schemas are in
[`docs/architecture.md`](docs/architecture.md#schemas).

The boundary is enforced, not merely documented — this is refused:

```bash
docker compose exec postgres psql -U order_svc -d restaurant_db
```

---

## API summary

Everything the browser uses goes through the gateway at
`http://localhost:8000/api`. Each service's own Swagger page lists its
endpoints with examples; this is the shape.

### Gateway's own endpoints

| Endpoint | Purpose |
|---|---|
| `POST /api/checkout` | **Orchestration.** Creates the order, then starts the payment |
| `GET /api/system/dashboard` | **Composition.** Five services in parallel, merged, admin only |
| `GET /api/system/health` | Live readiness of all six services, for the Service Monitor |
| `GET /api/system/architecture` | The system's own description of its wiring |
| `GET /ping`, `GET /health` | Liveness and readiness |

### Routed through the gateway

| Prefix | Service |
|---|---|
| `/api/auth/*`, `/api/users/*` | User |
| `/api/restaurants/*`, `/api/categories/*`, `/api/menu-items/*` | Restaurant |
| `/api/orders/*` | Order |
| `/api/payments/*` | Payment |
| `/api/deliveries/*`, `/api/delivery-partners/*` | Delivery |
| `/api/notifications/*` | Notification |

### User service — `:8001`

| Endpoint | Purpose |
|---|---|
| `POST /auth/register` | Register a customer account |
| `POST /auth/login` | Log in, receive a JWT |
| `GET /auth/me` | Who this token belongs to |
| `GET`, `PATCH /users/me` | Read and update a profile |
| `GET`, `POST /users/me/addresses` | List and save addresses |
| `PATCH`, `DELETE /users/me/addresses/{id}` | Edit and remove an address |
| `GET /users/admin/stats`, `/users/admin/all` | Customer counts and accounts *(admin)* |

### Restaurant service — `:8002`

| Endpoint | Purpose |
|---|---|
| `GET /categories` | Food categories |
| `GET /restaurants` | List, with `search`, `cuisine`, `category`, `sort` |
| `GET /restaurants/featured` | Bestselling dishes for the home page |
| `GET /restaurants/{id}` | Details plus the menu grouped by category |
| `GET /restaurants/{id}/menu` | Just the menu |
| `GET /menu-items/search?q=` | Search dishes across every restaurant |
| **`POST /restaurants/{id}/validate`** | **The data delegate.** Authoritative prices for a basket |
| `GET /restaurants/admin/stats` | Catalogue counts *(admin)* |
| `POST`, `PATCH`, `DELETE /restaurants/admin/…` | Restaurant management *(admin)* |
| `POST`, `PATCH`, `DELETE /restaurants/admin/…/menu-items/…` | Menu management *(admin)* |
| `PATCH /restaurants/admin/menu-items/{id}/availability` | In or out of stock *(admin)* |

### Order service — `:8003`

| Endpoint | Purpose |
|---|---|
| `POST /orders` | Place an order |
| `GET /orders` | My orders, newest first |
| `GET /orders/{id}` | One order with its full status history |
| `POST /orders/{id}/cancel` | Cancel an eligible order |
| `GET /orders/{id}/saga` | The saga routing slip |
| `GET /orders/admin/stats`, `/orders/admin/all` | Counts, value, every order *(admin)* |
| `PATCH /orders/admin/{id}/status` | Advance the kitchen status *(admin)* |

### Payment service — `:8004`

| Endpoint | Purpose |
|---|---|
| `POST /payments` | Process a payment (simulated) |
| `GET /payments` | My payment history |
| `GET /payments/order/{order_id}` | Payments for one order |
| `GET /payments/{id}` | One payment |
| `GET /payments/admin/stats`, `/payments/admin/all` | Revenue and outcomes *(admin)* |

### Delivery service — `:8005`

| Endpoint | Purpose |
|---|---|
| `GET /delivery-partners` | The fleet, with current load *(admin)* |
| `GET /deliveries` | Every delivery, filterable *(admin)* |
| `GET /deliveries/order/{order_id}` | The delivery for one order |
| `GET /deliveries/admin/stats` | Fleet and load *(admin)* |
| `PATCH /deliveries/{id}/status` | Advance a delivery *(admin)* |

### Notification service — `:8006`

| Endpoint | Purpose |
|---|---|
| `GET /notifications` | My feed, with an unread count |
| `GET /notifications/unread-count` | Just the badge number |
| `PATCH /notifications/{id}/read` | Mark one read |
| `POST /notifications/read-all` | Mark everything read |
| `GET /notifications/admin/consumer-stats` | Queue and projection counters *(admin)* |

---

## Running it

### Prerequisites

Docker, Docker Compose and `make`. Nothing else — no Python, Node,
PostgreSQL or RabbitMQ on the host.

```bash
docker --version
docker compose version
```

### Method 1 — Docker Compose (recommended)

```bash
git clone <this-repository>
cd bitebasket
cp .env.example .env
docker compose up --build
```

Or, equivalently:

```bash
make start      # creates .env if missing, builds and starts everything
make urls       # prints every local URL
make health     # all six readiness probes, through the gateway
```

A cold start takes about 60 to 90 seconds: images build, PostgreSQL
initialises five databases, RabbitMQ comes up, then each service runs its
migrations and seeds its sample data.

Open **<http://localhost:5173>**.

### Method 2 — manual, service by service

Useful for debugging one service with a debugger attached.

```bash
# 1. infrastructure only
docker compose up -d postgres rabbitmq

# 2. one service, on the host
cd services/order-service
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env            # points at localhost, not container names
uvicorn app.main:app --reload --port 8003

# 3. the frontend
cd frontend
npm install
npm run dev
```

Each service has a `make dev` target that runs exactly that last command.

### Local URLs

| What | Where |
|---|---|
| **Frontend** | <http://localhost:5173> |
| **API Gateway** | <http://localhost:8000/docs> |
| User service | <http://localhost:8001/docs> |
| Restaurant service | <http://localhost:8002/docs> |
| Order service | <http://localhost:8003/docs> |
| Payment service | <http://localhost:8004/docs> |
| Delivery service | <http://localhost:8005/docs> |
| Notification service | <http://localhost:8006/docs> |
| RabbitMQ management | <http://localhost:15672> — `bitebasket` / `bitebasket` |

### Make targets

```
make start            start everything
make stop             stop, keeping the data
make clean            stop and delete the volumes (wipes the databases)
make rebuild          no-cache rebuild (immutable infrastructure: replace, never patch)
make logs             tail all logs, or one: make logs S=order-service
make ps               container status
make exec S=…         shell into a service
make health           every readiness probe, via the gateway
make urls             print all local URLs
make test             the whole test suite
make tests-unit       unit tests only (nothing needs to be running)
make tests-at         acceptance tests against the live system
make lint             lint every service and the frontend
make migrate          apply pending migrations for every service
make add-migration    scaffold one: make add-migration SERVICE=order-service NAME=add_coupon
make seed             re-run sample data seeding
make demo-isolation   the fault-isolation walkthrough
make help             this list
```

---

## Demo credentials

Created by the user service's seed. The sign-in page has one-click buttons
that fill them in, so nothing needs copying.

| Role | Email | Password |
|---|---|---|
| **Administrator** | `admin@bitebasket.in` | `admin123` |
| Customer | `ananya@bitebasket.in` | `bitebasket` |
| Customer | `rahul@bitebasket.in` | `bitebasket` |
| Customer | `meera@bitebasket.in` | `bitebasket` |

New registrations are always customers; the role is not a field on the
request, so the administrator account cannot be created from the form.

### Sample data

Seeded on first start and idempotent, so restarting never duplicates it.

- 11 fictional Bengaluru restaurants, 66 menu items, 9 food categories
- 5 delivery partners
- 4 accounts (1 administrator, 3 customers) with 4 saved addresses
- 5 sample orders, covering delivered, out-for-delivery, preparing and
  cancelled, with matching payments and deliveries

Restaurants and dishes are illustrated with original flat SVG drawings that
ship inside the bundle, so there are no external image requests and nothing
to fail to load. Dropping photographs into `frontend/public/images/food/`
and flipping one constant in `FoodArt.tsx` switches to photography.

---

## Things worth demonstrating

Five minutes that touches most of the syllabus.

### 1. The saga compensating a failed payment

Place an order and choose **Force failure** on the checkout page. The order
reaches `PAYMENT_FAILED` on its own, a moment after the response. Open the
**Saga routing slip** on the tracking page: `create_order` has flipped to
`COMPENSATED`, with a timestamp.

*Unit 2: sagas, compensating actions, eventual consistency.*

### 2. Choreography by events

Place another order with **Force success**. Without reloading, the status
moves to `CONFIRMED` and a delivery partner's name and ETA appear. The
gateway never called the delivery service — it reacted to `order.confirmed`.

Watch it in RabbitMQ: **Exchanges → bitebasket.events → Bindings** is the
system's wiring as the broker sees it.

*Unit 1: APIs orchestrate, microservices do not call each other. Unit 2:
asynchronous integration.*

### 3. Fault isolation

```bash
docker compose stop notification-service
```

The Service Monitor row goes red. Place two or three orders in the customer
site — all of them work, confirm, and get delivery partners. The bell menu
says notifications are unavailable; nothing else changes.

```bash
docker compose start notification-service
```

The durable queue drains and every missed notification appears.
`make demo-isolation` walks through it.

*Unit 2: independent deployability, fault isolation, durable queues.*

### 4. The data boundary is real

```bash
docker compose exec postgres psql -U order_svc -d restaurant_db
```

Refused. Five services share one PostgreSQL container and none of them can
read another's database. The notification service is not even in that
container — it owns a SQLite file.

*Unit 2: microservices embed their data; share a physical installation,
never a logical table space.*

### 5. Authorisation is not the gateway's job alone

```bash
curl http://localhost:8003/orders/admin/all
```

`401`, not a list of every order — even though that bypasses the gateway
entirely. Each service verifies the JWT and the role itself.

*Unit 4: defence in depth.* [ADR-0012](docs/adr/0012-verify-the-jwt-in-every-service.md)

### 6. Liveness versus readiness

```bash
curl localhost:8003/ping      # {"status":"pass"} — touches no dependency
curl localhost:8003/health    # also reports the database, and whether the answer was cached
```

Call `/health` twice and compare `checks.database.cached`. The result is
cached for 10 seconds so probing does not become load on the database.

*Unit 4, Chapter 9: the probe distinction, and `minCacheMs`.*

---

## Testing

```bash
make test          # everything, in a container
make tests-unit    # 78 unit tests; nothing needs to be running
make tests-at      # 14 acceptance tests against the live system
make lint          # ruff on the services, eslint on the frontend
```

### Unit tests — no database, no broker, no running services

They exercise the real service modules rather than copies:

- **`test_gateway_routing.py`** — every path prefix resolves to exactly one
  service; public and protected endpoints are classified correctly; ports
  are distinct
- **`test_order_pricing.py`** — rupee arithmetic is exact, not floating
  point, and rounds to paise
- **`test_saga_definition.py`** — every saga step has a compensating action
  except the read-only one, and harder-to-compensate steps come later
- **`test_event_contracts.py`** — **cross-service**: no service subscribes
  to an event nobody publishes, no two services share a queue, no service
  subscribes to its own events, and the notification service publishes
  nothing
- **`test_migration_runner.py`** — the SQL splitter handles semicolons
  inside comments and string literals; every shipped migration parses; every
  consumer has a `processed_events` table; and **no migration has a foreign
  key to a table it does not own**
- **`test_gateway_behaviour.py`** — with every downstream service
  unreachable: a dead service becomes a 503 naming it, a slow one a 504, an
  unknown prefix a 404, an expired token a 401, and the dashboard degrades
  to a partial view rather than failing

### Acceptance tests — against a running system

```bash
make start && sleep 60 && make tests-at
```

Each maps to a claim about the architecture: every service reports ready and
owns a distinct store; browsing needs no account but ordering does; a
customer cannot reach admin endpoints *even bypassing the gateway*; a
successful checkout confirms through events and gains a delivery partner;
prices come from the catalogue and not the client; cash on delivery confirms
without being paid; a failed payment compensates the saga; cancelling
refunds the payment; confirming produces notifications; the dashboard
composes five services; every request is traceable.

The CI pipeline runs all of this, including bringing the whole system up
inside the runner.

---

## Project structure

```
bitebasket/
├── docker-compose.yml           nine containers: the whole environment, declared
├── Makefile                     the umbrella project's standard targets
├── .env.example                 every tunable value, in one place
├── ruff.toml                    lint and format configuration for all services
│
├── frontend/
│   ├── src/
│   │   ├── components/          FoodArt, Navbar, RestaurantCard, DishCard,
│   │   │                        StatusTimeline, NotificationBell, ui primitives
│   │   ├── pages/               Home, Restaurants, RestaurantDetail, Cart,
│   │   │   └── admin/           Checkout, OrderTracking, MyOrders, Profile,
│   │   │                        Login, Register · admin: Dashboard,
│   │   │                        AdminRestaurants, AdminMenu, AdminOrders,
│   │   │                        AdminDelivery, ServiceMonitor
│   │   ├── layouts/             CustomerLayout, AdminLayout
│   │   ├── hooks/               TanStack Query hooks, one file per domain
│   │   ├── store/               Zustand: auth, cart
│   │   ├── lib/                 api client, formatters
│   │   └── types/               the API contracts, in TypeScript
│   ├── tailwind.config.js       the design system: palette, shadows, radii
│   └── Dockerfile               multistage: development and production targets
│
├── services/
│   ├── api-gateway/             routing, auth, logging, orchestration, monitoring
│   ├── user-service/
│   ├── restaurant-service/
│   ├── order-service/
│   ├── payment-service/
│   ├── delivery-service/
│   └── notification-service/
│       └── (each service)
│           ├── app/
│           │   ├── main.py          the FastAPI application
│           │   ├── config.py        twelve-factor configuration
│           │   ├── database.py      this service's engine, and only this one
│           │   ├── models.py        SQLAlchemy models
│           │   ├── schemas.py       Pydantic contracts → OpenAPI
│           │   ├── routers/         endpoints, grouped by concern
│           │   ├── service.py       business logic, out of the routers
│           │   ├── consumers.py     event handlers (consuming services)
│           │   ├── events.py        publish, consume, idempotency
│           │   ├── auth.py          JWT verification and role checks
│           │   ├── health.py        liveness and readiness probes
│           │   ├── migrate.py       the dated-SQL migration runner
│           │   └── seed.py          idempotent sample data
│           ├── migrations/          dated, ordered .sql files
│           ├── requirements.txt     this service's own dependencies
│           ├── Dockerfile           multistage build
│           └── Makefile             run this service on its own
│
├── infrastructure/
│   ├── postgres/init.sql        five databases, five logins
│   └── rabbitmq/README.md       what gets declared, and why durability matters
│
├── tests/
│   ├── unit/                    78 tests, nothing running required
│   └── acceptance/              14 tests against the live system
│
├── docs/
│   ├── syllabus-mapping.md      ← every syllabus concept → the file that implements it
│   ├── architecture.md          diagrams, patterns, schemas, limitations
│   ├── seeds.md                 the SEED(S) process, with sequence diagrams
│   ├── event-storming.md        the session that produced the boundaries
│   ├── deployment-path.md       what would change to deploy this
│   └── adr/                     twelve architecture decision records
│
└── .github/workflows/ci.yml     lint → typecheck → build → end-to-end
```

---

## Troubleshooting

**Port already in use.** Something else is on 5432, 5672, 8000–8006, 15672
or 5173. Either stop it, or change the published port in `.env` (for
PostgreSQL and RabbitMQ) or in `docker-compose.yml`.

```bash
docker compose down            # a previous run of this project
lsof -i :8000                  # what is holding the port (macOS, Linux)
```

**A service restarts in a loop.** Almost always the database was not ready.
Each service waits up to 60 seconds and then gives up. Check with
`make logs S=order-service`. On a slow first run, `docker compose restart
order-service` is enough.

**The frontend loads but every request fails.** The gateway is not up, or
`VITE_API_URL` is wrong. Check `curl localhost:8000/ping`, then the browser
console for the address it is actually calling. The variable is read at
build time, so changing it needs `docker compose up --build frontend`.

**"Cannot reach BiteBasket. Is the API gateway running on port 8000?"** That
is the frontend's own message for a failed connection. `make health` will
say which service is missing.

**Notifications never appear.** Check that the notification service is
running (`make ps`) and that it has consumed anything
(`GET /api/notifications/admin/consumer-stats` as an administrator). If
`events_processed` is 0, look at RabbitMQ: if
`notification-service.events` has messages ready but none delivered, the
consumer is not connected — `make logs S=notification-service` will show the
reconnection attempts.

**An order stays `PENDING_PAYMENT`.** The order service did not receive
`payment.completed`. Either the order service is down, or RabbitMQ is. Both
show on the Service Monitor page. The event is durable, so the order will
confirm once the service is back.

**An order confirms but gets no delivery partner.** The delivery service is
down, or every partner is inactive. `order.confirmed` waits in
`delivery-service.events` and is applied on restart.

**`make demo-isolation` shows no backlog.** A durable queue only exists once
the service that declares it has started at least once. Run `make start`,
let everything come up, *then* stop the notification service.

**Payments keep failing.** That is the simulation: `PAYMENT_SUCCESS_RATE`
defaults to 0.85. Use **Force success** on the checkout page, or set
`PAYMENT_SUCCESS_RATE=1` in `.env` and restart the payment service.

**A migration failed.** Each migration runs in its own transaction, so
nothing is half applied. Read the error in that service's logs, fix the
`.sql` file and restart the service. To start from scratch:
`make clean && make start` — this deletes all data.

**Everything is confusing and a clean start is wanted.**

```bash
make clean      # removes containers and volumes
make rebuild    # rebuilds every image without cache
make start
```

**Docker runs out of memory.** Nine containers need roughly 2.5 GB. In
Docker Desktop, raise the memory limit under Settings → Resources.

---

## Documentation

| Document | What is in it |
|---|---|
| **[`docs/syllabus-mapping.md`](docs/syllabus-mapping.md)** | **Every concept from Units 1 to 4, mapped to the file that implements it — including what is deliberately not used, and why** |
| [`docs/architecture.md`](docs/architecture.md) | Why microservices, team topology, context map, database-per-service, the gateway pattern, communication, the saga, loose coupling, independent deployment, fault isolation, eventual consistency, security, limitations, future improvements |
| [`docs/seeds.md`](docs/seeds.md) | The SEED(S) process: actors, 17 job stories, three sequence diagrams, actions and queries, OpenAPI, the feedback that changed the design |
| [`docs/event-storming.md`](docs/event-storming.md) | The session that produced the service boundaries: 34 domain events, 14 commands, 6 aggregates, hotspots, competitive analysis, where the next split would be |
| [`docs/deployment-path.md`](docs/deployment-path.md) | What Terraform, EKS and Argo CD would own, and what each local component maps onto |
| [`docs/adr/`](docs/adr/) | Twelve architecture decision records in LADR format |
| [`infrastructure/rabbitmq/README.md`](infrastructure/rabbitmq/README.md) | What gets declared on the broker, and why durability is the whole trick |
| [`.github/workflows/README.md`](.github/workflows/README.md) | Why there is no deploy job, and what the secrets would be |

---

## A note on scope

This is an academic project, intended for local development and
demonstration. It is not deployed anywhere and is not production-ready, and
[`docs/architecture.md`](docs/architecture.md#limitations) lists twelve
specific reasons why — the absence of a transactional outbox being the most
significant.

Restaurants, dishes, prices, delivery partners and payments are fictional.
No real payment gateway is contacted and no card, UPI or bank details are
ever requested or stored.
