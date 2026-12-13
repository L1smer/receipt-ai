from datetime import timedelta
from typing import Any

from fastapi.testclient import TestClient
from sqlalchemy import update

from backend.db import engine
from backend.models import PendingSignup

from .conftest import Outbox

EMAIL = "maksym@example.com"
PASSWORD = "Pineapple4!"

Json = dict[str, Any]


def start(client: TestClient, email: str = EMAIL, name: str = "Maksym") -> Any:
    return client.post("/auth/signup", json={"name": name, "email": email, "weekly_summary": True})


def verify(client: TestClient, code: str, email: str = EMAIL) -> Any:
    return client.post("/auth/signup/verify", json={"email": email, "code": code})


def complete(client: TestClient, signup_token: str, password: str = PASSWORD) -> Any:
    return client.post(
        "/auth/signup/complete", json={"signup_token": signup_token, "password": password}
    )


def sign_up(client: TestClient, outbox: Outbox, email: str = EMAIL) -> Json:
    """The three steps. Returns the tokens."""
    assert start(client, email).status_code == 202
    token = verify(client, outbox.code, email).json()["signup_token"]
    response = complete(client, token)
    assert response.status_code == 201, response.text
    tokens: Json = response.json()
    return tokens


def log_in(client: TestClient, email: str = EMAIL, password: str = PASSWORD) -> Any:
    return client.post("/auth/token", data={"username": email, "password": password})


def bearer(tokens: Json) -> dict[str, str]:
    return {"Authorization": f"Bearer {tokens['access_token']}"}


def age_code(minutes: float) -> None:
    """As if every code had been sent this many minutes earlier."""
    with engine.begin() as connection:
        connection.execute(
            update(PendingSignup).values(
                code_sent_at=PendingSignup.code_sent_at - timedelta(minutes=minutes),
                code_expires_at=PendingSignup.code_expires_at - timedelta(minutes=minutes),
            )
        )
