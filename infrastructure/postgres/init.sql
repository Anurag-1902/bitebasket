-- =====================================================================
-- One PostgreSQL container, six logical databases, six separate logins.
--
-- Unit 2 is explicit about this: "microservices can and should share
-- physical database clusters. As long as services never share the same
-- logical table space and never modify the same data, sharing physical
-- installations is OK." Independence is about not crossing the streams,
-- not about running six database servers on a laptop.
--
-- Each service gets its own database AND its own credentials, so the
-- boundary is enforced by PostgreSQL rather than by good intentions: the
-- order service literally cannot log in to restaurant_db.
--
-- The notification service is absent on purpose. It keeps its data in a
-- SQLite file it owns, which is a second data store and a second proof
-- that nothing is shared.
-- =====================================================================

CREATE USER user_svc        WITH PASSWORD 'user_pass';
CREATE USER restaurant_svc  WITH PASSWORD 'restaurant_pass';
CREATE USER order_svc       WITH PASSWORD 'order_pass';
CREATE USER payment_svc     WITH PASSWORD 'payment_pass';
CREATE USER delivery_svc    WITH PASSWORD 'delivery_pass';

CREATE DATABASE user_db        OWNER user_svc;
CREATE DATABASE restaurant_db  OWNER restaurant_svc;
CREATE DATABASE order_db       OWNER order_svc;
CREATE DATABASE payment_db     OWNER payment_svc;
CREATE DATABASE delivery_db    OWNER delivery_svc;

-- Explicit schema grants. On PostgreSQL 15 and later the public schema is
-- no longer writable by everyone, so each owner is granted it directly.
\connect user_db
GRANT ALL ON SCHEMA public TO user_svc;

\connect restaurant_db
GRANT ALL ON SCHEMA public TO restaurant_svc;

\connect order_db
GRANT ALL ON SCHEMA public TO order_svc;

\connect payment_db
GRANT ALL ON SCHEMA public TO payment_svc;

\connect delivery_db
GRANT ALL ON SCHEMA public TO delivery_svc;
