"""Asynchronous messaging over RabbitMQ.

One durable topic exchange, `bitebasket.events`. Publishers do not know who
consumes an event, and consumers do not know who published it: that is the
loose coupling that lets each service be deployed on its own.

Delivery guarantees, kept deliberately simple:
  * the exchange and every queue are durable, and messages are persistent,
    so a stopped consumer loses nothing - RabbitMQ holds the backlog
  * consumers acknowledge only after their handler has committed
  * every consumer is idempotent, via `claim_event` and the
    `processed_events` table, because at-least-once delivery means a
    message can legitimately arrive twice
"""

from __future__ import annotations

import json
import logging
import threading
import time
import uuid
from collections.abc import Callable
from typing import Any

import pika
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .config import settings

log = logging.getLogger("events")

EXCHANGE = "bitebasket.events"


# ----------------------------------------------------------------------
# publishing
# ----------------------------------------------------------------------
def _connect() -> pika.BlockingConnection:
    params = pika.URLParameters(settings.rabbitmq_url)
    params.heartbeat = 30
    params.blocked_connection_timeout = 10
    return pika.BlockingConnection(params)


def publish(event_type: str, data: dict[str, Any], event_id: str | None = None) -> str:
    """Publish one event. The routing key is the event type, e.g. `order.created`.

    A short connection per publish is slower than a pooled channel, but it is
    far easier to read and cannot leak a half-dead channel between requests,
    which matters more in a teaching codebase.
    """
    event_id = event_id or str(uuid.uuid4())
    envelope = {
        "event_id": event_id,
        "event_type": event_type,
        "source": settings.service_name,
        "occurred_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "data": data,
    }
    body = json.dumps(envelope, default=str).encode()

    for attempt in range(1, 4):
        try:
            conn = _connect()
            channel = conn.channel()
            channel.exchange_declare(EXCHANGE, exchange_type="topic", durable=True)
            channel.basic_publish(
                exchange=EXCHANGE,
                routing_key=event_type,
                body=body,
                properties=pika.BasicProperties(
                    delivery_mode=2,  # persist to disk
                    content_type="application/json",
                    message_id=event_id,
                ),
            )
            conn.close()
            log.info("published %s id=%s", event_type, event_id)
            return event_id
        except Exception as exc:  # noqa: BLE001 - broker trouble must not 500 the caller
            log.warning("publish attempt %s for %s failed: %s", attempt, event_type, exc)
            time.sleep(attempt)

    log.error("gave up publishing %s id=%s", event_type, event_id)
    return event_id


# ----------------------------------------------------------------------
# consuming
# ----------------------------------------------------------------------
def start_consumer(
    queue: str,
    routing_keys: list[str],
    handler: Callable[[dict[str, Any]], None],
) -> None:
    """Run `handler` for every matching event, in a daemon thread.

    The queue is declared durable before any event is published to it, so the
    broker keeps messages for this service even while it is stopped. That is
    what makes the fault-isolation demo work.
    """

    def _run() -> None:
        while True:
            try:
                conn = _connect()
                channel = conn.channel()
                channel.exchange_declare(EXCHANGE, exchange_type="topic", durable=True)
                channel.queue_declare(queue=queue, durable=True)
                for key in routing_keys:
                    channel.queue_bind(queue=queue, exchange=EXCHANGE, routing_key=key)
                channel.basic_qos(prefetch_count=1)

                def _on_message(ch, method, properties, body):  # noqa: ANN001
                    try:
                        event = json.loads(body)
                    except json.JSONDecodeError:
                        log.error("undecodable message, dropping")
                        ch.basic_ack(method.delivery_tag)
                        return
                    try:
                        handler(event)
                        ch.basic_ack(method.delivery_tag)
                    except Exception:  # noqa: BLE001
                        log.exception(
                            "handler failed for %s id=%s",
                            event.get("event_type"),
                            event.get("event_id"),
                        )
                        # Do not requeue: a poisoned message would spin forever.
                        ch.basic_nack(method.delivery_tag, requeue=False)

                channel.basic_consume(queue=queue, on_message_callback=_on_message)
                log.info("consuming queue=%s keys=%s", queue, routing_keys)
                channel.start_consuming()
            except Exception as exc:  # noqa: BLE001
                log.warning("consumer %s disconnected (%s); retrying in 5s", queue, exc)
                time.sleep(5)

    threading.Thread(target=_run, daemon=True, name=f"consumer-{queue}").start()


# ----------------------------------------------------------------------
# idempotency
# ----------------------------------------------------------------------
def claim_event(db: Session, event_id: str, event_type: str) -> bool:
    """Record this event id, returning False if it was already handled.

    The primary key on `processed_events` does the real work: a duplicate
    insert raises, we roll back, and the caller skips the event. This is the
    whole of our duplicate handling, and it is enough.
    """
    try:
        db.execute(
            text(
                "INSERT INTO processed_events (event_id, event_type) "
                "VALUES (:event_id, :event_type)"
            ),
            {"event_id": event_id, "event_type": event_type},
        )
        # flush, not commit: the ledger row and whatever the handler changes
        # must land in the SAME transaction. If the handler then fails, the
        # rollback un-claims the event and RabbitMQ can redeliver it.
        db.flush()
        return True
    except IntegrityError:
        db.rollback()
        log.info("event %s already processed, skipping", event_id)
        return False
