from datetime import date
from decimal import ROUND_HALF_UP, Decimal

import pytest
from sqlalchemy import select

from app.models import ExchangeRate, RateDateLookup

ENDPOINT = "/api/exchange-rates"
VALIDATION_MESSAGE = "Request validation failed"


def fetch_rate(client, source="EUR", target="USD", on="2026-12-04"):
    params = {"from": source, "to": target, "date": on}
    return client.get(ENDPOINT, params={k: v for k, v in params.items() if v is not None})


def assert_error(response, status: int, code: str) -> dict:
    assert response.status_code == status
    assert response.json().keys() == {"error"}
    error = response.json()["error"]
    assert error.keys() == {"code", "message", "details"}
    assert error["code"] == code
    return error


@pytest.mark.integration
def test_returns_ecb_rate_for_business_day(client):
    response = fetch_rate(client, on="2026-12-04")

    assert response.status_code == 200
    assert response.json() == {
        "from": "EUR",
        "to": "USD",
        "date": "2026-12-04",
        "rate": "1.05320000",
        "rate_date": "2026-12-04",
        "source": "ecb",
    }


@pytest.mark.integration
def test_weekend_uses_previous_publication(client):
    response = fetch_rate(client, on="2026-12-06")

    assert response.status_code == 200
    assert response.json()["date"] == "2026-12-06"
    assert response.json()["rate_date"] == "2026-12-04"
    assert response.json()["rate"] == "1.05320000"


@pytest.mark.integration
def test_cross_rate_has_eight_decimals_and_matches_decimal_computation(client):
    response = fetch_rate(client, source="USD", target="GBP", on="2026-12-04")
    expected = (Decimal("0.8321") / Decimal("1.0532")).quantize(
        Decimal("0.00000001"), rounding=ROUND_HALF_UP
    )

    assert response.status_code == 200
    assert response.json()["rate"] == format(expected, "f")
    assert len(response.json()["rate"].split(".")[1]) == 8


@pytest.mark.integration
def test_identity_rate_is_one_without_provider(client):
    response = fetch_rate(client, source="USD", target="USD", on="2026-12-05")

    assert response.status_code == 200
    assert response.json() == {
        "from": "USD",
        "to": "USD",
        "date": "2026-12-05",
        "rate": "1.00000000",
        "rate_date": "2026-12-05",
        "source": "identity",
    }


@pytest.mark.integration
def test_past_publication_is_cached_and_served_when_provider_is_down(
    client, db_session, fake_provider
):
    assert fetch_rate(client, on="2026-12-04").status_code == 200

    stored = db_session.execute(
        select(ExchangeRate.to_currency, ExchangeRate.rate).where(
            ExchangeRate.from_currency == "EUR",
            ExchangeRate.rate_date == date(2026, 12, 4),
        )
    ).all()
    assert {code: rate for code, rate in stored} == {
        "USD": Decimal("1.0532"),
        "GBP": Decimal("0.8321"),
        "JPY": Decimal("162.81"),
        "CHF": Decimal("0.9412"),
    }
    lookup = db_session.get(RateDateLookup, date(2026, 12, 4))
    assert lookup is not None
    assert lookup.rate_date == date(2026, 12, 4)

    fake_provider.unreachable = True
    response = fetch_rate(client, on="2026-12-04")

    assert response.status_code == 200
    assert response.json()["rate_date"] == "2026-12-04"


@pytest.mark.integration
def test_unsupported_from_currency_returns_400(client):
    error = assert_error(fetch_rate(client, source="XXX"), 400, "validation_error")

    assert error["message"] == VALIDATION_MESSAGE
    assert error["details"] == {"fields": {"from": "Unsupported currency"}}


@pytest.mark.integration
def test_lowercase_to_currency_returns_400(client):
    error = assert_error(fetch_rate(client, target="usd"), 400, "validation_error")

    assert error["details"] == {"fields": {"to": "Unsupported currency"}}


@pytest.mark.integration
@pytest.mark.parametrize("on", ["2026-13-01", "05-12-2026"])
def test_malformed_date_returns_400(client, on):
    error = assert_error(fetch_rate(client, on=on), 400, "validation_error")

    assert error["details"] == {"fields": {"date": "Invalid date, expected YYYY-MM-DD"}}


@pytest.mark.integration
@pytest.mark.parametrize("name", ["from", "to", "date"])
def test_missing_parameter_returns_400(client, name):
    params = {"from": "EUR", "to": "USD", "date": "2026-12-04"}
    del params[name]

    response = client.get(ENDPOINT, params=params)

    error = assert_error(response, 400, "validation_error")
    assert error["details"].keys() == {"fields"}
    assert error["details"]["fields"].keys() == {name}


@pytest.mark.integration
def test_provider_unreachable_for_uncached_past_date_returns_502(client, fake_provider):
    fake_provider.unreachable = True

    error = assert_error(fetch_rate(client, on="2026-12-03"), 502, "rate_unavailable")

    assert error["details"] == {"reason": "provider_unreachable"}


@pytest.mark.integration
def test_date_before_first_publication_returns_502(client):
    error = assert_error(fetch_rate(client, on="1998-12-31"), 502, "rate_unavailable")

    assert error["details"] == {"reason": "no_rate_for_date"}


@pytest.mark.integration
def test_today_falls_back_to_newest_cached_publication_when_provider_is_down(client, fake_provider):
    assert fetch_rate(client, on="2026-12-07").status_code == 200
    fake_provider.unreachable = True

    response = fetch_rate(client, on="2026-12-08")

    assert response.status_code == 200
    assert response.json() == {
        "from": "EUR",
        "to": "USD",
        "date": "2026-12-08",
        "rate": "1.05480000",
        "rate_date": "2026-12-07",
        "source": "ecb",
    }
