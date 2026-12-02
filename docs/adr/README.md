# Architecture Decision Records

Unit 1 asks for key decisions to be logged, in Michael Nygard's
Lightweight Architectural Decision Record format: **Status**, **Context**,
**Decision**, **Consequences**. Plain Markdown, version-controlled
alongside the source, so a decision and the code it produced move together.

They are written in the past tense and they are not edited once accepted.
If a decision is reversed, a new record supersedes it and says so.

| # | Decision | Status |
|---|---|---|
| [0001](0001-use-a-monorepo-with-independently-deployable-services.md) | Use a monorepo with independently deployable services | Accepted |
| [0002](0002-one-team-owns-one-service.md) | One team owns one service for its lifetime | Accepted |
| [0003](0003-duplicate-the-boilerplate-rather-than-share-a-library.md) | Duplicate the boilerplate rather than share a library | Accepted |
| [0004](0004-database-per-service-in-one-postgresql-container.md) | Database per service, inside one PostgreSQL container | Accepted |
| [0005](0005-order-service-calls-the-catalogue-for-pricing.md) | The order service calls the catalogue for pricing | Accepted |
| [0006](0006-simulate-payments-rather-than-integrate-a-gateway.md) | Simulate payments rather than integrate a gateway | Accepted |
| [0007](0007-append-only-history-instead-of-event-sourcing.md) | An append-only history instead of event sourcing | Accepted |
| [0008](0008-no-cache-no-search-engine-no-service-mesh.md) | No cache, no search engine, no service mesh | Accepted |
| [0009](0009-compose-the-dashboard-at-the-gateway-instead-of-a-data-lake.md) | Compose the dashboard at the gateway instead of a data lake | Accepted |
| [0010](0010-publish-every-service-port-for-demonstration.md) | Publish every service port for demonstration | Accepted |
| [0011](0011-sqlite-for-the-notification-service.md) | SQLite for the notification service | Accepted |
| [0012](0012-verify-the-jwt-in-every-service.md) | Verify the JWT in every service, not only at the gateway | Accepted |
