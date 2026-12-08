from datetime import date
from decimal import ROUND_HALF_UP, Decimal

import pytest

from app.errors import ApiError
from app.rates.service import (
    ExchangeRateService,
    RateUnavailable,
    cross_rate,
    utc_today,
)
from app.rates.types import Publication
from tests.fakes import SAMPLE_PUBLICATIONS, FakeRateProvider, InMemoryRateCache

TODAY = date(2026, 12, 8)
RATE_QUANT = Decimal("0.00000001")


def make_service(cache, provider):
    return ExchangeRateService(cache=cache, provider=provider, today=lambda: TODAY)


def seed_cache(cache, rate_date, rates):
    cache.publications[rate_date] = dict(rates)


@pytest.mark.unit
def test_weekend_date_uses_previous_business_day_and_stores_lookup():
    cache = InMemoryRateCache()
    provider = FakeRateProvider(SAMPLE_PUBLICATIONS)
    service = make_service(cache, provider)

    result = service.get_rate("EUR", "USD", date(2026, 12, 6))

    assert result.rate_date == date(2026, 12, 4)
    assert result.source == "ecb"
    assert result.date == date(2026, 12, 6)
    assert cache.lookups == {date(2026, 12, 6): date(2026, 12, 4)}
    assert set(cache.publications) == {date(2026, 12, 4)}


@pytest.mark.unit
def test_future_date_uses_newest_publication_and_stores_no_lookup():
    cache = InMemoryRateCache()
    provider = FakeRateProvider(SAMPLE_PUBLICATIONS)
    service = make_service(cache, provider)

    result = service.get_rate("EUR", "USD", date(2027, 1, 15))

    assert provider.calls == [date(2027, 1, 15)]
    assert result.rate_date == date(2026, 12, 7)
    assert cache.lookups == {}


@pytest.mark.unit
def test_past_date_is_served_from_cache_without_calling_provider_again():
    cache = InMemoryRateCache()
    provider = FakeRateProvider(SAMPLE_PUBLICATIONS)
    service = make_service(cache, provider)

    first = service.get_rate("EUR", "USD", date(2026, 12, 4))
    calls_after_first = list(provider.calls)
    second = service.get_rate("EUR", "USD", date(2026, 12, 4))

    assert provider.calls == calls_after_first
    assert len(calls_after_first) == 1
    assert first == second
    assert cache.lookups == {date(2026, 12, 4): date(2026, 12, 4)}


@pytest.mark.unit
def test_past_date_with_preseeded_cache_answers_while_provider_is_unreachable():
    cache = InMemoryRateCache()
    cache.lookups[date(2026, 12, 4)] = date(2026, 12, 4)
    seed_cache(cache, date(2026, 12, 4), SAMPLE_PUBLICATIONS[date(2026, 12, 4)])
    provider = FakeRateProvider(SAMPLE_PUBLICATIONS, unreachable=True)
    service = make_service(cache, provider)

    result = service.get_rate("EUR", "USD", date(2026, 12, 4))

    assert result.rate == Decimal("1.05320000")
    assert result.rate_date == date(2026, 12, 4)
    assert provider.calls == []


@pytest.mark.unit
def test_today_always_calls_provider_and_stores_no_lookup():
    cache = InMemoryRateCache()
    provider = FakeRateProvider(SAMPLE_PUBLICATIONS)
    service = make_service(cache, provider)

    service.get_rate("EUR", "USD", TODAY)
    service.get_rate("EUR", "USD", TODAY)

    assert provider.calls == [TODAY, TODAY]
    assert cache.lookups == {}


@pytest.mark.unit
def test_unreachable_provider_for_today_falls_back_to_newest_cached_publication():
    cache = InMemoryRateCache()
    seed_cache(cache, date(2026, 12, 4), SAMPLE_PUBLICATIONS[date(2026, 12, 4)])
    provider = FakeRateProvider(SAMPLE_PUBLICATIONS, unreachable=True)
    service = make_service(cache, provider)

    result = service.get_rate("EUR", "USD", TODAY)

    assert result.rate_date == date(2026, 12, 4)
    assert result.source == "ecb"
    assert cache.lookups == {}


@pytest.mark.unit
def test_unreachable_provider_for_today_with_empty_cache_is_unavailable():
    cache = InMemoryRateCache()
    provider = FakeRateProvider(SAMPLE_PUBLICATIONS, unreachable=True)
    service = make_service(cache, provider)

    with pytest.raises(RateUnavailable) as excinfo:
        service.get_rate("EUR", "USD", TODAY)

    assert excinfo.value.reason == "provider_unreachable"


@pytest.mark.unit
def test_uncached_past_date_has_no_fallback_when_provider_is_unreachable():
    cache = InMemoryRateCache()
    seed_cache(cache, date(2026, 12, 4), SAMPLE_PUBLICATIONS[date(2026, 12, 4)])
    provider = FakeRateProvider(SAMPLE_PUBLICATIONS, unreachable=True)
    service = make_service(cache, provider)

    with pytest.raises(RateUnavailable) as excinfo:
        service.get_rate("EUR", "USD", date(2026, 12, 5))

    error = excinfo.value
    assert isinstance(error, ApiError)
    assert error.status_code == 502
    assert error.code == "rate_unavailable"
    assert error.details == {"reason": "provider_unreachable"}
    assert cache.lookups == {}


