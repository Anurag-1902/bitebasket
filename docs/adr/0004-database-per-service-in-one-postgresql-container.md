# ADR-0004: Database per service, inside one PostgreSQL container

## Status

Accepted.

## Context

Unit 2 states the rule and then immediately qualifies it. The rule:
microservices must embed their data, and data sharing is prohibited. The
qualification: "microservices can and should share physical database
clusters. As long as services never share the same logical table space and
never modify the same data, sharing physical installations is OK.
Independence is about not crossing the streams, not about deploying
separate database clusters per service."

Six PostgreSQL containers on a laptop would cost roughly 600 MB of memory
and about a minute of cold start, and would demonstrate nothing the book
asks for.

## Decision

One PostgreSQL container, with five logical databases and **five separate
logins**, created by `infrastructure/postgres/init.sql`. Each database is
owned by the service's own role. The notification service does not appear
there at all: it owns a SQLite file (see ADR-0011).

## Consequences

The boundary is enforced by the database, not by convention. This fails:

```
docker compose exec postgres psql -U order_svc -d restaurant_db
```

That is a better demonstration than six containers would have been,
because it shows an attempted violation being refused rather than merely
made inconvenient.

Within a service's own database, foreign keys are used normally —
`addresses` references `users`, `order_items` references `orders`. Across a
boundary there are none: `orders.customer_id` and `orders.restaurant_id`
are plain UUID columns with no constraint, because a constraint would make
the two services deploy together. A test asserts this
(`test_no_migration_references_another_services_table`).

The honest limitation: one container is one failure domain. If PostgreSQL
stops, five of six services lose their database at once, which a real
deployment would avoid by putting each database on its own managed
instance. The services are written so that this change is configuration
only — each reads its own `DATABASE_URL` — so nothing in the code would
need to change.
