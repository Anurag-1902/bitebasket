# ADR-0002: One team owns one service for its lifetime

## Status

Accepted. Notional, as this is a single-developer project.

## Decision

Each of the six business services is owned by one stream-aligned team of
five to eight people, which designs, builds, tests, deploys and operates
it — "you build it, you run it". The API Gateway is a platform offering,
consumed by the frontend team as X-as-a-Service. A three-person enabling
team owns the cross-cutting decisions recorded in these ADRs.

The allocation is written down in
[`../architecture.md`](../architecture.md#team-topology).

## Context

Unit 2 is built on Conway's Law: the structure of a system copies the
communication structure of the organisation that builds it. The book's
advice is the inverse Conway manoeuvre — design the team structure first,
then let the architecture follow.

A one-person project cannot do this literally. It can still be honest about
it: either the service boundaries are ones that *would* let separate teams
work without coordinating, or they are not, and the design has failed on
the book's own terms.

## Consequences

Writing the allocation down turned out to change a decision. The first
sketch had a single "orders and payments" service. Splitting it was
justified by this record rather than by taste: a payments team needs to
change a gateway integration without a release from whoever owns the
ordering flow, and vice versa.

The honest limitation is that no coordination cost was ever actually paid
here, so the boundaries are an argument rather than evidence. The claim
that should be made in an evaluation is "these boundaries would allow
independent teams", not "these boundaries were proven by independent
teams".
