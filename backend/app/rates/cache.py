"""Database cache of ECB publications and requested-date lookups."""

from collections.abc import Mapping
from datetime import date
from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.models import ExchangeRate, RateDateLookup

BASE_CODE = "EUR"


class SqlRateCache:
    """Database cache of ECB publications (EUR -> X rows) and D -> rate_date lookups."""

    def __init__(self, session: Session) -> None:
        self._session = session

    def lookup_rate_date(self, requested: date) -> date | None:
        return self._session.execute(
            select(RateDateLookup.rate_date).where(RateDateLookup.requested_date == requested)
        ).scalar_one_or_none()

    def publication(self, rate_date: date) -> dict[str, Decimal] | None:
        return self._rates_on(rate_date) or None

    def _rates_on(self, rate_date: date) -> dict[str, Decimal]:
        rows = self._session.execute(
            select(ExchangeRate.to_currency, ExchangeRate.rate).where(
                ExchangeRate.from_currency == BASE_CODE,
                ExchangeRate.rate_date == rate_date,
            )
        ).all()
        return {code: rate for code, rate in rows}

    def newest_publication_on_or_before(self, on: date) -> tuple[date, dict[str, Decimal]] | None:
        newest = self._session.execute(
            select(func.max(ExchangeRate.rate_date)).where(
                ExchangeRate.from_currency == BASE_CODE,
                ExchangeRate.rate_date <= on,
            )
        ).scalar_one()
        if newest is None:
            return None
        return newest, self._rates_on(newest)

    def save_publication(self, rate_date: date, rates: Mapping[str, Decimal]) -> None:
        values = [
            {
                "from_currency": BASE_CODE,
                "to_currency": code,
                "rate_date": rate_date,
                "rate": rate,
            }
            for code, rate in rates.items()
            if code != BASE_CODE
        ]
        if not values:
            return
        statement = (
            insert(ExchangeRate)
            .values(values)
            .on_conflict_do_nothing(constraint="uq_exchange_rates_pair_date")
        )
        self._session.execute(statement)
        self._session.flush()

    def save_lookup(self, requested: date, rate_date: date) -> None:
        if rate_date > requested:
            raise ValueError("rate_date must not be after the requested date")
        statement = (
            insert(RateDateLookup)
            .values(requested_date=requested, rate_date=rate_date)
            .on_conflict_do_nothing(index_elements=["requested_date"])
        )
        self._session.execute(statement)
        self._session.flush()
