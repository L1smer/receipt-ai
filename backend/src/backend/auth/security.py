"""Passwords, codes and tokens."""

import hashlib
import hmac
import re
import secrets
import uuid
from datetime import UTC, datetime, timedelta

import jwt
from pwdlib import PasswordHash

_password_hash = PasswordHash.recommended()  # Argon2id
# Checked when the email is unknown, so a failed login takes as long either way.
_unknown_user_hash = _password_hash.hash(secrets.token_hex(16))

PASSWORD_MIN_LENGTH = 8
# Long enough for any passphrase, short enough that hashing cannot be used to stall the server.
PASSWORD_MAX_LENGTH = 128

# The tiles on the app's password screen; keep in step with `models/password.ts` there.
_PASSWORD_RULES = {
    "uppercase": re.compile(r"[A-Z]"),
    "lowercase": re.compile(r"[a-z]"),
    "digit": re.compile(r"[0-9]"),
    "symbol": re.compile(r"[^A-Za-z0-9]"),
}


def broken_password_rules(password: str) -> list[str]:
    """The rules the password breaks, empty when it is strong enough."""
    broken = [] if len(password) >= PASSWORD_MIN_LENGTH else ["length"]
    return broken + [
        rule for rule, pattern in _PASSWORD_RULES.items() if not pattern.search(password)
    ]


def hash_password(password: str) -> str:
    return _password_hash.hash(password)


def check_password(password: str, password_hash: str | None) -> tuple[bool, str | None]:
    """Whether the password is right, and a new hash to keep when the hash settings changed."""
    if password_hash is None:
        _password_hash.verify(password, _unknown_user_hash)
        return False, None
    return _password_hash.verify_and_update(password, password_hash)


def new_code() -> str:
    """Six digits, leading zeros included."""
    return f"{secrets.randbelow(10**6):06d}"


def hash_code(secret: str, email: str, code: str) -> str:
    # There are only a million codes, so a plain hash would be easy to reverse: this one is keyed.
    return hmac.new(secret.encode(), f"{email}\n{code}".encode(), hashlib.sha256).hexdigest()


def new_token() -> str:
    """A random token for refresh and sign-up. Only its hash is stored."""
    return secrets.token_urlsafe(32)


def hash_token(token: str) -> str:
    # The token is long and random, so a fast hash is enough.
    return hashlib.sha256(token.encode()).hexdigest()


_ALGORITHM = "HS256"


def create_access_token(user_id: uuid.UUID, secret: str, ttl: timedelta) -> str:
    now = datetime.now(UTC)
    claims = {"sub": str(user_id), "typ": "access", "iat": now, "exp": now + ttl}
    return jwt.encode(claims, secret, algorithm=_ALGORITHM)


def read_access_token(token: str, secret: str) -> uuid.UUID | None:
    """The user id, or None for a token that is invalid, expired or not an access token."""
    try:
        claims = jwt.decode(
            token, secret, algorithms=[_ALGORITHM], options={"require": ["exp", "sub"]}
        )
        return uuid.UUID(claims["sub"]) if claims.get("typ") == "access" else None
    except (jwt.InvalidTokenError, ValueError):
        return None
