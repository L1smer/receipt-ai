"""The limits themselves are in backend/rate_limit.py. Every test starts with all counts at zero."""

from typing import Any

import pytest
from fastapi.routing import APIRoute
from fastapi.testclient import TestClient
from limits import parse_many
from starlette.requests import Request

from backend import rate_limit
from backend.auth.router import router as auth_router
from backend.errors import ApiError
from backend.main import app
from backend.sync.router import router as sync_router

from .helpers import EMAIL, bearer, log_in, post_signup, sign_up

WRONG = "Wrong123!"


def at(address: str) -> TestClient:
    """A phone with this IP address."""
    return TestClient(app, client=(address, 50000))


def address_of(host: str | None) -> str:
    client = (host, 50000) if host else None
    return rate_limit.client_address(Request({"type": "http", "client": client}))


def assert_refused(response: Any, longest_wait: int) -> None:
    assert response.status_code == 429
    assert response.json() == {"detail": "too_many_requests"}
    assert 1 <= int(response.headers["Retry-After"]) <= longest_wait


def test_every_route_has_a_limit() -> None:
    for route in [*auth_router.routes, *sync_router.routes]:
        assert isinstance(route, APIRoute)
        limits = [
            depends.dependency
            for depends in route.dependencies
            if isinstance(depends.dependency, rate_limit.PerAddress | rate_limit.PerUser)
        ]
        assert len(limits) == 1, f"{route.path} needs a limit: see backend/rate_limit.py"


def test_sign_up_is_limited_per_address() -> None:
    class_wifi, home = at("203.0.113.5"), at("203.0.113.6")
    for number in range(10):
        assert post_signup(class_wifi, email=f"user{number}@example.com").status_code == 201
    assert_refused(post_signup(class_wifi, email="one-more@example.com"), longest_wait=60)
    assert post_signup(home, email="one-more@example.com").status_code == 201


def test_wrong_passwords_lock_the_email_for_one_address_only(client: TestClient) -> None:
    sign_up(client)
    attacker, owner = at("203.0.113.5"), at("203.0.113.6")
    for _ in range(10):
        assert log_in(attacker, password=WRONG).status_code == 401
    # Now even the right password is refused, or guessing could go on.
    assert_refused(log_in(attacker), longest_wait=15 * 60)
    assert log_in(owner).status_code == 200


def test_the_case_of_the_email_does_not_get_around_the_limit(client: TestClient) -> None:
    for number in range(10):
        email = EMAIL.upper() if number % 2 else f" {EMAIL}"
        assert log_in(client, email, WRONG).status_code == 401
    assert_refused(log_in(client, EMAIL, WRONG), longest_wait=15 * 60)


def test_an_unknown_email_is_limited_like_a_known_one(client: TestClient) -> None:
    sign_up(client)

    def answers(phone: TestClient, email: str) -> list[int]:
        return [log_in(phone, email, WRONG).status_code for _ in range(12)]

    known = answers(at("203.0.113.5"), EMAIL)
    assert known == [401] * 10 + [429] * 2
    assert answers(at("203.0.113.6"), "nobody@example.com") == known


def test_the_right_password_sets_the_count_back_to_zero(client: TestClient) -> None:
    sign_up(client)
    for _ in range(2):
        for _ in range(8):
            assert log_in(client, password=WRONG).status_code == 401
        assert log_in(client).status_code == 200


def test_a_few_addresses_cannot_lock_the_owner_out(client: TestClient) -> None:
    sign_up(client)
    for number in range(10):
        attacker = at(f"203.0.113.{number}")
        for _ in range(10):
            assert log_in(attacker, password=WRONG).status_code == 401
    assert log_in(at("198.51.100.1")).status_code == 200


def test_an_email_is_also_limited_across_addresses(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    # Fewer tries than the real limit, because checking each password is slow.
    monkeypatch.setattr(rate_limit.PasswordTries, "from_anywhere", parse_many("12/hour"))
    sign_up(client)
    for number in range(12):
        assert log_in(at(f"203.0.113.{number}"), password=WRONG).status_code == 401
    assert_refused(log_in(at("203.0.113.99")), longest_wait=60 * 60)


def test_log_in_is_limited_per_address_whatever_the_email() -> None:
    phone = at("203.0.113.5")
    for number in range(20):
        assert log_in(phone, f"user{number}@example.com", WRONG).status_code == 401
    assert_refused(log_in(phone, "one-more@example.com", WRONG), longest_wait=60)


def test_sync_is_limited_per_user(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(rate_limit.sync, "limits", parse_many("3/minute"))
    maksym, arsenii = sign_up(client), sign_up(client, "arsenii@example.com")
    for _ in range(3):
        assert client.post("/sync", json={}, headers=bearer(maksym)).status_code == 200
    # Another network does not help: the limit is the user's, not the address's.
    refused = at("203.0.113.5").post("/sync", json={}, headers=bearer(maksym))
    assert_refused(refused, longest_wait=60)
    assert client.post("/sync", json={}, headers=bearer(arsenii)).status_code == 200


def test_a_refused_request_does_not_use_up_the_longer_window() -> None:
    limits = parse_many("2/minute; 3/hour")
    for _ in range(2):
        rate_limit.check(limits, "test")
    for _ in range(5):
        with pytest.raises(ApiError):
            rate_limit.check(limits, "test")
    assert rate_limit.limiter.get_window_stats(limits[1], "test").remaining == 1


def test_one_ipv6_connection_counts_as_one_address() -> None:
    assert address_of("2001:db8:1:2::1") == address_of("2001:db8:1:2:ffff::9")
    assert address_of("2001:db8:1:2::1") != address_of("2001:db8:1:3::1")
    assert address_of("::ffff:203.0.113.5") == address_of("203.0.113.5") == "203.0.113.5"
    # No address to read: these still share a count instead of failing.
    assert address_of("testclient") == "testclient"
    assert address_of(None) == "unknown"
