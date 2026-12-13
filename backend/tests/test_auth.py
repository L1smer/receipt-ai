from fastapi.testclient import TestClient

from backend.auth.security import broken_password_rules

from .conftest import Outbox
from .helpers import (
    EMAIL,
    PASSWORD,
    age_code,
    bearer,
    complete,
    log_in,
    sign_up,
    start,
    verify,
)


def test_sign_up_in_three_steps(client: TestClient, outbox: Outbox) -> None:
    response = start(client, email="Maksym@Example.COM")
    assert response.status_code == 202
    assert response.json() == {"resend_in": 60}
    assert outbox.sent[0][0] == EMAIL

    signup_token = verify(client, outbox.code).json()["signup_token"]
    tokens = complete(client, signup_token).json()
    assert tokens["token_type"] == "bearer"
    assert tokens["expires_in"] == 15 * 60
    assert tokens["account"]["email"] == EMAIL
    assert tokens["account"]["name"] == "Maksym"

    me = client.get("/auth/me", headers=bearer(tokens))
    assert me.status_code == 200
    assert me.json() == tokens["account"]


def test_an_email_with_an_account_cannot_sign_up(client: TestClient, outbox: Outbox) -> None:
    sign_up(client, outbox)
    response = start(client, email=EMAIL.upper())
    assert response.status_code == 409
    assert response.json() == {"detail": "email_taken"}


def test_asking_again_soon_keeps_the_code_and_takes_the_new_name(
    client: TestClient, outbox: Outbox
) -> None:
    start(client)
    code = outbox.code
    response = start(client, name="Max")
    assert 0 < response.json()["resend_in"] <= 60
    assert len(outbox.sent) == 1

    tokens = complete(client, verify(client, code).json()["signup_token"]).json()
    assert tokens["account"]["name"] == "Max"


def test_a_new_code_can_be_sent_after_a_minute(client: TestClient, outbox: Outbox) -> None:
    start(client)
    age_code(1)
    assert start(client).json() == {"resend_in": 60}
    assert len(outbox.sent) == 2
    assert verify(client, outbox.code).status_code == 200


def test_after_the_code_was_used_a_new_one_goes_out_at_once(
    client: TestClient, outbox: Outbox
) -> None:
    start(client)
    assert verify(client, outbox.code).status_code == 200
    assert start(client).json() == {"resend_in": 60}
    assert len(outbox.sent) == 2


def test_five_wrong_codes_lock_the_code(client: TestClient, outbox: Outbox) -> None:
    start(client)
    right = outbox.code
    wrong = f"{(int(right) + 1) % 10**6:06d}"
    for _ in range(4):
        assert verify(client, wrong).json() == {"detail": "code_wrong"}
    assert verify(client, wrong).json() == {"detail": "code_locked"}
    assert verify(client, right).json() == {"detail": "code_locked"}


def test_a_code_expires_after_ten_minutes(client: TestClient, outbox: Outbox) -> None:
    start(client)
    age_code(10)
    assert verify(client, outbox.code).json() == {"detail": "code_expired"}


def test_a_code_works_once(client: TestClient, outbox: Outbox) -> None:
    start(client)
    assert verify(client, outbox.code).status_code == 200
    assert verify(client, outbox.code).json() == {"detail": "code_wrong"}


def test_nothing_is_kept_when_the_email_cannot_be_sent(client: TestClient, outbox: Outbox) -> None:
    outbox.broken = True
    response = start(client)
    assert response.status_code == 503
    assert response.json() == {"detail": "email_unavailable"}

    outbox.broken = False
    assert start(client).json() == {"resend_in": 60}


def test_the_password_must_be_strong(client: TestClient, outbox: Outbox) -> None:
    start(client)
    signup_token = verify(client, outbox.code).json()["signup_token"]
    response = complete(client, signup_token, "Pineapple4")
    assert response.status_code == 422
    assert response.json() == {"detail": "password_weak"}
    assert complete(client, signup_token).status_code == 201


def test_a_signup_token_works_once(client: TestClient, outbox: Outbox) -> None:
    start(client)
    signup_token = verify(client, outbox.code).json()["signup_token"]
    assert complete(client, signup_token).status_code == 201
    assert complete(client, signup_token).json() == {"detail": "signup_expired"}


def test_log_in_with_the_password_form(client: TestClient, outbox: Outbox) -> None:
    account = sign_up(client, outbox)["account"]
    response = log_in(client, email="MAKSYM@example.com")
    assert response.status_code == 200
    assert response.json()["account"] == account


def test_a_wrong_password_and_an_unknown_email_get_the_same_answer(
    client: TestClient, outbox: Outbox
) -> None:
    sign_up(client, outbox)
    for response in (log_in(client, password="Wrong123!"), log_in(client, "x@example.com")):
        assert response.status_code == 401
        assert response.json() == {"detail": "login_wrong"}


def test_a_refresh_token_works_once(client: TestClient, outbox: Outbox) -> None:
    first = sign_up(client, outbox)["refresh_token"]
    second = client.post("/auth/refresh", json={"refresh_token": first}).json()["refresh_token"]
    assert second != first
    refused = client.post("/auth/refresh", json={"refresh_token": first})
    assert refused.status_code == 401
    assert refused.json() == {"detail": "refresh_invalid"}
    assert client.post("/auth/refresh", json={"refresh_token": second}).status_code == 200


def test_log_out_ends_the_session(client: TestClient, outbox: Outbox) -> None:
    refresh_token = sign_up(client, outbox)["refresh_token"]
    body = {"refresh_token": refresh_token}
    assert client.post("/auth/logout", json=body).status_code == 204
    assert client.post("/auth/refresh", json=body).status_code == 401
    assert client.post("/auth/logout", json=body).status_code == 204


def test_me_needs_an_access_token(client: TestClient, outbox: Outbox) -> None:
    tokens = sign_up(client, outbox)
    assert client.get("/auth/me").status_code == 401
    assert client.get("/auth/me", headers={"Authorization": "Bearer nope"}).status_code == 401
    as_refresh = {"Authorization": f"Bearer {tokens['refresh_token']}"}
    assert client.get("/auth/me", headers=as_refresh).status_code == 401


def test_password_rules_match_the_app() -> None:
    # The same cases as the app's models/password.test.ts.
    assert broken_password_rules(PASSWORD) == []
    assert broken_password_rules("Pineapple4") == ["symbol"]
    assert broken_password_rules("") == ["length", "uppercase", "lowercase", "digit", "symbol"]
    assert broken_password_rules("ab1!") == ["length", "uppercase"]
    assert broken_password_rules("Zażółć123") == []
