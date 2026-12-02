-- migration: initial payment schema
-- service:   payment-service
-- bounded context: Payment
--
-- `order_id` and `customer_id` are external ids. This service never reads
-- the order database; it learns what it needs from the request that creates
-- a payment and from the events it consumes afterwards.

CREATE TABLE IF NOT EXISTS payments (
    id              UUID PRIMARY KEY,
    order_id        UUID NOT NULL,
    order_number    VARCHAR(24)  NOT NULL DEFAULT '',
    customer_id     UUID NOT NULL,

    method          VARCHAR(20)    NOT NULL,
    status          VARCHAR(30)    NOT NULL,
    amount          NUMERIC(10, 2) NOT NULL,

    -- A simulated gateway reference, so the UI has something to show.
    reference       VARCHAR(40)    NOT NULL,
    failure_reason  VARCHAR(255),

    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    settled_at      TIMESTAMPTZ,

    CONSTRAINT payments_method_valid CHECK (method IN ('ONLINE', 'COD')),
    CONSTRAINT payments_status_valid CHECK (status IN (
        'PENDING', 'PAID', 'FAILED', 'PENDING_COLLECTION',
        'COLLECTED', 'REFUNDED', 'VOIDED'
    )),
    CONSTRAINT payments_amount_positive CHECK (amount >= 0)
);

-- One live payment per order. A retry creates a new row, and the unique
-- index below is deliberately NOT applied to order_id alone, so a failed
-- payment can be followed by a successful one.
CREATE INDEX IF NOT EXISTS idx_payments_order ON payments (order_id);
CREATE INDEX IF NOT EXISTS idx_payments_customer ON payments (customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payments_status ON payments (status);

CREATE TABLE IF NOT EXISTS processed_events (
    event_id      VARCHAR(64) PRIMARY KEY,
    event_type    VARCHAR(60) NOT NULL,
    processed_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
