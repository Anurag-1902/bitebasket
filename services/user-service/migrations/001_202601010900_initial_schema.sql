-- migration: initial user schema
-- service:   user-service
-- bounded context: Identity and Addresses
--
-- Foreign keys exist INSIDE this database (addresses -> users) but never
-- leave it. Nothing here references a restaurant, an order or a payment:
-- those are owned by other services and are referenced by id only.

CREATE TABLE IF NOT EXISTS users (
    id              UUID PRIMARY KEY,
    full_name       VARCHAR(120)  NOT NULL,
    email           VARCHAR(255)  NOT NULL UNIQUE,
    phone           VARCHAR(20),
    password_hash   VARCHAR(255)  NOT NULL,
    role            VARCHAR(20)   NOT NULL DEFAULT 'CUSTOMER',
    created_at      TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ   NOT NULL DEFAULT now(),
    CONSTRAINT users_role_valid CHECK (role IN ('CUSTOMER', 'ADMIN'))
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users (email);

CREATE TABLE IF NOT EXISTS addresses (
    id              UUID PRIMARY KEY,
    user_id         UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    label           VARCHAR(40)   NOT NULL,
    line1           VARCHAR(200)  NOT NULL,
    landmark        VARCHAR(120),
    city            VARCHAR(80)   NOT NULL DEFAULT 'Bengaluru',
    pincode         VARCHAR(10)   NOT NULL,
    is_default      BOOLEAN       NOT NULL DEFAULT FALSE,
    created_at      TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_addresses_user ON addresses (user_id);
