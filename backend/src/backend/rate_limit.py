"""How often each route may be called, all in one place. backend/README.md has the table.

The counts are kept in this process's memory, which is right for one server process. With several,
each would count on its own: give `limiter` a storage they share instead, such as Redis.
"""

import hashlib
import ipaddress
import math
import time

from fastapi import Request
from limits import RateLimitItem, parse_many
from limits.storage import MemoryStorage
from limits.strategies import FixedWindowRateLimiter

from backend.auth.dependencies import CurrentUser
from backend.errors import ApiError, ErrorCode

#: A window starts with the first request it counts, and the count is back to zero when it ends.
limiter = FixedWindowRateLimiter(MemoryStorage())


def check(limits: list[RateLimitItem], *key: str) -> None:
    """Counts this request. Refuses it when one of the limits is over, the shortest window first."""
    for limit in limits:
        if not limiter.hit(limit, *key):
            wait = limiter.get_window_stats(limit, *key).reset_time - time.time()
            raise ApiError(ErrorCode.TOO_MANY_REQUESTS, retry_after=max(1, math.ceil(wait)))


def client_address(request: Request) -> str:
    """The caller's IP address. Behind a proxy, uvicorn finds it: see FORWARDED_ALLOW_IPS."""
    host = request.client.host if request.client else "unknown"
    try:
        address = ipaddress.ip_address(host)
    except ValueError:
        return host
    if isinstance(address, ipaddress.IPv4Address):
        return host
    if address.ipv4_mapped:
        return str(address.ipv4_mapped)
    # One connection gets a whole /64 of IPv6 addresses, so they count as one caller.
    return str(ipaddress.ip_network((address, 64), strict=False))


class PerAddress:
    """A route's dependency: limits each IP address. For routes that nobody is signed in to."""

    def __init__(self, route: str, limits: str) -> None:
        self.route, self.limits = route, parse_many(limits)

    def __call__(self, request: Request) -> None:
        check(self.limits, self.route, client_address(request))


class PerUser:
    """A route's dependency: limits each signed-in user, on all their phones together."""

    def __init__(self, route: str, limits: str) -> None:
        self.route, self.limits = route, parse_many(limits)

    def __call__(self, user: CurrentUser) -> None:
        check(self.limits, self.route, str(user.id))


# Write each route's shortest window first.
sign_up = PerAddress("sign-up", "10/minute; 30/hour")
log_in = PerAddress("log-in", "20/minute; 200/hour")
refresh = PerAddress("refresh", "60/minute")
log_out = PerAddress("log-out", "60/minute")
me = PerUser("me", "60/minute")
delete_account = PerUser("delete-account", "10/minute")
# One sync sends up to 50 requests in a row: MAX_ROUNDS in the app's hooks/syncEngine.ts.
sync = PerUser("sync", "120/minute")


class PasswordTries:
    """Log in also limits the tries for one email. The right password sets them back to zero."""

    from_address = parse_many("10/15 minutes")
    # Against guessing from many addresses at once. Whoever fills it locks the owner out as well, so
    # it is far more than a few addresses can send, and the window is short.
    from_anywhere = parse_many("300/hour")

    def __init__(self, request: Request, email: str) -> None:
        # Hashed, because the email can be text of any length and the count is kept for an hour.
        account = hashlib.sha256(email.encode()).hexdigest()
        self.here = ("password", client_address(request), account)
        self.anywhere = ("password", account)

    def count(self) -> None:
        """Before the password is checked, so tries sent at the same moment all count."""
        check(self.from_address, *self.here)
        check(self.from_anywhere, *self.anywhere)

    def reset(self) -> None:
        for limit in self.from_address:
            limiter.clear(limit, *self.here)
        for limit in self.from_anywhere:
            limiter.clear(limit, *self.anywhere)
