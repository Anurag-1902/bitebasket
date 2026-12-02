"""Auth dependencies for the gateway's own endpoints."""

from __future__ import annotations

from fastapi import Header, HTTPException, status

from .auth import InvalidToken, Principal, bearer_token, decode


def _principal(authorization: str | None) -> Principal:
    token = bearer_token(authorization)
    if token is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")
    try:
        return decode(token)
    except InvalidToken as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=str(exc)) from exc


def require_user(authorization: str | None = Header(default=None)) -> Principal:
    return _principal(authorization)


def require_admin(authorization: str | None = Header(default=None)) -> Principal:
    principal = _principal(authorization)
    if not principal.is_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Administrator role required"
        )
    return principal
