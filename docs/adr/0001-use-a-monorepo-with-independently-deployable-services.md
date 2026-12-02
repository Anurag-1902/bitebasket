# ADR-0001: Use a monorepo with independently deployable services

## Status

Accepted.

## Context

Unit 3 records the book's decision to use **one code repository per
environment**, and Unit 4 introduces the **umbrella project** with **faux
git submodules** so that several independently held services can be run
together with one command.

This project has one developer, one environment and a fixed submission
deadline. Seven repositories would mean seven sets of history to clone,
seven pull requests for a change that crosses a contract, and an evaluator
cloning seven URLs before seeing anything run.

The real requirement is not "one repository" or "many repositories". It is
that each service must be **independently deployable** — Unit 2's term —
and that the whole system must come up with one command.

## Decision

A single repository, with each service in its own directory under
`services/`, owning its own `Dockerfile`, `requirements.txt`,
`.env.example`, `Makefile` and `migrations/`.

The repository root is the umbrella project: `make start` brings the whole
system up, and `cd services/order-service && make start` brings up that one
service plus only the infrastructure it needs.

## Consequences

Independent deployability is preserved and is testable: no service imports
another, no service reads another's database, and each image builds from
its own directory with its own dependency list. `docker compose build
order-service` touches nothing else.

What is given up is the enforcement that separate repositories provide. In
a monorepo, nothing physically stops a developer from importing across a
service boundary; only review and the directory layout discourage it. This
project compensates with tests — `tests/unit/test_event_contracts.py` and
`test_no_migration_references_another_services_table` fail if a boundary is
crossed — but on a real team with real deadlines, separate repositories
would be the safer choice.

Faux git submodules are therefore not used. They solve the problem of
working across several repositories, and there is only one.
