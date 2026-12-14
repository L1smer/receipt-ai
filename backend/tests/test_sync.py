import time
import uuid
from concurrent.futures import ThreadPoolExecutor
from typing import Any

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from sqlalchemy import delete, func, select, text

from backend.db import SessionLocal, engine
from backend.models import LineItem, Receipt, User
from backend.sync import router as sync_router
from backend.sync.schemas import SyncRequest

from .helpers import Json, bearer, log_in, sign_up

GROCERIES = "c0000000-0000-4000-8000-000000000001"


def receipt(updated_at: str = "2026-12-13T10:00:00Z", **changes: Any) -> Json:
    """A saved receipt as the app sends it."""
    return {
        "id": str(uuid.uuid4()),
        "store_name": "Żabka",
        "purchased_at": "2026-12-12T18:30",
        "currency_code": "PLN",
        "total_minor": 1649,
        "source": "camera",
        "script": "latin",
        "created_at": "2026-12-13T09:00:00Z",
        "updated_at": updated_at,
        "items": [
            {
                "id": str(uuid.uuid4()),
                "position": 0,
                "raw_name": "MLEKO 2%",
                "name": "Mleko 2%",
                "quantity_milli": 1000,
                "unit_price_minor": 449,
                "discount_minor": 0,
                "total_minor": 449,
                "category_id": GROCERIES,
                "confidence": 0.93,
                "source": "parsed",
            }
        ],
        **changes,
    }


def settings(updated_at: str, **changes: Any) -> Json:
    return {
        "name": "Maksym",
        "default_currency": "PLN",
        "locale": "en",
        "monthly_budget_minor": 150000,
        "updated_at": updated_at,
        **changes,
    }


def with_item(**changes: Any) -> Json:
    """A receipt whose only item has these values."""
    sent = receipt()
    sent["items"][0].update(changes)
    return sent


class Phone:
    """A signed-in phone that remembers where its last sync ended."""

    def __init__(self, client: TestClient, tokens: Json) -> None:
        self.client, self.tokens, self.since = client, tokens, 0

    def sync(self, **body: Any) -> Json:
        response = self.client.post(
            "/sync", json={"since": self.since, **body}, headers=bearer(self.tokens)
        )
        assert response.status_code == 200, response.text
        answer: Json = response.json()
        self.since = answer["change"]
        return answer


@pytest.fixture
def phones(client: TestClient) -> tuple[Phone, Phone]:
    """Two phones signed in to the same account."""
    first = Phone(client, sign_up(client))
    second = Phone(client, log_in(client).json())
    return first, second


def ids(rows: list[Json]) -> list[str]:
    return [row["id"] for row in rows]


def test_a_new_phone_gets_the_settings_and_nothing_else(phones: tuple[Phone, Phone]) -> None:
    phone, _ = phones
    answer = phone.sync()
    assert answer["settings"]["name"] == "Maksym"
    assert answer["settings"]["default_currency"] == "PLN"
    assert answer["receipts"] == answer["deleted_receipts"] == []
    assert answer["more"] is False
    assert phone.sync()["settings"] is None


def test_a_receipt_from_one_phone_reaches_the_other(phones: tuple[Phone, Phone]) -> None:
    first, second = phones
    sent = receipt()
    answer = first.sync(receipts=[sent])
    # The phone has it already, so it does not come back.
    assert answer["receipts"] == []

    got = second.sync()["receipts"]
    assert ids(got) == [sent["id"]]
    assert got[0]["store_name"] == "Żabka"
    assert got[0]["items"][0]["name"] == "Mleko 2%"
    assert got[0]["items"][0]["category_id"] == GROCERIES
    assert second.sync()["receipts"] == []


def test_the_newer_edit_wins(phones: tuple[Phone, Phone]) -> None:
    first, second = phones
    original = receipt()
    first.sync(receipts=[original])
    second.sync()

    # Both phones edit offline. The second one edits later, and keeps the item ids.
    newer = {**original, "total_minor": 2000, "updated_at": "2026-12-13T12:00:00Z"}
    newer["items"] = [{**original["items"][0], "name": "Milk"}]
    older = {**original, "total_minor": 1500, "updated_at": "2026-12-13T11:00:00Z"}
    assert second.sync(receipts=[newer])["receipts"] == []

    # The older edit is refused, and the phone gets the newer copy back.
    got = first.sync(receipts=[older])["receipts"]
    assert got[0]["total_minor"] == 2000
    assert got[0]["items"][0]["name"] == "Milk"


