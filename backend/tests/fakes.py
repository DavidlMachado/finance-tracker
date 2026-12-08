"""Shared test doubles for the exchange rate service."""

from collections.abc import Mapping
from datetime import date
from decimal import Decimal

from app.rates.types import ProviderUnavailable, Publication

SAMPLE_PUBLICATIONS: dict[date, dict[str, Decimal]] = {
    date(1999, 1, 4): {"USD": Decimal("1.1789")},
    date(2026, 12, 3): {
        "USD": Decimal("1.0519"),
        "GBP": Decimal("0.8305"),
        "JPY": Decimal("162.40"),
        "CHF": Decimal("0.9409"),
    },
    date(2026, 12, 4): {
        "USD": Decimal("1.0532"),
        "GBP": Decimal("0.8321"),
        "JPY": Decimal("162.81"),
        "CHF": Decimal("0.9412"),
    },
    date(2026, 12, 7): {
        "USD": Decimal("1.0548"),
        "GBP": Decimal("0.8336"),
        "JPY": Decimal("163.02"),
        "CHF": Decimal("0.9418"),
    },
}


class FakeRateProvider:
    """In-memory provider. publications: {rate_date: {code: Decimal}}."""

    def __init__(
        self,
        publications: Mapping[date, Mapping[str, Decimal]] | None = None,
        unreachable: bool = False,
    ) -> None:
        self._publications: dict[date, dict[str, Decimal]] = {
            rate_date: dict(rates) for rate_date, rates in (publications or {}).items()
        }
        self.calls: list[date] = []
        self.unreachable = unreachable

    def publication(self, on: date) -> Publication | None:
        self.calls.append(on)
        if self.unreachable:
            raise ProviderUnavailable("provider is unreachable")
        candidates = [rate_date for rate_date in self._publications if rate_date <= on]
        if not candidates:
            return None
        newest = max(candidates)
        return Publication(rate_date=newest, rates=dict(self._publications[newest]))


class InMemoryRateCache:
    """Dict-backed RateCache with the same rules as SqlRateCache."""

    def __init__(self) -> None:
        self.publications: dict[date, dict[str, Decimal]] = {}
        self.lookups: dict[date, date] = {}

    def lookup_rate_date(self, requested: date) -> date | None:
        return self.lookups.get(requested)

    def publication(self, rate_date: date) -> dict[str, Decimal] | None:
        rates = self.publications.get(rate_date)
        return dict(rates) if rates else None

    def newest_publication_on_or_before(self, on: date) -> tuple[date, dict[str, Decimal]] | None:
        candidates = [
            rate_date for rate_date, rates in self.publications.items() if rate_date <= on and rates
        ]
        if not candidates:
            return None
        newest = max(candidates)
        return newest, dict(self.publications[newest])

    def save_publication(self, rate_date: date, rates: Mapping[str, Decimal]) -> None:
        values = {code: rate for code, rate in rates.items() if code != "EUR"}
        if not values:
            return
        stored = self.publications.setdefault(rate_date, {})
        for code, rate in values.items():
            stored.setdefault(code, rate)

    def save_lookup(self, requested: date, rate_date: date) -> None:
        if rate_date > requested:
            raise ValueError("rate_date must not be after the requested date")
        self.lookups.setdefault(requested, rate_date)
