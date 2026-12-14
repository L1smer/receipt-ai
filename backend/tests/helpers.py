from typing import Any

from fastapi.testclient import TestClient

EMAIL = "maksym@example.com"
PASSWORD = "Pineapple4!"

Json = dict[str, Any]


def post_signup(client: TestClient, **changes: Any) -> Any:
    body = {"name": "Maksym", "email": EMAIL, "password": PASSWORD}
    return client.post("/auth/signup", json={**body, **changes})


def sign_up(client: TestClient, email: str = EMAIL) -> Json:
    """A new account. Returns its tokens."""
    response = post_signup(client, email=email)
    assert response.status_code == 201, response.text
    tokens: Json = response.json()
    return tokens


def log_in(client: TestClient, email: str = EMAIL, password: str = PASSWORD) -> Any:
    return client.post("/auth/token", data={"username": email, "password": password})


def bearer(tokens: Json) -> dict[str, str]:
    return {"Authorization": f"Bearer {tokens['access_token']}"}


def refresh(client: TestClient, refresh_token: str) -> Any:
    return client.post("/auth/refresh", json={"refresh_token": refresh_token})


def log_out(client: TestClient, refresh_token: str) -> Any:
    return client.post("/auth/logout", json={"refresh_token": refresh_token})