def test_a_delete_reaches_the_other_phone(phones: tuple[Phone, Phone]) -> None:
    first, second = phones
    sent = receipt()
    first.sync(receipts=[sent])
    second.sync()

    gone = {"id": sent["id"], "deleted_at": "2026-12-13T12:00:00Z"}
    assert first.sync(deleted_receipts=[gone])["deleted_receipts"] == []
    assert second.sync()["deleted_receipts"] == [gone]
    # Deleting again, or an old edit arriving later, does not bring it back.
    assert first.sync(deleted_receipts=[gone])["deleted_receipts"] == []
    assert ids(second.sync(receipts=[sent])["deleted_receipts"]) == [sent["id"]]


def test_a_delete_loses_to_a_later_edit(phones: tuple[Phone, Phone]) -> None:
    first, second = phones
    sent = receipt()
    first.sync(receipts=[sent])
    second.sync()

    edited = {**sent, "note": "Shared with Arsenii", "updated_at": "2026-12-13T13:00:00Z"}
    second.sync(receipts=[edited])
    answer = first.sync(deleted_receipts=[{"id": sent["id"], "deleted_at": "2026-12-13T12:00:00Z"}])
    assert answer["receipts"][0]["note"] == "Shared with Arsenii"


def test_settings_follow_the_newer_change(phones: tuple[Phone, Phone]) -> None:
    first, second = phones
    first.sync()
    second.sync()

    first.sync(settings=settings("2099-01-01T00:00:00Z", monthly_budget_minor=90000))
    assert second.sync()["settings"]["monthly_budget_minor"] == 90000

    # An older change is refused, and the phone gets the newer settings back.
    answer = second.sync(settings=settings("2098-01-01T00:00:00Z", default_currency="EUR"))
    assert answer["settings"]["default_currency"] == "PLN"
    assert answer["settings"]["monthly_budget_minor"] == 90000


def test_accounts_never_see_each_other(client: TestClient) -> None:
    maksym = Phone(client, sign_up(client))
    arsenii = Phone(client, sign_up(client, email="arsenii@example.com"))
    mine = receipt()
    maksym.sync(receipts=[mine])

    assert arsenii.sync()["receipts"] == []
    # A receipt id that belongs to someone else is ignored.
    arsenii.sync(receipts=[{**mine, "total_minor": 1, "updated_at": "2099-01-01T00:00:00Z"}])
    assert Phone(client, log_in(client).json()).sync()["receipts"][0]["total_minor"] == 1649


def test_deleting_an_account_deletes_only_its_own_receipts(client: TestClient) -> None:
    maksym = Phone(client, sign_up(client))
    arsenii = Phone(client, sign_up(client, "arsenii@example.com"))
    maksym.sync(receipts=[receipt(), receipt()])
    kept = receipt()
    arsenii.sync(receipts=[kept])

    assert client.delete("/auth/me", headers=bearer(maksym.tokens)).status_code == 204

    with SessionLocal() as db:
        assert [str(id) for id in db.scalars(select(Receipt.id))] == [kept["id"]]
        assert db.scalar(select(func.count()).select_from(LineItem)) == 1
    assert client.post("/sync", json={}, headers=bearer(maksym.tokens)).status_code == 401


def test_a_sync_that_waited_while_the_account_was_deleted_is_refused(client: TestClient) -> None:
    tokens = sign_up(client)
    waiting = text("SELECT count(*) FROM pg_stat_activity WHERE wait_event_type = 'Lock'")
    with ThreadPoolExecutor() as threads, engine.connect() as deleting:
        deleting.execute(delete(User))
        answer = threads.submit(client.post, "/sync", json={}, headers=bearer(tokens))
        with engine.connect().execution_options(isolation_level="AUTOCOMMIT") as watching:
            deadline = time.monotonic() + 5
            while not watching.scalar(waiting) and time.monotonic() < deadline:
                time.sleep(0.02)
        deleting.commit()
        assert answer.result().status_code == 401


