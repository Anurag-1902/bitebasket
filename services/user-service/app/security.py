"""Password hashing.

bcrypt is used directly rather than through a wrapper library: one function
to hash, one to verify, and nothing to explain in a viva that is not on
screen. bcrypt ignores bytes past 72, so the input is truncated explicitly
instead of silently.
"""

from __future__ import annotations

import bcrypt

_MAX_BYTES = 72


def hash_password(plain: str) -> str:
    return bcrypt.hashpw(plain.encode()[:_MAX_BYTES], bcrypt.gensalt()).decode()


def verify_password(plain: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(plain.encode()[:_MAX_BYTES], hashed.encode())
    except ValueError:
        return False
