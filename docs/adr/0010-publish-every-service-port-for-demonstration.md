# ADR-0010: Publish every service port for demonstration

## Status

Accepted, with a stated security trade-off.

## Context

Unit 1 establishes that the API Gateway is the single entry point: the
frontend knows one address and the services behind it are an implementation
detail. Unit 3 reinforces it at the infrastructure level — microservices
run in private subnets with no inbound internet route; only the load
balancer sits in a public subnet.

Following that strictly would mean publishing only ports 8000 and 5173, and
keeping the six services reachable only from inside the Compose network.

Against that, this is a project to be evaluated. An evaluator will want to
open the restaurant service's Swagger page, read its OpenAPI document, and
call `POST /restaurants/{id}/validate` directly to see that the data
delegate really is a contract and not a story. That is far more convincing
than a diagram.

## Decision

Every service publishes its port on localhost: 8001 to 8006 alongside the
gateway on 8000. The frontend footer and the Service Monitor page link
directly to each service's `/docs`.

## Consequences

The system is inspectable. Seven live OpenAPI documents can be opened side
by side, which is Unit 1's SEED(S) step 5 made visible.

It also makes a security point demonstrable rather than theoretical. Because
the services are reachable directly, one can verify that bypassing the
gateway does not bypass authorisation:

```
curl http://localhost:8003/orders/admin/all     # 401, not 200
```

An acceptance test asserts exactly this
(`test_admin_role_is_enforced_by_the_service_not_only_the_gateway`). If the
role check lived only at the gateway, that command would return every
order in the system. This is why ADR-0012 exists.

The trade-off, stated plainly: in a real deployment this would be wrong.
The services would sit in a private subnet, only the gateway would be
reachable, and `/docs` would be disabled or served internally. The defence
that matters is not the closed port but the check inside each service,
which is why the project has both and relies on the latter.
