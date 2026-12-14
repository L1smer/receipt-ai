"""The sync messages.

A phone sends a refused request again and again, so one refused value stops all its syncs. The app
keeps to the same limits: mobile/receipts-scanner/src/models/sync.ts.
"""

import uuid
from datetime import UTC, datetime
from typing import Annotated, Literal

from pydantic import (
    AfterValidator,
    AwareDatetime,
    BaseModel,
    Field,
    FiniteFloat,
    StringConstraints,
    field_validator,
)

from backend.auth.schemas import Name

Text = Annotated[str, StringConstraints(max_length=200)]
Currency = Annotated[str, StringConstraints(pattern=r"^[A-Z]{3}$")]
#: What the INTEGER and BIGINT columns hold. Python's own int has no limit.
Int = Annotated[int, Field(ge=-(2**31), lt=2**31)]
BigInt = Annotated[int, Field(ge=-(2**63), lt=2**63)]


def _to_utc(moment: datetime) -> datetime:
    return moment.astimezone(UTC)


#: Times go out in UTC, whatever the database session's time zone, as the app stores them.
Time = Annotated[AwareDatetime, AfterValidator(_to_utc)]


class SyncItem(BaseModel):
    id: uuid.UUID
    position: Annotated[Int, Field(ge=0)]
    raw_name: Text
    name: Text
    quantity_milli: Int
    unit: Annotated[str, StringConstraints(max_length=16)] | None = None
    unit_price_minor: BigInt | None = None
    discount_minor: BigInt = 0
    total_minor: BigInt
    category_id: uuid.UUID | None = None
    # A NaN would be stored, but no answer could carry it: the user's other phones could not sync.
    confidence: FiniteFloat | None = None
    source: Literal["parsed", "user"]


class SyncReceipt(BaseModel):
    """A saved receipt with its items, as the app stores it. Photos stay on the phone."""

    id: uuid.UUID
    store_name: Text | None = None
    purchased_at: (
        Annotated[str, StringConstraints(pattern=r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$")] | None
    ) = None
    currency_code: Currency
    total_minor: BigInt | None = None
    tax_minor: BigInt | None = None
    payment_method: Annotated[str, StringConstraints(max_length=32)] | None = None
    source: Literal["camera", "gallery", "manual"]
    language: Annotated[str, StringConstraints(max_length=16)] | None = None
    script: Literal["latin", "cyrillic"] | None = None
    note: Annotated[str, StringConstraints(max_length=2000)] | None = None
    created_at: Time
    updated_at: Time
    items: list[SyncItem] = Field(default_factory=list, max_length=500)

    @field_validator("items")
    @classmethod
    def _item_ids_differ(cls, items: list[SyncItem]) -> list[SyncItem]:
        if len({item.id for item in items}) < len(items):
            raise ValueError("Two items of a receipt have the same id.")
        return items


class DeletedReceipt(BaseModel):
    id: uuid.UUID
    deleted_at: Time


class SyncSettings(BaseModel):
    name: Name
    default_currency: Currency
    locale: Annotated[str, StringConstraints(max_length=16)]
    monthly_budget_minor: BigInt | None = None
    updated_at: Time


class SyncRequest(BaseModel):
    """What changed on the phone, and the change number of its last sync."""

    since: Annotated[BigInt, Field(ge=0)] = 0
    settings: SyncSettings | None = None
    receipts: list[SyncReceipt] = Field(default_factory=list, max_length=200)
    deleted_receipts: list[DeletedReceipt] = Field(default_factory=list, max_length=500)


class SyncResponse(BaseModel):
    """What changed on the server after `since`, minus what the phone just sent."""

    change: int = Field(description="Send this as `since` next time.")
    more: bool = Field(description="True when there are more changes: sync again at once.")
    settings: SyncSettings | None = None
    receipts: list[SyncReceipt]
    deleted_receipts: list[DeletedReceipt]
