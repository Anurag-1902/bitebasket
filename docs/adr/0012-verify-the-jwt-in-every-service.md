# ADR-0012: Verify the JWT in every service, not only at the gateway

## Status

Accepted.

## Context

The API Gateway verifies the JWT on every request and rejects an invalid
one before it reaches a service. Having verified it, the gateway could
simply forward the decoded identity as trusted headers — `X-User-Id` and
`X-User-Role` — and let the services take them at face value. That is a
common pattern, and it is cheaper: one signature verification per request
instead of two.

It is also only safe if the services are genuinely unreachable except
through the gateway. ADR-0010 publishes every service port, so they are not.
And even behind a private network, "the only way in is the front door" is
an assumption that a misconfigured route, a debug port or a compromised
neighbouring container quietly invalidates.

## Decision

Both. The gateway verifies the token at the edge and forwards it unchanged.
Each service verifies it again with the same shared secret, and each
service enforces its own role checks: `require_admin` is a dependency on
every administrative route in the restaurant, order, payment, delivery and
notification services.

The forwarded `X-User-Id` and `X-User-Role` headers are used for logging
and nothing else. No authorisation decision reads them, because a header is
not a signature.

## Consequences

Authorisation holds even when the gateway is bypassed. This is asserted,
not assumed:

```
curl http://localhost:8003/orders/admin/all     # 401
```

covered by `test_admin_role_is_enforced_by_the_service_not_only_the_gateway`.

The frontend's route guard is a third layer, and the weakest one: it hides
pages a customer should not see. It is explicitly documented as cosmetic in
`ProtectedRoute.tsx`, because a route guard in a browser is a convenience
for the user, never a security control.

The costs are a second signature verification per request, which is
microseconds, and a shared secret that every service needs — so rotating it
means restarting all seven. A larger system would use asymmetric keys: the
user service signs with a private key, every service verifies with the
public one, and only one service ever holds the secret. That is the change
this decision would need at scale, and the structure here already isolates
it to one environment variable.
