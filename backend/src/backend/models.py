"""The tables. Receipts mirror the app's SQLite tables (docs/ERDs), without the photos."""

import uuid
from datetime import UTC, datetime

from sqlalchemy import (
    BigInteger,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    Sequence,
    String,
    Text,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.db import Base


def utcnow() -> datetime:
    return datetime.now(UTC)


#: A time before any change: settings stamped with it lose to any phone's.
NEVER = datetime(1970, 1, 1, tzinfo=UTC)


#: Numbers every change that phones must download. A phone remembers the highest number it has seen
#: and asks for the changes after it, so phone clocks never matter for what to download.
change_number = Sequence("change_number", metadata=Base.metadata)


class User(Base):
    __tablename__ = "users"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    #: Always lower case, so the unique index ignores case too.
    email: Mapped[str] = mapped_column(String(254), unique=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    weekly_summary: Mapped[bool]
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    # The settings the app syncs. `settings_updated_at` is the phone's time of the last change.
    display_name: Mapped[str] = mapped_column(String(50))
    default_currency: Mapped[str] = mapped_column(String(3), default="PLN")
    locale: Mapped[str] = mapped_column(String(16), default="en")
    monthly_budget_minor: Mapped[int | None] = mapped_column(BigInteger)
    settings_updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    change: Mapped[int] = mapped_column(BigInteger, server_default=change_number.next_value())


class PendingSignup(Base):
    """A sign-up between step 1 (name and email) and step 3 (password). One per email."""

    __tablename__ = "pending_signups"

    email: Mapped[str] = mapped_column(String(254), primary_key=True)
    display_name: Mapped[str] = mapped_column(String(50))
    weekly_summary: Mapped[bool]
    #: Keyed hash of the code. Null once the code has been used.
    code_hash: Mapped[str | None] = mapped_column(String(64))
    code_sent_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    code_expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    wrong_codes: Mapped[int] = mapped_column(Integer, default=0)
    #: Given for the right code. Step 3 shows it to prove the email.
    signup_token_hash: Mapped[str | None] = mapped_column(String(64), unique=True)
    signup_expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class RefreshToken(Base):
    """One per signed-in phone. Only the hash is kept, and each token works once."""

    __tablename__ = "refresh_tokens"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    used_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class Receipt(Base):
    """A saved receipt. The phone makes the id, so the same receipt keeps it everywhere."""

    __tablename__ = "receipts"
    __table_args__ = (Index("ix_receipts_user_id_change", "user_id", "change"),)

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    #: Shops are kept by name only: each phone has its own shop list.
    store_name: Mapped[str | None] = mapped_column(String(200))
    #: Local time as printed on the receipt, "YYYY-MM-DDTHH:mm".
    purchased_at: Mapped[str | None] = mapped_column(String(16))
    currency_code: Mapped[str] = mapped_column(String(3))
    total_minor: Mapped[int | None] = mapped_column(BigInteger)
    tax_minor: Mapped[int | None] = mapped_column(BigInteger)
    payment_method: Mapped[str | None] = mapped_column(String(32))
    source: Mapped[str] = mapped_column(String(16))
    language: Mapped[str | None] = mapped_column(String(16))
    script: Mapped[str | None] = mapped_column(String(16))
    note: Mapped[str | None] = mapped_column(Text)
    #: The phone's times. The newer `updated_at` wins when two phones changed the same receipt.
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    #: Deleted receipts stay as tombstones, so other phones learn about the delete.
    deleted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    change: Mapped[int] = mapped_column(BigInteger, server_default=change_number.next_value())

    items: Mapped[list["LineItem"]] = relationship(
        back_populates="receipt",
        cascade="all, delete-orphan",
        order_by="LineItem.position",
        lazy="selectin",
    )


class LineItem(Base):
    __tablename__ = "line_items"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True)
    receipt_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("receipts.id", ondelete="CASCADE"), index=True
    )
    position: Mapped[int]
    raw_name: Mapped[str] = mapped_column(String(200))
    name: Mapped[str] = mapped_column(String(200))
    #: Thousandths, so 0.812 kg is 812.
    quantity_milli: Mapped[int]
    unit: Mapped[str | None] = mapped_column(String(16))
    unit_price_minor: Mapped[int | None] = mapped_column(BigInteger)
    discount_minor: Mapped[int] = mapped_column(BigInteger)
    total_minor: Mapped[int] = mapped_column(BigInteger)
    #: One of the app's built-in categories; they are not stored here.
    category_id: Mapped[uuid.UUID | None]
    confidence: Mapped[float | None] = mapped_column(Float)
    source: Mapped[str] = mapped_column(String(16))

    receipt: Mapped[Receipt] = relationship(back_populates="items")
