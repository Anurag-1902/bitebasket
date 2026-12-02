# RabbitMQ

No configuration file is needed. The exchange and the queues are declared
by the services themselves, at startup, and declaring something that
already exists is a no-op in AMQP.

## What gets declared

| Object | Type | Durable | Declared by |
|---|---|---|---|
| `bitebasket.events` | topic exchange | yes | every publisher and consumer |
| `order-service.events` | queue | yes | order service |
| `payment-service.events` | queue | yes | payment service |
| `delivery-service.events` | queue | yes | delivery service |
| `notification-service.events` | queue | yes | notification service |

Durability is the point. A durable queue bound to a durable exchange, fed
with persistent messages, keeps its backlog while a consumer is stopped —
which is what makes the fault-isolation demonstration in the README work.

One caveat worth knowing before the demo: a queue only exists once the
service that declares it has started at least once. Run `make start`, let
everything come up, and only then stop the notification service.

## Management console

<http://localhost:15672> — username `bitebasket`, password `bitebasket`.

Useful tabs during an evaluation:

- **Exchanges → bitebasket.events → Bindings** shows which service listens
  for which event, which is the system's wiring diagram as the broker sees it.
- **Queues** shows `Ready` counts. Stop the notification service, place an
  order, and watch `notification-service.events` climb while every other
  queue stays at zero.
