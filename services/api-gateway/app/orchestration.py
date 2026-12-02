"""Orchestration: the part of the gateway that is more than a proxy.

Unit 1 is explicit that microservices should not invoke each other and that
a thin API layer should orchestrate them instead - the Backend for Frontend
idea. These two endpoints are where that happens:

  POST /api/checkout         place an order AND pay for it, in one round trip
  GET  /api/system/dashboard five services' statistics, composed into one view

Both exist because the alternative is worse. Without `/api/checkout`, the
browser would have to make two calls and handle a half-finished order if the
second one failed. Without `/api/system/dashboard`, the admin page would
make five calls and show five separate loading spinners.
"""

from __future__ import annotations

import asyncio
import logging
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, Field

from . import client
from .auth import Principal
from .config import settings
from .dependencies import require_admin, require_user
from .registry import BY_KEY

log = logging.getLogger("gateway.orchestration")

router = APIRouter(tags=["orchestration"])


# ----------------------------------------------------------------------
# checkout
# ----------------------------------------------------------------------
class CheckoutLine(BaseModel):
    menu_item_id: str
    quantity: int = Field(ge=1, le=20)


class CheckoutRequest(BaseModel):
    restaurant_id: str
    items: list[CheckoutLine] = Field(min_length=1)
    delivery_address: str = Field(min_length=5, max_length=400)
    payment_method: str = Field(default="ONLINE", pattern="^(ONLINE|COD)$")
    force_outcome: str | None = Field(
        default=None,
        pattern="^(success|failure)$",
        description="Demo switch, passed through to the simulated gateway.",
    )


class CheckoutResponse(BaseModel):
    order: dict[str, Any]
    payment: dict[str, Any] | None
    warning: str | None = None


@router.post(
    "/checkout",
    response_model=CheckoutResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Place an order and pay for it",
    description=(
        "Composes two services:\n\n"
        "1. `POST order-service /orders` - the order service prices the basket "
        "through the restaurant service and creates the order in "
        "`PENDING_PAYMENT`\n"
        "2. `POST payment-service /payments` - the payment service settles or "
        "declines, and publishes `payment.completed` or `payment.failed`\n\n"
        "The order service then confirms or fails the order when it consumes "
        "that event, so the status in this response may still be "
        "`PENDING_PAYMENT`. The client polls the order afterwards: that short "
        "window is eventual consistency, and it is deliberate."
    ),
)
async def checkout(
    payload: CheckoutRequest,
    request: Request,
    principal: Principal = Depends(require_user),
) -> CheckoutResponse:
    headers = _forward_headers(request, principal)

    # --- step 1: create the order ---
    order = await client.call_json(
        "POST",
        f"{settings.order_service_url}/orders",
        label="Order service",
        headers=headers,
        json_body={
            "restaurant_id": payload.restaurant_id,
            "items": [line.model_dump() for line in payload.items],
            "delivery_address": payload.delivery_address,
            "payment_method": payload.payment_method,
        },
    )

    # --- step 2: pay for it ---
    try:
        payment = await client.call_json(
            "POST",
            f"{settings.payment_service_url}/payments",
            label="Payment service",
            headers=headers,
            json_body={
                "order_id": order["id"],
                "customer_id": order["customer_id"],
                "amount": order["total"],
                "method": payload.payment_method,
                "order_number": order["order_number"],
                "force_outcome": payload.force_outcome,
            },
        )
    except HTTPException as exc:
        # The order exists and is unpaid. We do not delete it: the customer
        # can retry payment, and an order stuck in PENDING_PAYMENT is visible
        # to them and to an administrator. Silently discarding it would be
        # the worse failure.
        log.warning("payment step failed for %s: %s", order["order_number"], exc.detail)
        return CheckoutResponse(
            order=order,
            payment=None,
            warning=(
                "Your order was created but the payment could not be started: "
                f"{exc.detail}. You can retry payment from My Orders."
            ),
        )

    return CheckoutResponse(order=order, payment=payment)


# ----------------------------------------------------------------------
# dashboard composition
# ----------------------------------------------------------------------
class DashboardResponse(BaseModel):
    customers: dict[str, Any] | None
    catalogue: dict[str, Any] | None
    orders: dict[str, Any] | None
    payments: dict[str, Any] | None
    delivery: dict[str, Any] | None
    unavailable: list[str] = Field(
        default_factory=list,
        description="Services that did not answer. The rest of the view still renders.",
    )


@router.get(
    "/system/dashboard",
    response_model=DashboardResponse,
    summary="Admin dashboard figures, composed from five services",
    description=(
        "Calls five services in parallel and merges the answers. If one is "
        "down it is named in `unavailable` and the other four still render - "
        "partial degradation instead of a blank page."
    ),
)
async def dashboard(
    request: Request, principal: Principal = Depends(require_admin)
) -> DashboardResponse:
    headers = _forward_headers(request, principal)

    targets = [
        ("customers", "user", "/users/admin/stats"),
        ("catalogue", "restaurant", "/restaurants/admin/stats"),
        ("orders", "order", "/orders/admin/stats"),
        ("payments", "payment", "/payments/admin/stats"),
        ("delivery", "delivery", "/deliveries/admin/stats"),
    ]

    async def fetch(service_key: str, path: str) -> Any:
        service = BY_KEY[service_key]
        return await client.call_json(
            "GET", f"{service.url}{path}", label=service.label, headers=headers
        )

    results = await asyncio.gather(
        *(fetch(key, path) for _, key, path in targets), return_exceptions=True
    )

    payload: dict[str, Any] = {}
    unavailable: list[str] = []
    for (field, service_key, _), result in zip(targets, results, strict=True):
        if isinstance(result, Exception):
            payload[field] = None
            unavailable.append(BY_KEY[service_key].label)
            log.warning("dashboard: %s unavailable (%s)", service_key, result)
        else:
            payload[field] = result

    return DashboardResponse(**payload, unavailable=unavailable)


# ----------------------------------------------------------------------
def _forward_headers(request: Request, principal: Principal | None) -> dict[str, str]:
    headers = {
        "X-Request-Id": getattr(request.state, "request_id", ""),
        "Content-Type": "application/json",
    }
    authorization = request.headers.get("authorization")
    if authorization:
        headers["Authorization"] = authorization
    if principal is not None:
        headers["X-User-Id"] = principal.id
        headers["X-User-Role"] = principal.role
    return headers
