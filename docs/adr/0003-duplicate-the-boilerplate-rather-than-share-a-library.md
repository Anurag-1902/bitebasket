# ADR-0003: Duplicate the boilerplate rather than share a library

## Status

Accepted.

## Context

Seven services each need configuration loading, a database session, JWT
verification, RabbitMQ publish and consume helpers, health probes and a
migration runner. The files are near-identical. Every instinct says to
extract a `bitebasket-common` package.

Unit 2 names this pattern: a **shared kernel**, where two contexts overlap
on a subset of each other's domain. The book's verdict is blunt — it is
"problematic for microservices because it requires high coordination".

The failure mode is concrete. If `events.py` lived in a shared package and
the order service needed a change to the publish signature, every other
service would need its pinned version bumped, rebuilt and redeployed
together. That is exactly the coordinated redeployment microservices exist
to avoid.

## Decision

The boilerplate is duplicated into each service. The files were generated
from one template, and from that moment each service owns its copy and may
change it without consulting anybody.

## Consequences

The cost is real and should be admitted: a bug fixed in one copy of
`events.py` is not fixed in the other five. During this project, the
migration runner's statement splitter was fixed once and then applied to
all six copies by hand. A shared library would have made that one change.

What it buys is that any service can change its own copy freely. The
notification service's `config.py` has no PostgreSQL defaults because it
does not use PostgreSQL; its `requirements.txt` has no `psycopg` at all.
That divergence is a feature, and a shared package would have had to
accommodate both engines.

The threshold for revisiting this: if the boilerplate grew past roughly a
thousand lines, or if the same fix had to be applied by hand more than two
or three times, a versioned internal package — with each service free to
upgrade on its own schedule, which is the part that makes it safe — would
become the better trade.

An **anti-corruption layer** is not used either, for a simpler reason:
there is no legacy vocabulary to translate. All six bounded contexts were
designed together in one event-storming session, so no context is
inheriting a language it did not choose.
