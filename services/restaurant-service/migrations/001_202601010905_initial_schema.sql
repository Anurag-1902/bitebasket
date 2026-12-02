-- migration: initial catalogue schema
-- service:   restaurant-service
-- bounded context: Catalogue (restaurants, cuisines, menus, pricing)
--
-- This service is the data delegate for everything on a menu. The order
-- service needs prices, but it does not read these tables: it asks this
-- service, over HTTP, and takes the answer as authoritative.

CREATE TABLE IF NOT EXISTS categories (
    id          UUID PRIMARY KEY,
    name        VARCHAR(60)  NOT NULL UNIQUE,
    slug        VARCHAR(60)  NOT NULL UNIQUE,
    image_key   VARCHAR(60)  NOT NULL,
    sort_order  INTEGER      NOT NULL DEFAULT 0,
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS restaurants (
    id                UUID PRIMARY KEY,
    name              VARCHAR(120)   NOT NULL,
    slug              VARCHAR(120)   NOT NULL UNIQUE,
    description       TEXT           NOT NULL DEFAULT '',
    cuisine           VARCHAR(120)   NOT NULL,
    area              VARCHAR(80)    NOT NULL DEFAULT 'Bengaluru',
    image_key         VARCHAR(60)    NOT NULL,
    rating            NUMERIC(2, 1)  NOT NULL DEFAULT 4.0,
    rating_count      INTEGER        NOT NULL DEFAULT 0,
    delivery_fee      NUMERIC(10, 2) NOT NULL DEFAULT 0,
    delivery_minutes  INTEGER        NOT NULL DEFAULT 30,
    price_for_two     NUMERIC(10, 2) NOT NULL DEFAULT 400,
    is_active         BOOLEAN        NOT NULL DEFAULT TRUE,
    created_at        TIMESTAMPTZ    NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ    NOT NULL DEFAULT now(),
    CONSTRAINT restaurants_rating_range CHECK (rating >= 0 AND rating <= 5),
    CONSTRAINT restaurants_fee_positive CHECK (delivery_fee >= 0)
);

CREATE INDEX IF NOT EXISTS idx_restaurants_active ON restaurants (is_active);
CREATE INDEX IF NOT EXISTS idx_restaurants_rating ON restaurants (rating DESC);

CREATE TABLE IF NOT EXISTS menu_items (
    id              UUID PRIMARY KEY,
    restaurant_id   UUID NOT NULL REFERENCES restaurants (id) ON DELETE CASCADE,
    category_id     UUID REFERENCES categories (id) ON DELETE SET NULL,
    name            VARCHAR(120)   NOT NULL,
    description     TEXT           NOT NULL DEFAULT '',
    price           NUMERIC(10, 2) NOT NULL,
    image_key       VARCHAR(60)    NOT NULL,
    is_vegetarian   BOOLEAN        NOT NULL DEFAULT TRUE,
    is_available    BOOLEAN        NOT NULL DEFAULT TRUE,
    is_bestseller   BOOLEAN        NOT NULL DEFAULT FALSE,
    created_at      TIMESTAMPTZ    NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ    NOT NULL DEFAULT now(),
    CONSTRAINT menu_items_price_positive CHECK (price > 0)
);

CREATE INDEX IF NOT EXISTS idx_menu_items_restaurant ON menu_items (restaurant_id);
CREATE INDEX IF NOT EXISTS idx_menu_items_category ON menu_items (category_id);
CREATE INDEX IF NOT EXISTS idx_menu_items_available ON menu_items (is_available);
