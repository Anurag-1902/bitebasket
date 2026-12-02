"""Token verification at the edge.

The gateway verifies the JWT once, so a bad token is rejected in one place
instead of six. It then passes the token on unchanged, and adds the decoded
identity as headers for convenience and for logging.

This is defence in depth, not delegation: each service verifies the token
again. If the gateway were the only check, anyone who could reach port 8003
would be an administrator.
"""

from __future__ import annotations

from dataclasses import dataclass

import jwt

from .config import settings


@dataclass(frozen=True)
class Principal:
    id: str
    email: str
    role: str
    name: str = ""

    @property
    def is_admin(self) -> bool:
        return self.role == "ADMIN"


class InvalidToken(Exception):
    """The Authorization header was present but unusable."""


def bearer_token(authorization: str | None) -> str | None:
    if not authorization:
        return None
    scheme, _, token = authorization.partition(" ")
    if scheme.lower() != "bearer" or not token:
        return None
    return token.strip()


def decode(token: str) -> Principal:
    try:
        claims = jwt.decode(token, settings.jwt_secret, algorithms=[settings.jwt_algorithm])
    except jwt.ExpiredSignatureError as exc:
        raise InvalidToken("Your session has expired, please sign in again") from exc
    except jwt.PyJWTError as exc:
        raise InvalidToken("Invalid authentication token") from exc

    return Principal(
        id=claims.get("sub", ""),
        email=claims.get("email", ""),
        role=claims.get("role", "CUSTOMER"),
        name=claims.get("name", ""),
    )
