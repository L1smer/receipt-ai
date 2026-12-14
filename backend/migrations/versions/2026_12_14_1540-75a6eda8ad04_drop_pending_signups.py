"""drop pending signups

Revision ID: 75a6eda8ad04
Revises: 55618a2364d4
Create Date: 2026-12-14 15:40:11.225260

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "75a6eda8ad04"
down_revision: str | Sequence[str] | None = "55618a2364d4"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.drop_table("pending_signups")


def downgrade() -> None:
    op.create_table(
        "pending_signups",
        sa.Column("email", sa.String(length=254), nullable=False),
        sa.Column("display_name", sa.String(length=50), nullable=False),
        sa.Column("weekly_summary", sa.Boolean(), nullable=False),
        sa.Column("code_hash", sa.String(length=64), nullable=True),
        sa.Column("code_sent_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("code_expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("wrong_codes", sa.Integer(), nullable=False),
        sa.Column("signup_token_hash", sa.String(length=64), nullable=True),
        sa.Column("signup_expires_at", sa.DateTime(timezone=True), nullable=True),
        sa.PrimaryKeyConstraint("email", name=op.f("pk_pending_signups")),
        sa.UniqueConstraint("signup_token_hash", name=op.f("uq_pending_signups_signup_token_hash")),
    )
