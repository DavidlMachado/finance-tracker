"""exchange rate cache

Revision ID: 0002
Revises: 0001
Create Date: 2026-12-08

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0002"
down_revision: str | None = "0001"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "exchange_rates",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("from_currency", sa.String(length=3), nullable=False),
        sa.Column("to_currency", sa.String(length=3), nullable=False),
        sa.Column("rate_date", sa.Date(), nullable=False),
        sa.Column("rate", sa.Numeric(precision=18, scale=8), nullable=False),
        sa.CheckConstraint("rate > 0", name="ck_exchange_rates_rate_positive"),
        sa.PrimaryKeyConstraint("id", name="pk_exchange_rates"),
        sa.UniqueConstraint(
            "from_currency", "to_currency", "rate_date", name="uq_exchange_rates_pair_date"
        ),
    )
    op.create_table(
        "rate_date_lookups",
        sa.Column("requested_date", sa.Date(), nullable=False),
        sa.Column("rate_date", sa.Date(), nullable=False),
        sa.CheckConstraint(
            "rate_date <= requested_date",
            name="ck_rate_date_lookups_rate_date_not_after_requested",
        ),
        sa.PrimaryKeyConstraint("requested_date", name="pk_rate_date_lookups"),
    )


def downgrade() -> None:
    op.drop_table("rate_date_lookups")
    op.drop_table("exchange_rates")
