"""Two-way sync between a phone's SQLite and this database, for offline use.

The phone sends what changed since its last sync and gets back what changed on the server after
`since`, a change number. When the same receipt changed in two places, the newer `updated_at` wins.
"""

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from backend import rate_limit
from backend.auth.dependencies import CurrentUser
from backend.db import get_session
from backend.errors import ApiError, ErrorCode
from backend.models import LineItem, Receipt, User, change_number
from backend.sync.schemas import (
    DeletedReceipt,
    SyncItem,
    SyncReceipt,
    SyncRequest,
    SyncResponse,
    SyncSettings,
)

router = APIRouter(prefix="/sync", tags=["sync"])

Db = Annotated[Session, Depends(get_session)]

#: The most receipts in one answer; `more` tells the phone to ask again.
PAGE_SIZE = 200


def settings_of(user: User) -> SyncSettings:
    return SyncSettings(
        name=user.display_name,
        default_currency=user.default_currency,
        locale=user.locale,
        monthly_budget_minor=user.monthly_budget_minor,
        updated_at=user.settings_updated_at,
    )


def to_sync(receipt: Receipt) -> SyncReceipt | DeletedReceipt:
    if receipt.deleted_at is not None:
        return DeletedReceipt(id=receipt.id, deleted_at=receipt.deleted_at)
    return SyncReceipt.model_validate(receipt, from_attributes=True)


def replace_items(db: Session, receipt: Receipt, items: list[SyncItem]) -> None:
    receipt.items.clear()
    # The app keeps item ids across edits: the old rows must be gone before the new ones go in.
    db.flush()
    receipt.items.extend(LineItem(**item.model_dump()) for item in items)
    # Now rather than later, so `has_taken_item_id` sees them for the next receipt.
    db.flush()


def has_taken_item_id(db: Session, doc: SyncReceipt) -> bool:
    """Whether another receipt, of any user, has an item with one of these ids."""
    ids = [item.id for item in doc.items]
    taken = select(LineItem.id).where(LineItem.id.in_(ids), LineItem.receipt_id != doc.id).limit(1)
    return db.scalar(taken) is not None


@router.post("", dependencies=[Depends(rate_limit.sync)])
def sync(body: SyncRequest, user: CurrentUser, db: Db) -> SyncResponse:
    # One sync per user at a time, so change numbers are committed in order and a phone can
    # never jump past a change that another request is still writing.
    if db.get(User, user.id, with_for_update=True, populate_existing=True) is None:
        raise ApiError(ErrorCode.NOT_AUTHENTICATED)  # Deleted while this request waited.

    accepted: set[uuid.UUID] = set()
    # Changes the server refused because it has a newer copy: the phone gets that copy back.
    refused: set[uuid.UUID] = set()

    settings_accepted = False
    if body.settings is not None and body.settings.updated_at > user.settings_updated_at:
        new = body.settings
        user.display_name, user.locale = new.name, new.locale
        user.default_currency = new.default_currency
        user.monthly_budget_minor = new.monthly_budget_minor
        user.settings_updated_at = new.updated_at
        user.change = change_number.next_value()
        settings_accepted = True

    for doc in body.receipts:
        receipt = db.get(Receipt, doc.id, with_for_update=True)
        if receipt is not None and receipt.user_id != user.id:
            continue  # Another user's id: never touch it.
        if receipt is not None and receipt.updated_at >= doc.updated_at:
            refused.add(doc.id)
            continue
        if has_taken_item_id(db, doc):
            # Item ids are unique here as they are on the phones, and the app makes a random one for
            # each item, so this is a faulty client. No error: it would stop the rest of the sync,
            # and tell which ids exist.
            continue
        if receipt is None:
            receipt = Receipt(id=doc.id, user_id=user.id)
            db.add(receipt)
        for field, value in doc.model_dump(exclude={"id", "items"}).items():
            setattr(receipt, field, value)
        receipt.deleted_at = None
        receipt.change = change_number.next_value()
        replace_items(db, receipt, doc.items)
        accepted.add(doc.id)

    for gone in body.deleted_receipts:
        receipt = db.get(Receipt, gone.id, with_for_update=True)
        if receipt is None or receipt.user_id != user.id:
            continue  # Never synced, so no other phone has it.
        if receipt.deleted_at is not None:
            accepted.add(gone.id)
        elif receipt.updated_at > gone.deleted_at:
            refused.add(gone.id)  # Changed on another phone after this one deleted it.
        else:
            receipt.deleted_at = receipt.updated_at = gone.deleted_at
            receipt.change = change_number.next_value()
            replace_items(db, receipt, [])
            accepted.add(gone.id)
    db.flush()

    changed = select(Receipt).where(Receipt.user_id == user.id, Receipt.change > body.since)
    if accepted:
        changed = changed.where(Receipt.id.not_in(accepted))
    page = list(db.scalars(changed.order_by(Receipt.change).limit(PAGE_SIZE + 1)))
    more = len(page) > PAGE_SIZE
    page = page[:PAGE_SIZE]
    if more:
        cursor = page[-1].change
    else:
        latest = db.scalar(select(func.max(Receipt.change)).where(Receipt.user_id == user.id))
        cursor = max(body.since, user.change, latest or 0)

    on_page = {receipt.id for receipt in page}
    missing = refused - on_page
    if missing:
        page += db.scalars(select(Receipt).where(Receipt.id.in_(missing)))
    out = [to_sync(receipt) for receipt in page]

    send_settings = not settings_accepted and (
        user.change > body.since or body.settings is not None
    )
    response = SyncResponse(
        change=cursor,
        more=more,
        settings=settings_of(user) if send_settings else None,
        receipts=[r for r in out if isinstance(r, SyncReceipt)],
        deleted_receipts=[r for r in out if isinstance(r, DeletedReceipt)],
    )
    db.commit()
    return response
