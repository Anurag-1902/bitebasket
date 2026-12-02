# ADR-0011: SQLite for the notification service

## Status

Accepted.

## Context

Unit 4's third workspace guideline asks for a **heterogeneous-ready
workspace**: support more than one language and data store, and prove it by
actually using more than one — the "Rule of Twos" — while capping the whole
system at two or three stacks so it stays comprehensible.

The book demonstrates this by giving its two services different stores:
Redis for reservations, MySQL for flights. The choices are justified by fit
— Redis hashes with atomic `HSETNX` prevent double-booking; MySQL's JSON
column suits a seat map.

Making all six BiteBasket services use PostgreSQL would satisfy
database-per-service while leaving the boundary looking like a convention
rather than a fact.

## Decision

The notification service stores its data in a SQLite file at
`/app/data/notification.db`, on a named Docker volume. It has no PostgreSQL
credentials and no `psycopg` in its `requirements.txt`.

## Consequences

The data boundary becomes unarguable. There is no table in that store that
another service could join to even if someone wanted to, and no connection
string that would let it try. A sceptical question — "but they all share one
PostgreSQL container, so is the separation real?" — is answered by pointing
at a service that is not in that container at all.

The choice also fits the data, which matters more than the demonstration.
Notifications are an append-mostly, single-writer, single-reader,
per-customer list. No joins, no concurrent writers, no transactions
spanning tables. A file-based store handles that completely, and needs no
server process, no credentials and no init script.

It additionally makes the service's own code prove a point: the
notification service's migration file is SQLite DDL (`TEXT`, `INTEGER`,
`datetime('now')`) while every other service's is PostgreSQL DDL (`UUID`,
`TIMESTAMPTZ`, `now()`). The two dialects sitting side by side in one
repository is the heterogeneity, visible.

The limits are genuine. SQLite takes a write lock across the whole file, so
one writer at a time; it is on a single volume, so it does not survive the
node; and it cannot be scaled to several replicas of the service. All three
are acceptable precisely because this service is a rebuildable read model —
if the file were lost, replaying the exchange would reconstruct it — and
none of them would be acceptable for the order or payment data.

Stacks are capped at two data stores and two languages, as the book
advises, rather than adding a third to make a point.
