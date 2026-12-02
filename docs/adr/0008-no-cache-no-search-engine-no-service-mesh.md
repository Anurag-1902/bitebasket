# ADR-0008: No cache, no search engine, no service mesh

## Status

Accepted.

## Context

A food delivery system is the canonical example for Redis, Elasticsearch
and a service mesh, and the architecture diagrams in industry talks usually
include all three. The project brief excludes them. It is worth recording
why the exclusion is defensible rather than merely instructed.

## Decision

None of them are used.

- **No Redis.** The catalogue is eleven restaurants and sixty-six dishes.
  PostgreSQL answers every query on it in single-digit milliseconds, which
  the Service Monitor page shows live. A cache would add an invalidation
  problem — a dish marked out of stock must disappear immediately — in
  exchange for latency nobody can perceive.
- **No Elasticsearch.** Search is `ILIKE` against name, description,
  cuisine and area, with indexes on the columns that are filtered. For
  sixty-six rows this is correct and instant. Elasticsearch would introduce
  a second copy of the catalogue and a synchronisation job.
- **No service mesh.** A mesh provides mutual TLS, retries, circuit
  breaking and traces across many services. With seven services on one
  bridge network, the parts that matter are already present in a readable
  form: timeouts in the gateway's HTTP client, status-code mapping for
  downstream failures, and a request id propagated as `X-Request-Id`.

## Consequences

The system is smaller to explain and has fewer moving parts to fail during
a demonstration — which Unit 1 names as one of the three hard parts of
microservices.

The limits are real and should be stated plainly. Search will not scale: at
ten thousand dishes, `ILIKE '%term%'` cannot use an index and the query
becomes a full scan. The fix is not Elasticsearch first; it is PostgreSQL's
own full-text search with a GIN index, which would hold for a long time
before a separate engine earned its place.

Retries are absent by design. The gateway does not retry a failed
downstream call, because a blind retry on a non-idempotent endpoint can
duplicate an order. The idempotency that would make retries safe exists on
the event path (`processed_events`) but not on every HTTP endpoint, so
adding retries would need that work first.
