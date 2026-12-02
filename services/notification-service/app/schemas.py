"""Published contracts for the notification service."""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict


class NotificationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    order_id: str | None
    order_number: str
    category: str
    title: str
    body: str
    is_read: bool
    created_at: datetime


class NotificationFeed(BaseModel):
    unread_count: int
    notifications: list[NotificationOut]


class UnreadCount(BaseModel):
    unread_count: int


class ConsumerStats(BaseModel):
    """Numbers that make the fault-isolation demo visible."""

    queue: str
    bound_event_types: list[str]
    notifications_stored: int
    unread: int
    events_processed: int
    last_event_at: datetime | None
