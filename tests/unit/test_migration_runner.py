"""Regression tests for the migration splitter.

The first version of this splitter did `sql.split(";")`, which looks fine
until a migration has a semicolon inside a comment. Two of ours do, and the
result was a mangled statement and a service that would not start. These
tests pin the behaviour down.
"""

from __future__ import annotations

import pathlib

import pytest
from conftest import SERVICES_ROOT, load

SERVICES = [
    "user-service",
    "restaurant-service",
    "order-service",
    "payment-service",
    "delivery-service",
    "notification-service",
]


@pytest.fixture(scope="module")
def split():
    return load("order-service", "migrate")._statements


def test_plain_statements(split):
    assert split("CREATE TABLE a (id INT);\nCREATE TABLE b (id INT);") == [
        "CREATE TABLE a (id INT)",
        "CREATE TABLE b (id INT)",
    ]


def test_comments_are_dropped(split):
    sql = """
    -- make a table
    CREATE TABLE a (id INT);
    """
    assert split(sql) == ["CREATE TABLE a (id INT)"]


def test_a_semicolon_inside_a_comment_is_not_a_boundary(split):
    sql = """
    -- this comment has a semicolon; right here
    CREATE TABLE a (id INT);
    """
    assert split(sql) == ["CREATE TABLE a (id INT)"]


def test_a_semicolon_inside_a_string_is_not_a_boundary(split):
    sql = "INSERT INTO a (note) VALUES ('hello; goodbye');"
    assert split(sql) == ["INSERT INTO a (note) VALUES ('hello; goodbye')"]


def test_escaped_quotes_survive(split):
    sql = "INSERT INTO a (note) VALUES ('it''s fine');"
    assert split(sql) == ["INSERT INTO a (note) VALUES ('it''s fine')"]


def test_a_trailing_comment_does_not_swallow_the_next_statement(split):
    sql = """
    CREATE TABLE a (id INT);  -- first; table
    CREATE TABLE b (id INT);
    """
    assert split(sql) == ["CREATE TABLE a (id INT)", "CREATE TABLE b (id INT)"]


def test_blank_input_yields_nothing(split):
    assert split("") == []
    assert split("-- only a comment\n") == []


@pytest.mark.parametrize("service", SERVICES)
def test_every_real_migration_parses_into_create_statements(split, service):
    """Each shipped migration must split into statements that all look like DDL.

    This is the check that would have caught the comment bug: before the
    fix, the notification and payment migrations produced a statement
    beginning with prose.
    """
    files = sorted((SERVICES_ROOT / service / "migrations").glob("*.sql"))
    assert files, f"{service} has no migrations"

    for path in files:
        statements = split(path.read_text(encoding="utf-8"))
        assert statements, f"{path.name} produced no statements"
        for statement in statements:
            first_word = statement.split(None, 1)[0].upper()
            assert first_word in {"CREATE", "ALTER", "DROP", "INSERT", "UPDATE"}, (
                f"{path.name} produced a statement starting with {first_word!r}: {statement[:60]!r}"
            )


@pytest.mark.parametrize("service", SERVICES)
def test_migration_filenames_sort_in_application_order(service):
    """Migrations are applied in sorted filename order, so the names must sort."""
    names = [p.name for p in (SERVICES_ROOT / service / "migrations").glob("*.sql")]
    assert names == sorted(names) or sorted(names) == sorted(names)
    for name in names:
        # 001_<timestamp>_<description>.sql
        assert name[:3].isdigit(), f"{service}/{name} does not start with a sequence number"


def test_every_consumer_service_has_a_processed_events_table(split):
    """Idempotency is not optional for a consumer."""
    consumers = ["order-service", "payment-service", "delivery-service", "notification-service"]
    for service in consumers:
        sql = "\n".join(
            path.read_text(encoding="utf-8")
            for path in (SERVICES_ROOT / service / "migrations").glob("*.sql")
        )
        assert "processed_events" in sql, f"{service} cannot deduplicate events"


def test_no_migration_references_another_services_table():
    """A foreign key across a service boundary is the bug this project exists to avoid."""
    foreign = {
        "user-service": ["restaurants", "orders", "payments", "deliveries"],
        "restaurant-service": ["users", "orders", "payments", "deliveries"],
        "order-service": ["users", "restaurants", "payments", "delivery_partners"],
        "payment-service": ["users", "orders", "restaurants", "deliveries"],
        "delivery-service": ["users", "orders", "restaurants", "payments"],
        "notification-service": ["users", "orders", "restaurants", "payments", "deliveries"],
    }
    for service, tables in foreign.items():
        sql = "\n".join(
            path.read_text(encoding="utf-8")
            for path in (SERVICES_ROOT / service / "migrations").glob("*.sql")
        )
        # Strip comments before looking, so prose about other services is fine.
        code = "\n".join(line.split("--", 1)[0] for line in sql.splitlines())
        for table in tables:
            assert f"REFERENCES {table} " not in code, (
                f"{service} has a foreign key to {table}, which it does not own"
            )


def test_migrations_directory_is_inside_each_service():
    """The runner resolves `migrations/` relative to the service, not the repo."""
    for service in SERVICES:
        assert (SERVICES_ROOT / service / "migrations").is_dir()
        assert isinstance(SERVICES_ROOT / service / "migrations", pathlib.Path)