def test_an_item_id_of_another_account_does_not_break_the_sync(client: TestClient) -> None:
    maksym = Phone(client, sign_up(client))
    arsenii = Phone(client, sign_up(client, email="arsenii@example.com"))
    mine, his = receipt(), receipt()
    maksym.sync(receipts=[mine])

    copied = with_item(id=mine["items"][0]["id"], name="Copied")
    answer = arsenii.sync(receipts=[copied, his])
    # Nothing in the answer tells that the id exists, and the rest of the batch is saved.
    assert answer["receipts"] == answer["deleted_receipts"] == []
    arsenii_again = Phone(client, log_in(client, "arsenii@example.com").json())
    assert ids(arsenii_again.sync()["receipts"]) == [his["id"]]
    maksym_again = Phone(client, log_in(client).json())
    assert maksym_again.sync()["receipts"][0]["items"][0]["name"] == "Mleko 2%"


def test_two_receipts_cannot_share_an_item_id(phones: tuple[Phone, Phone]) -> None:
    first, second = phones
    one = receipt()
    same = with_item(id=one["items"][0]["id"])
    first.sync(receipts=[one, same])
    first.sync(receipts=[same])
    assert ids(second.sync()["receipts"]) == [one["id"]]


@pytest.mark.parametrize(
    "sent",
    [
        pytest.param(with_item(quantity_milli=2**31), id="quantity"),
        pytest.param(with_item(position=2**31), id="position"),
        pytest.param(with_item(total_minor=2**63), id="item total"),
        pytest.param(with_item(unit_price_minor=2**63), id="unit price"),
        pytest.param(with_item(discount_minor=2**63), id="discount"),
        pytest.param(receipt(total_minor=2**63), id="total"),
        pytest.param(receipt(tax_minor=-(2**63) - 1), id="tax"),
        pytest.param(receipt(items=receipt()["items"] * 2), id="the same item twice"),
    ],
)
def test_values_the_database_cannot_hold_are_refused(client: TestClient, sent: Json) -> None:
    response = client.post("/sync", json={"receipts": [sent]}, headers=bearer(sign_up(client)))
    assert response.status_code == 422


def test_a_confidence_that_json_cannot_carry_is_refused() -> None:
    with pytest.raises(ValidationError, match="finite number"):
        SyncRequest.model_validate({"receipts": [with_item(confidence=float("nan"))]})


@pytest.mark.parametrize(
    "body",
    [
        {"since": 2**63},
        {"settings": settings("2099-01-01T00:00:00Z", monthly_budget_minor=2**63)},
    ],
    ids=["since", "budget"],
)
def test_numbers_outside_the_receipts_are_checked_too(client: TestClient, body: Json) -> None:
    assert client.post("/sync", json=body, headers=bearer(sign_up(client))).status_code == 422


def test_many_changes_come_in_pages(
    phones: tuple[Phone, Phone], monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(sync_router, "PAGE_SIZE", 2)
    first, second = phones
    sent = [receipt() for _ in range(5)]
    first.sync(receipts=sent)

    pages = []
    while True:
        answer = second.sync()
        pages.append(ids(answer["receipts"]))
        if not answer["more"]:
            break
    assert [len(page) for page in pages] == [2, 2, 1]
    assert sorted(sum(pages, [])) == sorted(ids(sent))


def test_sync_needs_an_account(client: TestClient) -> None:
    assert client.post("/sync", json={"since": 0}).status_code == 401


def test_after_sign_up_the_phones_settings_win_whatever_its_clock(
    phones: tuple[Phone, Phone],
) -> None:
    phone, _ = phones
    # A phone clock behind the server's still wins over the new account's defaults.
    answer = phone.sync(settings=settings("2000-01-01T00:00:00Z", monthly_budget_minor=150000))
    assert answer["settings"] is None
    assert Phone(phone.client, phone.tokens).sync()["settings"]["monthly_budget_minor"] == 150000
