# Event storming

Unit 2's key decision: use Event Storming rather than formal Domain-Driven
Design to find the main aggregates and the edges of the bounded contexts.
Brandolini's process gets there in hours instead of the weeks that full DDD
costs, which is the right trade for a project this size.

This is the write-up of the session. Run alone rather than with the broad
group of product, design and business stakeholders the book asks for, which
is the main limitation of what follows and is noted again at the end.

---

## Phase 1 — Domain events

Everyone writes key domain events on orange notes, one per note, **verb in
the past tense**, placed along a timeline, with no coordination. The book
aims for at least a hundred; a one-person session on a single-vendor food
delivery domain produced thirty-four, which is the honest number.

In rough timeline order:

**Browsing**
`Catalogue was browsed` · `Category was selected` · `Dish was searched for`
· `Restaurant was opened` · `Menu was viewed`

**Basket**
`Dish was added to basket` · `Basket quantity was changed` ·
`Dish was removed from basket` · `Basket was emptied` ·
`Basket was replaced with another restaurant's`

**Account**
`Account was registered` · `Customer signed in` · `Address was saved` ·
`Default address was changed` · `Profile was updated`

**Ordering**
`Basket was validated` · `Order was placed` · `Order was priced` ·
`Order was confirmed` · `Order was cancelled`

**Payment**
`Payment was attempted` · `Payment was completed` · `Payment was declined`
· `Cash was accepted for later collection` · `Cash was collected` ·
`Payment was refunded`

**Kitchen**
`Order preparation was started` · `Order was marked ready for pickup` ·
`Dish was marked unavailable` · `Dish was marked available again`

**Delivery**
`Delivery partner was assigned` · `Order was picked up` ·
`Order went out for delivery` · `Order was delivered` ·
`Delivery partner was released`

**Notification**
`Customer was notified` · `Notification was read`

---

## Phase 2 — Enforcing the timeline

Duplicates removed, order fixed, confusions parked as hotspots (purple
notes) rather than resolved on the spot.

Two merges happened here. `Order was priced` turned out not to be a separate
event — pricing is part of placing an order and never happens on its own, so
it folded into `Order was placed`. And `Basket was validated` is not a
domain event at all: it is a query that happens during placement, which is
why the final system has no `basket.validated` message.

### Hotspots

| Hotspot | Resolution |
|---|---|
| Can a basket hold dishes from two restaurants? | No. One restaurant per basket, enforced in the cart store and again by the catalogue's validate endpoint, which rejects an item belonging to another restaurant. |
| When is a cash-on-delivery order "paid"? | Never at order time. It is confirmed while the money is owed (`PENDING_COLLECTION`) and becomes `COLLECTED` when the payment service consumes `order.delivered`. |
| Who owns the price in an order: the catalogue or the order? | Both, at different times. The catalogue owns the current price; the order stores a **snapshot** of the price the customer agreed to. A later price change must not alter order history. |
| What happens if a rider is assigned and the customer then cancels? | The delivery service consumes `order.cancelled` and releases the rider. This is the saga step that is hardest to compensate, which is why it is placed last in the routing slip. |

---

## Phase 3 — Reverse narrative and commands

Walking the timeline backwards to find the commands (blue notes) that caused
each event. Some are one-to-one; some trigger several events.

| Command | Events it causes |
|---|---|
| Register an account | `Account was registered` |
| Sign in | `Customer signed in` |
| Save an address | `Address was saved`, sometimes `Default address was changed` |
| Add a dish to the basket | `Dish was added to basket`, sometimes `Basket was replaced…` |
| Place an order | `Order was placed` → `Payment was attempted` → `Payment was completed` **or** `Payment was declined` → `Order was confirmed` **or** `Order was cancelled` → `Delivery partner was assigned` → `Customer was notified` |
| Pay for an order | `Payment was attempted`, then completed or declined |
| Accept cash on delivery | `Cash was accepted for later collection`, `Order was confirmed` |
| Cancel an order | `Order was cancelled`, `Payment was refunded`, `Delivery partner was released`, `Customer was notified` |
| Start preparation | `Order preparation was started` |
| Mark ready for pickup | `Order was marked ready for pickup` |
| Mark a dish unavailable | `Dish was marked unavailable` |
| Assign a delivery partner | `Delivery partner was assigned`, `Customer was notified` |
| Advance a delivery | `Order was picked up` / `went out for delivery` / `was delivered`, then `Cash was collected` for a cash order |
| Mark a notification read | `Notification was read` |
| Add or edit a restaurant | (catalogue changes; no cross-service event) |

**Place an order** causing nine events is the signal that it is a
distributed transaction, and therefore the thing that needs a saga rather
than a database transaction.

---

## Phase 4 — Aggregates and bounded contexts

Commands and events grouped around the aggregate they belong to. The
resulting clusters are the bounded contexts.

### Bounded contexts