@pytest.mark.unit
def test_date_before_first_ecb_publication_is_no_rate_and_provider_not_called():
    cache = InMemoryRateCache()
    provider = FakeRateProvider(SAMPLE_PUBLICATIONS)
    service = make_service(cache, provider)

    with pytest.raises(RateUnavailable) as excinfo:
        service.get_rate("EUR", "USD", date(1998, 12, 31))

    assert excinfo.value.reason == "no_rate_for_date"
    assert provider.calls == []


@pytest.mark.unit
def test_provider_without_publication_is_no_rate_for_date():
    cache = InMemoryRateCache()
    provider = FakeRateProvider({})
    service = make_service(cache, provider)

    with pytest.raises(RateUnavailable) as excinfo:
        service.get_rate("EUR", "USD", date(2000, 1, 3))

    assert excinfo.value.reason == "no_rate_for_date"
    assert cache.publications == {}


@pytest.mark.unit
@pytest.mark.parametrize("on", [date(1990, 1, 1), date(2030, 6, 1)])
def test_identity_rate_is_one_without_provider_call(on):
    cache = InMemoryRateCache()
    provider = FakeRateProvider(SAMPLE_PUBLICATIONS)
    service = make_service(cache, provider)

    result = service.get_rate("USD", "USD", on)

    assert result.rate == Decimal("1.00000000")
    assert result.rate_date == on
    assert result.date == on
    assert result.source == "identity"
    assert provider.calls == []


@pytest.mark.unit
def test_direct_eur_to_usd_rate_has_eight_decimals():
    service = make_service(InMemoryRateCache(), FakeRateProvider(SAMPLE_PUBLICATIONS))

    result = service.get_rate("EUR", "USD", date(2026, 12, 4))

    assert result.rate == Decimal("1.05320000")


@pytest.mark.unit
def test_inverse_usd_to_eur_rate_is_quantized_reciprocal():
    service = make_service(InMemoryRateCache(), FakeRateProvider(SAMPLE_PUBLICATIONS))

    result = service.get_rate("USD", "EUR", date(2026, 12, 4))

    assert result.rate == Decimal("0.94948728")
    assert result.source == "ecb"


@pytest.mark.unit
def test_cross_rate_is_rounded_half_up_to_eight_decimals():
    service = make_service(InMemoryRateCache(), FakeRateProvider(SAMPLE_PUBLICATIONS))

    result = service.get_rate("GBP", "JPY", date(2026, 12, 4))

    expected = (Decimal("162.81") / Decimal("0.8321")).quantize(RATE_QUANT, ROUND_HALF_UP)
    assert result.rate == expected
    assert result.rate == Decimal("195.66157914")


@pytest.mark.unit
def test_cross_rate_half_way_case_rounds_up_not_to_even():
    # 0.00000001 / 2 = 0.000000005: half-up gives 0.00000001, half-even would give 0.
    rates = {"USD": Decimal("2"), "GBP": Decimal("0.00000001")}

    assert cross_rate(rates, "USD", "GBP") == Decimal("0.00000001")


@pytest.mark.unit
def test_cross_rate_returns_none_for_missing_currency():
    rates = {"USD": Decimal("1.05")}

    assert cross_rate(rates, "EUR", "GBP") is None
    assert cross_rate(rates, "GBP", "USD") is None


@pytest.mark.unit
def test_currency_missing_from_publication_is_no_rate_for_date():
    service = make_service(InMemoryRateCache(), FakeRateProvider(SAMPLE_PUBLICATIONS))

    with pytest.raises(RateUnavailable) as excinfo:
        service.get_rate("EUR", "BGN", date(2026, 12, 4))

    assert excinfo.value.reason == "no_rate_for_date"


@pytest.mark.unit
def test_provider_publication_dated_after_requested_date_is_rejected_and_nothing_stored():
    class FutureDatedProvider(FakeRateProvider):
        def publication(self, on):
            self.calls.append(on)
            return Publication(
                rate_date=date(2026, 12, 7), rates=SAMPLE_PUBLICATIONS[date(2026, 12, 7)]
            )

    cache = InMemoryRateCache()
    provider = FutureDatedProvider()
    service = make_service(cache, provider)

    with pytest.raises(RateUnavailable) as excinfo:
        service.get_rate("EUR", "USD", date(2026, 12, 6))

    assert excinfo.value.reason == "no_rate_for_date"
    assert cache.publications == {}
    assert cache.lookups == {}


@pytest.mark.unit
def test_unsupported_codes_in_provider_publication_are_not_stored():
    cache = InMemoryRateCache()
    rates = {**SAMPLE_PUBLICATIONS[date(2026, 12, 4)], "XAU": Decimal("0.00045")}
    provider = FakeRateProvider({date(2026, 12, 4): rates})
    service = make_service(cache, provider)

    with pytest.raises(RateUnavailable) as excinfo:
        service.get_rate("EUR", "XAU", date(2026, 12, 4))

    assert excinfo.value.reason == "no_rate_for_date"
    stored = cache.publications[date(2026, 12, 4)]
    assert "XAU" not in stored
    assert "EUR" not in stored
    assert stored == SAMPLE_PUBLICATIONS[date(2026, 12, 4)]


@pytest.mark.unit
def test_utc_today_returns_a_date():
    assert isinstance(utc_today(), date)
