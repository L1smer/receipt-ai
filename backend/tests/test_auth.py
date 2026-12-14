from fastapi.testclient import TestClient

from backend.auth.security import broken_password_rules

from .helpers import EMAIL, PASSWORD, bearer, log_in, post_signup, sign_up


def test_sign_up_creates_the_account_and_signs_it_in(client: TestClient) -> None:
    response = post_signup(client, email="Maksym@Example.COM")
    assert response.status_code == 201
    tokens = response.json()
    assert tokens["token_type"] == "bearer"
    assert tokens["expires_in"] == 15 * 60
    assert tokens["account"]["email"] == EMAIL
    assert tokens["account"]["name"] == "Maksym"

    me = client.get("/auth/me", headers=bearer(tokens))
    assert me.status_code == 200
    assert me.json() == tokens["account"]


def test_an_email_with_an_account_cannot_sign_up(client: TestClient) -> None:
    sign_up(client)
    response = post_signup(client, email=EMAIL.upper(), password="Different5!")
    assert response.status_code == 409
    assert response.json() == {"detail": "email_taken"}
    # The account keeps its password.
    assert log_in(client).status_code == 200


def test_the_password_must_be_strong(client: TestClient) -> None:
    response = post_signup(client, password="Pineapple4")
    assert response.status_code == 422
    assert response.json() == {"detail": "password_weak"}
    # Nothing was created, so the same email can try again.
    assert post_signup(client).status_code == 201


def test_log_in_with_the_password_form(client: TestClient) -> None:
    account = sign_up(client)["account"]
    response = log_in(client, email="MAKSYM@example.com")
    assert response.status_code == 200
    assert response.json()["account"] == account


def test_a_wrong_password_and_an_unknown_email_get_the_same_answer(client: TestClient) -> None:
    sign_up(client)
    for response in (log_in(client, password="Wrong123!"), log_in(client, "x@example.com")):
        assert response.status_code == 401
        assert response.json() == {"detail": "login_wrong"}


def test_a_refresh_token_works_once(client: TestClient) -> None:
    first = sign_up(client)["refresh_token"]
    second = client.post("/auth/refresh", json={"refresh_token": first}).json()["refresh_token"]
    assert second != first
    refused = client.post("/auth/refresh", json={"refresh_token": first})
    assert refused.status_code == 401
    assert refused.json() == {"detail": "refresh_invalid"}
    assert client.post("/auth/refresh", json={"refresh_token": second}).status_code == 200


def test_log_out_ends_the_session(client: TestClient) -> None:
    refresh_token = sign_up(client)["refresh_token"]
    body = {"refresh_token": refresh_token}
    assert client.post("/auth/logout", json=body).status_code == 204
    assert client.post("/auth/refresh", json=body).status_code == 401
    assert client.post("/auth/logout", json=body).status_code == 204


def test_me_needs_an_access_token(client: TestClient) -> None:
    tokens = sign_up(client)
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
