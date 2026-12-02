-- migration: initial ordering schema
-- service:   order-service
-- bounded context: Ordering
--
-- Note what is NOT here: no users table, no restaurants table, no
-- menu_items table. `customer_id`, `restaurant_id` and `menu_item_id` are
-- external ids owned by other services. There is deliberately no foreign
-- key to them, because a foreign key across a service boundary would make
-- the two services deploy together.
--
-- Money is stored as NUMERIC(10,2) rather than a float, so that rupee
-- arithmetic is exact.

CREATE SEQUENCE IF NOT EXISTS order_number_seq START WITH 1001;

CREATE TABLE IF NOT EXISTS orders (
    id                      UUID PRIMARY KEY,
    order_number            VARCHAR(24)  NOT NULL UNIQUE,

    -- external references (no FK: these rows live in other databases)
    customer_id             UUID         NOT NULL,
    restaurant_id           UUID         NOT NULL,

    -- snapshots, so order history survives a renamed or deleted restaurant
    customer_name           VARCHAR(120) NOT NULL,
    restaurant_name         VARCHAR(120) NOT NULL,
    delivery_address        TEXT         NOT NULL,

    status                  VARCHAR(30)    NOT NULL DEFAULT 'PENDING_PAYMENT',
    payment_method          VARCHAR(20)    NOT NULL,
    payment_status          VARCHAR(30)    NOT NULL DEFAULT 'PENDING',
    payment_id              UUID,

    subtotal                NUMERIC(10, 2) NOT NULL,
    delivery_fee            NUMERIC(10, 2) NOT NULL DEFAULT 0,
    tax                     NUMERIC(10, 2) NOT NULL DEFAULT 0,
    total                   NUMERIC(10, 2) NOT NULL,

    delivery_id             UUID,
    delivery_partner_name   VARCHAR(120),
    delivery_partner_phone  VARCHAR(20),
    estimated_minutes       INTEGER,

    cancel_reason           VARCHAR(255),

    placed_at               TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    delivered_at            TIMESTAMPTZ,

    CONSTRAINT orders_status_valid CHECK (status IN (
        'PENDING_PAYMENT', 'CONFIRMED', 'PREPARING', 'READY_FOR_PICKUP',
        'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED', 'PAYMENT_FAILED'
    )),
    CONSTRAINT orders_payment_method_valid CHECK (payment_method IN ('ONLINE', 'COD')),
    CONSTRAINT orders_total_positive CHECK (total >= 0)
);

CREATE INDEX IF NOT EXISTS idx_orders_customer ON orders (customer_id, placed_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders (status);
CREATE INDEX IF NOT EXISTS idx_orders_restaurant ON orders (restaurant_id);

CREATE TABLE IF NOT EXISTS order_items (
    id              UUID PRIMARY KEY,
    order_id        UUID NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
    menu_item_id    UUID         NOT NULL,
    name            VARCHAR(120) NOT NULL,
    unit_price      NUMERIC(10, 2) NOT NULL,
    quantity        INTEGER        NOT NULL,
    line_total      NUMERIC(10, 2) NOT NULL,
    is_vegetarian   BOOLEAN        NOT NULL DEFAULT TRUE,
    image_key       VARCHAR(60)    NOT NULL DEFAULT 'thali',
    CONSTRAINT order_items_quantity_positive CHECK (quantity > 0)
);

CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items (order_id);

-- Append-only. Rows are never updated or deleted, so the table is a
-- complete audit trail of how an order reached its current status.
CREATE TABLE IF NOT EXISTS order_status_history (
    id          UUID PRIMARY KEY,
    order_id    UUID NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
    status      VARCHAR(30)  NOT NULL,
    note        VARCHAR(255) NOT NULL DEFAULT '',
    source      VARCHAR(40)  NOT NULL DEFAULT 'order-service',
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_status_history_order
    ON order_status_history (order_id, created_at);

-- The saga routing slip: one row per step of the order placement saga,
-- recording what was done and whether it has been compensated.
CREATE TABLE IF NOT EXISTS saga_log (
    id              UUID PRIMARY KEY,
    order_id        UUID NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
    step            VARCHAR(40) NOT NULL,
    status          VARCHAR(20) NOT NULL,
    compensation    VARCHAR(80) NOT NULL DEFAULT '',
    detail          VARCHAR(255) NOT NULL DEFAULT '',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    compensated_at  TIMESTAMPTZ,
    CONSTRAINT saga_status_valid CHECK (status IN ('STARTED', 'DONE', 'FAILED', 'COMPENSATED'))
);

CREATE INDEX IF NOT EXISTS idx_saga_log_order ON saga_log (order_id, created_at);

-- Idempotency. RabbitMQ guarantees at-least-once delivery, so the same
-- event can arrive twice. The primary key makes the second arrival a
-- no-op instead of a duplicate state change.
CREATE TABLE IF NOT EXISTS processed_events (
    event_id      VARCHAR(64) PRIMARY KEY,
    event_type    VARCHAR(60) NOT NULL,
    processed_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
