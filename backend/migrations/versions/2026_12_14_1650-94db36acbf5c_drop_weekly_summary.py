"""drop weekly summary

Revision ID: 94db36acbf5c
Revises: 75a6eda8ad04
Create Date: 2026-12-14 16:50:58.408896

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "94db36acbf5c"
down_revision: str | Sequence[str] | None = "75a6eda8ad04"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.drop_column("users", "weekly_summary")


def downgrade() -> None:
    # Accounts made without the column get false: nobody asked them.
    op.add_column(
        "users",
        sa.Column("weekly_summary", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    op.alter_column("users", "weekly_summary", server_default=None)
