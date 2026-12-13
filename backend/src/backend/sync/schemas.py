import uuid
from datetime import UTC, datetime
from typing import Annotated, Literal

from pydantic import AfterValidator, AwareDatetime, BaseModel, Field, StringConstraints

from backend.auth.schemas import Name

Text = Annotated[str, StringConstraints(max_length=200)]
Currency = Annotated[str, StringConstraints(pattern=r"^[A-Z]{3}$")]


def _to_utc(moment: datetime) -> datetime:
    return moment.astimezone(UTC)


#: Times go out in UTC, whatever the database session's time zone, as the app stores them.
Time = Annotated[AwareDatetime, AfterValidator(_to_utc)]


class SyncItem(BaseModel):
    id: uuid.UUID
    position: int = Field(ge=0)
    raw_name: Text
    name: Text
    quantity_milli: int
    unit: Annotated[str, StringConstraints(max_length=16)] | None = None
    unit_price_minor: int | None = None
    discount_minor: int = 0
    total_minor: int
    category_id: uuid.UUID | None = None
    confidence: float | None = None
    source: Literal["parsed", "user"]


class SyncReceipt(BaseModel):
    """A saved receipt with its items, as the app stores it. Photos stay on the phone."""

    id: uuid.UUID
    store_name: Text | None = None
    purchased_at: (
        Annotated[str, StringConstraints(pattern=r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$")] | None
    ) = None
    currency_code: Currency
    total_minor: int | None = None
    tax_minor: int | None = None
    payment_method: Annotated[str, StringConstraints(max_length=32)] | None = None
    source: Literal["camera", "gallery", "manual"]
    language: Annotated[str, StringConstraints(max_length=16)] | None = None
    script: Literal["latin", "cyrillic"] | None = None
    note: Annotated[str, StringConstraints(max_length=2000)] | None = None
    created_at: Time
    updated_at: Time
    items: list[SyncItem] = Field(default_factory=list, max_length=500)


class DeletedReceipt(BaseModel):
    id: uuid.UUID
    deleted_at: Time


class SyncSettings(BaseModel):
    name: Name
    default_currency: Currency
    locale: Annotated[str, StringConstraints(max_length=16)]
    monthly_budget_minor: int | None = None
    updated_at: Time


class SyncRequest(BaseModel):
    """What changed on the phone, and the change number of its last sync."""

    since: int = Field(default=0, ge=0)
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
