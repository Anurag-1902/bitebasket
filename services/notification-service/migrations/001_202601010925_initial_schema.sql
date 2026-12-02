-- migration: initial notification schema
-- service:   notification-service
-- bounded context: Notification
--
-- Note the SQL dialect: this is SQLite, not PostgreSQL. This service keeps
-- its data in a file it owns, with no database server at all.
--
-- That is not a shortcut, it is the point. Unit 2 says microservices embed
-- their data and may share a physical installation, but must never share a
-- logical table space. Putting one service on a different engine proves the
-- boundary is real: there is no table here that another service could join
-- to even if it wanted to. It also satisfies the heterogeneous-workspace
-- guideline from Unit 4 - the system runs two data stores, not one.
--
-- The whole table is a read model. Every row is derived from an event that
-- another service published; nothing here is a source of truth, so if the
-- file were deleted it could be rebuilt by replaying the exchange.

CREATE TABLE IF NOT EXISTS notifications (
    id            TEXT PRIMARY KEY,
    customer_id   TEXT NOT NULL,
    order_id      TEXT,
    order_number  TEXT NOT NULL DEFAULT '',
    category      TEXT NOT NULL,
    title         TEXT NOT NULL,
    body          TEXT NOT NULL,
    is_read       INTEGER NOT NULL DEFAULT 0,
    created_at    TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_notifications_customer
    ON notifications (customer_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_notifications_unread
    ON notifications (customer_id, is_read);

CREATE TABLE IF NOT EXISTS processed_events (
    event_id      TEXT PRIMARY KEY,
    event_type    TEXT NOT NULL,
    processed_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
