"""Exchange rate lookup: cache first for past dates, provider otherwise, cross rates via EUR."""

from collections.abc import Callable, Mapping
from dataclasses import dataclass
from datetime import UTC, date, datetime
from decimal import Decimal, localcontext
from typing import Literal

from app.currencies import CURRENCY_CODES
from app.errors import ApiError
from app.money import quantize_rate
from app.rates.types import ProviderUnavailable, RateCache, RateProvider

FIRST_ECB_DATE = date(1999, 1, 4)
BASE_CODE = "EUR"

_MESSAGES: dict[str, str] = {
    "provider_unreachable": "The exchange rate provider is unreachable",
    "no_rate_for_date": "No exchange rate exists for this date",
}


class RateUnavailable(ApiError):
    def __init__(self, reason: Literal["provider_unreachable", "no_rate_for_date"]) -> None:
        super().__init__(502, "rate_unavailable", _MESSAGES[reason], {"reason": reason})
        self.reason = reason


@dataclass(frozen=True)
class RateResult:
    from_currency: str
    to_currency: str
    date: date
    rate: Decimal
    rate_date: date
    source: Literal["ecb", "identity"]


def utc_today() -> date:
    return datetime.now(UTC).date()


def cross_rate(
    eur_rates: Mapping[str, Decimal], from_currency: str, to_currency: str
) -> Decimal | None:
    """Rate from_currency -> to_currency, from ECB rates given as units per 1 EUR.

    EUR may be absent from eur_rates and counts as 1. Returns None when a currency is missing.
    """
    if from_currency == BASE_CODE:
        from_units = Decimal(1)
    elif from_currency in eur_rates:
        from_units = eur_rates[from_currency]
    else:
        return None
    if to_currency == BASE_CODE:
        to_units = Decimal(1)
    elif to_currency in eur_rates:
        to_units = eur_rates[to_currency]
    else:
        return None
    with localcontext() as ctx:
        ctx.prec = 28
        return quantize_rate(to_units / from_units)


class ExchangeRateService:
    def __init__(
        self,
        cache: RateCache,
        provider: RateProvider,
        today: Callable[[], date] = utc_today,
    ) -> None:
        self._cache = cache
        self._provider = provider
        self._today = today

    def get_rate(self, from_currency: str, to_currency: str, on: date) -> RateResult:
        if from_currency == to_currency:
            return RateResult(
                from_currency=from_currency,
                to_currency=to_currency,
                date=on,
                rate=Decimal("1.00000000"),
                rate_date=on,
                source="identity",
            )
        if on < FIRST_ECB_DATE:
            raise RateUnavailable("no_rate_for_date")

        today = self._today()
        if on < today:
            rate_date = self._cache.lookup_rate_date(on)
            if rate_date is not None:
                cached_rates = self._cache.publication(rate_date)
                if cached_rates is not None:
                    return self._answer(from_currency, to_currency, on, rate_date, cached_rates)

        try:
            pub = self._provider.publication(on)
        except ProviderUnavailable as exc:
            if on < today:
                raise RateUnavailable("provider_unreachable") from exc
            fallback = self._cache.newest_publication_on_or_before(on)
            if fallback is None:
                raise RateUnavailable("provider_unreachable") from exc
            fallback_date, fallback_rates = fallback
            return self._answer(from_currency, to_currency, on, fallback_date, fallback_rates)

        if pub is None or pub.rate_date > on:
            raise RateUnavailable("no_rate_for_date")

        filtered = {
            code: rate
            for code, rate in pub.rates.items()
            if code in CURRENCY_CODES and code != BASE_CODE
        }
        self._cache.save_publication(pub.rate_date, filtered)
        if on < today:
            self._cache.save_lookup(on, pub.rate_date)
        return self._answer(from_currency, to_currency, on, pub.rate_date, filtered)

    def _answer(
        self,
        from_currency: str,
        to_currency: str,
        on: date,
        rate_date: date,
        rates: Mapping[str, Decimal],
    ) -> RateResult:
        rate = cross_rate(rates, from_currency, to_currency)
        if rate is None:
            raise RateUnavailable("no_rate_for_date")
        return RateResult(
            from_currency=from_currency,
            to_currency=to_currency,
            date=on,
            rate=rate,
            rate_date=rate_date,
            source="ecb",
        )
