-- migration: initial delivery schema
-- service:   delivery-service
-- bounded context: Delivery
--
-- `delivery_partners` is owned here, so `deliveries.partner_id` IS a real
-- foreign key. `order_id` and `customer_id` are not, because those rows
-- live in other services' databases.

CREATE TABLE IF NOT EXISTS delivery_partners (
    id                  UUID PRIMARY KEY,
    name                VARCHAR(120) NOT NULL,
    phone               VARCHAR(20)  NOT NULL,
    vehicle             VARCHAR(40)  NOT NULL DEFAULT 'Two-wheeler',
    zone                VARCHAR(80)  NOT NULL DEFAULT 'Bengaluru',
    rating              NUMERIC(2, 1) NOT NULL DEFAULT 4.5,
    is_active           BOOLEAN      NOT NULL DEFAULT TRUE,
    active_deliveries   INTEGER      NOT NULL DEFAULT 0,
    total_deliveries    INTEGER      NOT NULL DEFAULT 0,
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT partners_active_count_sane CHECK (active_deliveries >= 0)
);

CREATE TABLE IF NOT EXISTS deliveries (
    id                  UUID PRIMARY KEY,
    order_id            UUID NOT NULL UNIQUE,
    order_number        VARCHAR(24) NOT NULL DEFAULT '',
    customer_id         UUID NOT NULL,
    partner_id          UUID REFERENCES delivery_partners (id) ON DELETE SET NULL,

    status              VARCHAR(30) NOT NULL DEFAULT 'ASSIGNED',
    pickup_name         VARCHAR(120) NOT NULL DEFAULT '',
    drop_address        TEXT         NOT NULL DEFAULT '',
    eta_minutes         INTEGER      NOT NULL DEFAULT 30,

    assigned_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    delivered_at        TIMESTAMPTZ,

    CONSTRAINT deliveries_status_valid CHECK (status IN (
        'ASSIGNED', 'PICKED_UP', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'
    ))
);

CREATE INDEX IF NOT EXISTS idx_deliveries_status ON deliveries (status);
CREATE INDEX IF NOT EXISTS idx_deliveries_partner ON deliveries (partner_id);

CREATE TABLE IF NOT EXISTS processed_events (
    event_id      VARCHAR(64) PRIMARY KEY,
    event_type    VARCHAR(60) NOT NULL,
    processed_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