| Context | Aggregate root | Inside the aggregate | Commands it accepts |
|---|---|---|---|
| **Identity and Addresses** | `User` | `Address` | register, sign in, update profile, save or remove an address |
| **Catalogue** | `Restaurant` | `MenuItem`, `Category` | add, edit or remove a restaurant; add, edit or remove a dish; set availability |
| **Ordering** | `Order` | `OrderItem`, `OrderStatusHistory`, `SagaStep` | place, cancel, advance the kitchen status |
| **Payment** | `Payment` | — | process, collect, refund or void |
| **Delivery** | `Delivery` and `DeliveryPartner` | — | assign, advance, release |
| **Notification** | `Notification` | — | mark read, mark all read |

Each context became one service. Six contexts, six services, plus the
gateway, which owns no context at all and no data.

### The aggregate rule, and where it shows up in the code

External consumers may only reference the **aggregate root**. That is why
there is no `GET /order-items/{id}` anywhere in the system: an order item
has no identity outside its order. The same reasoning gives
`OrderStatusHistory` and `SagaStep` no endpoints of their own — they are
reachable only through `GET /orders/{id}` and `GET /orders/{id}/saga`.

`DeliveryPartner` is the one aggregate root that is addressable without
being an order: `GET /delivery-partners` exists because a coordinator
manages the fleet as a thing in itself.

### Ubiquitous language, and where the same word changes meaning

The book's test for a context boundary is a word whose meaning changes.
Three do here, and each change is a boundary.

| Word | In Ordering | In Delivery | In Payment |
|---|---|---|---|
| **Order** | A basket with a lifecycle, items, a total and a history | An `order_id`, a pickup name and a drop address | An `order_id` and an amount owed |
| **Customer** | A name snapshot and an id | An id, to scope a tracking query | An id, to scope payment history |
| **Delivered** | A terminal order status | The rider's last status update | The trigger to collect cash |

The `Order` row in `order_db` has twenty-three columns. The `Delivery` row
that refers to the same real-world order has twelve, and only `order_id` is
common. Neither is incomplete: each holds what its own context needs, which
is the whole point of refusing a single unified model.

---

## Phase 5 — Competitive analysis

The book's last phase ranks contexts by difficulty and competitive edge, in
T-shirt sizes, with the guidance: large advantage and large effort → build
in-house; small advantage and large effort → buy; small advantage and small
effort → give to trainees.

For an academic project, "competitive edge" reads as "how much of the
project's purpose this carries".

| Context | Effort | Edge | Verdict |
|---|---|---|---|
| Ordering | L | L | **Build.** The saga, the status machine and the audit trail are where most of the syllabus lives. |
| Catalogue | M | M | **Build.** The data delegate pattern needs a real owner of real data. |
| Delivery | S | M | **Build.** Small, but it is the clearest example of a service driven entirely by events. |
| Payment | S | M | **Simulate.** The edge is in the saga's compensation, not in gateway integration — see [ADR-0006](adr/0006-simulate-payments-rather-than-integrate-a-gateway.md). |
| Notification | S | S | **Build anyway.** By this matrix it is the trainee task. It stays because it is the best fault-isolation demonstration in the system: it can be switched off mid-order and nothing breaks. |
| Identity | S | S | **Build, minimally.** Registration, login, JWTs, addresses. No OTP, no social login, no password reset — none of which would teach a microservices concept. |

The notification service is the interesting row: the matrix says it is low
value, and the project kept it for a reason the matrix cannot see. Worth
being able to say that out loud.

---

## Where the next split would be

Unit 2's Universal Sizing Formula: start with a few services, keep
splitting as the application grows, guided by the need to avoid
coordination — and being on the right trajectory matters far more than
getting the sizing perfect now. Early adopters like Netflix and SoundCloud
ended up with many services, but did not start that way.

Six is the starting point. Two splits are already visible, written down
rather than built:

1. **Catalogue → Catalogue + Search.** Search currently shares a database
   and a deployment with the menu management it queries. The moment search
   needs its own index — full-text, typo tolerance, ranking by
   popularity — it becomes a different workload with a different scaling
   profile, and it should be a separate service subscribing to catalogue
   changes. The trigger is a measurable one: when search query latency
   stops being dominated by network time.

2. **Ordering → Ordering + Kitchen.** `PREPARING` and `READY_FOR_PICKUP`
   are set by an administrator and belong to the restaurant's workflow, not
   to the customer's order. If restaurants ever got their own portal, a
   kitchen service would own those transitions and the ordering service
   would consume them as events. The trigger is organisational: the first
   time a kitchen-workflow change needs a release from whoever owns
   checkout.

Neither is built, because splitting before the coordination cost exists is
the mistake the formula warns about. It is easier to split a service later
than to merge several back together.

---

## Honest limitations of this session

- **One participant.** Event storming is a group process, and the book is
  explicit that broad participation — product, design, business, not just
  engineers — is critical. A solo session produces a consistent model and
  misses the disagreements that reveal the real boundaries.
- **Thirty-four events, not a hundred.** Partly because the domain is
  genuinely small, partly because one person runs out of perspectives.
- **No real domain expert.** No restaurant owner or delivery rider was
  consulted, so the model is a plausible outsider's view. The delivery
  context in particular is almost certainly naive: real dispatch involves
  batching, zones, shift patterns and rider acceptance, none of which
  appear here.
