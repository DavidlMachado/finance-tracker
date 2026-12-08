from datetime import date
from decimal import Decimal

from sqlalchemy import CheckConstraint, Date, Numeric, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base


class ExchangeRate(Base):
    """One ECB publication value: 1 `from_currency` = `rate` `to_currency` on `rate_date`.
    We store EUR -> X rows (the ECB reference rates); other pairs are computed."""

    __tablename__ = "exchange_rates"

    id: Mapped[int] = mapped_column(primary_key=True)
    from_currency: Mapped[str] = mapped_column(String(3))
    to_currency: Mapped[str] = mapped_column(String(3))
    rate_date: Mapped[date] = mapped_column(Date)
    rate: Mapped[Decimal] = mapped_column(Numeric(18, 8))

    __table_args__ = (
        UniqueConstraint(
            "from_currency", "to_currency", "rate_date", name="uq_exchange_rates_pair_date"
        ),
        CheckConstraint("rate > 0", name="rate_positive"),
    )


class RateDateLookup(Base):
    """Requested date D -> the ECB publication date that answers it.

    Stored only for D before today (UTC)."""

    __tablename__ = "rate_date_lookups"

    requested_date: Mapped[date] = mapped_column(Date, primary_key=True)
    rate_date: Mapped[date] = mapped_column(Date)

    __table_args__ = (
        CheckConstraint("rate_date <= requested_date", name="rate_date_not_after_requested"),
    )
