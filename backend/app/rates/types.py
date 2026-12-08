from collections.abc import Mapping
from dataclasses import dataclass
from datetime import date
from decimal import Decimal
from typing import Protocol


@dataclass(frozen=True)
class Publication:
    """One ECB publication: units of each currency per 1 EUR, published on rate_date.

    EUR itself not included.
    """

    rate_date: date
    rates: Mapping[str, Decimal]


class ProviderUnavailable(Exception):
    """The rate provider could not be reached or answered badly."""


class RateProvider(Protocol):
    def publication(self, on: date) -> Publication | None:
        """Newest publication on or before `on`. None when none exists (e.g. before 1999-01-04).
        Raises ProviderUnavailable when unreachable."""


class RateCache(Protocol):
    def lookup_rate_date(self, requested: date) -> date | None: ...
    def publication(self, rate_date: date) -> dict[str, Decimal] | None: ...
    def newest_publication_on_or_before(
        self, on: date
    ) -> tuple[date, dict[str, Decimal]] | None: ...
    def save_publication(self, rate_date: date, rates: Mapping[str, Decimal]) -> None: ...
    def save_lookup(self, requested: date, rate_date: date) -> None: ...
