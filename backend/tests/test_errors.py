import re
from pathlib import Path

from fastapi.testclient import TestClient

from backend.errors import ErrorCode

APP_CLIENT = Path(__file__).parents[2] / "mobile/receipts-scanner/src/services/api/client.ts"


def app_error_codes() -> set[str]:
    """The `serverErrorCodes` list in the app."""
    source = APP_CLIENT.read_text(encoding="utf-8")
    match = re.search(r"serverErrorCodes = \[(.*?)\] as const", source, re.DOTALL)
    assert match, f"serverErrorCodes not found in {APP_CLIENT}"
    return set(re.findall(r'"(\w+)"', match.group(1)))


def test_the_app_knows_every_error_code() -> None:
    # A code only the backend has would show as "Something went wrong" in the app.
    assert app_error_codes() == {code.value for code in ErrorCode}


def test_every_error_code_has_a_status() -> None:
    for code in ErrorCode:
        assert 400 <= code.status_code < 600


def test_a_refusal_answers_with_its_code(client: TestClient) -> None:
    response = client.get("/auth/me")
    assert response.status_code == 401
    assert response.json() == {"detail": "not_authenticated"}
    assert response.headers["WWW-Authenticate"] == "Bearer"
