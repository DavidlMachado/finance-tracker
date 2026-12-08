from datetime import date
from decimal import Decimal

import pytest

from app.rates.dependencies import get_rate_provider, get_today
from app.rates.provider import FrankfurterProvider
from app.rates.service import RateResult
from app.routes.exchange_rates import rate_response


@pytest.mark.unit
def test_rate_response_for_ecb_result():
    result = RateResult(
        from_currency="EUR",
        to_currency="USD",
        date=date(2026, 12, 6),
        rate=Decimal("1.0532"),
        rate_date=date(2026, 12, 4),
        source="ecb",
    )

    assert rate_response(result) == {
        "from": "EUR",
        "to": "USD",
        "date": "2026-12-06",
        "rate": "1.05320000",
        "rate_date": "2026-12-04",
        "source": "ecb",
    }


@pytest.mark.unit
def test_rate_response_for_identity_result():
    result = RateResult(
        from_currency="USD",
        to_currency="USD",
        date=date(2026, 12, 5),
        rate=Decimal("1.00000000"),
        rate_date=date(2026, 12, 5),
        source="identity",
    )

    assert rate_response(result) == {
        "from": "USD",
        "to": "USD",
        "date": "2026-12-05",
        "rate": "1.00000000",
        "rate_date": "2026-12-05",
        "source": "identity",
    }


@pytest.mark.unit
def test_get_rate_provider_returns_frankfurter_provider():
    assert isinstance(get_rate_provider(), FrankfurterProvider)


@pytest.mark.unit
def test_get_today_returns_a_date():
    assert isinstance(get_today(), date)
