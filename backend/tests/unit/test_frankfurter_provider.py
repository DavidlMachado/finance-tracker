from datetime import date
from decimal import Decimal

import httpx
import pytest

from app.rates.provider import FrankfurterProvider
from app.rates.types import ProviderUnavailable, Publication

BASE_URL = "https://example.test"
TODAY = date(2026, 12, 8)

PUBLICATION_BODY = (
    '{"amount": 1.0, "base": "EUR", "date": "2026-12-04", '
    '"rates": {"USD": 1.0532, "JPY": 162.81, "ISK": 150}}'
)


def make_provider(handler, today=TODAY):
    transport = httpx.MockTransport(handler)
    return FrankfurterProvider(
        base_url=BASE_URL,
        timeout_seconds=5.0,
        transport=transport,
        today=lambda: today,
    )


def json_response(text: str, status: int = 200) -> httpx.Response:
    return httpx.Response(
        status, content=text.encode(), headers={"content-type": "application/json"}
    )


@pytest.mark.unit
def test_past_date_requests_that_date_and_returns_publication_with_exact_decimals():
    requested_urls: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        requested_urls.append(str(request.url))
        return json_response(PUBLICATION_BODY)

    publication = make_provider(handler).publication(date(2026, 12, 5))

    assert requested_urls == ["https://example.test/2026-12-05"]
    assert publication == Publication(
        rate_date=date(2026, 12, 4),
        rates={
            "USD": Decimal("1.0532"),
            "JPY": Decimal("162.81"),
            "ISK": Decimal(150),
        },
    )
    assert publication.rates["USD"] == Decimal("1.0532")
    assert isinstance(publication.rates["USD"], Decimal)
    assert isinstance(publication.rates["JPY"], Decimal)
    assert isinstance(publication.rates["ISK"], Decimal)


@pytest.mark.unit
@pytest.mark.parametrize("on", [TODAY, date(2026, 12, 20)])
def test_today_and_future_date_request_latest(on):
    requested_urls: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        requested_urls.append(str(request.url))
        return json_response(PUBLICATION_BODY)

    make_provider(handler).publication(on)

    assert requested_urls == ["https://example.test/latest"]


@pytest.mark.unit
def test_404_returns_none():
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(404)

    assert make_provider(handler).publication(date(1990, 1, 1)) is None


@pytest.mark.unit
def test_500_raises_provider_unavailable():
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(500)

    with pytest.raises(ProviderUnavailable):
        make_provider(handler).publication(date(2026, 12, 5))


@pytest.mark.unit
def test_connect_error_raises_provider_unavailable():
    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("boom")

    with pytest.raises(ProviderUnavailable) as excinfo:
        make_provider(handler).publication(date(2026, 12, 5))
    assert isinstance(excinfo.value.__cause__, httpx.ConnectError)


@pytest.mark.unit
def test_read_timeout_raises_provider_unavailable():
    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ReadTimeout("too slow")

    with pytest.raises(ProviderUnavailable):
        make_provider(handler).publication(date(2026, 12, 5))


@pytest.mark.unit
@pytest.mark.parametrize(
    "text",
    [
        "{not json",
        '{"amount": 1.0, "base": "EUR", "rates": {"USD": 1.0}}',
        '{"amount": 1.0, "base": "EUR", "date": "not-a-date", "rates": {"USD": 1.0}}',
        '{"amount": 1.0, "base": "USD", "date": "2026-12-04", "rates": {"EUR": 1.0}}',
        '{"amount": 1.0, "base": "EUR", "date": "2026-12-04", "rates": {"USD": 0}}',
        '{"amount": 1.0, "base": "EUR", "date": "2026-12-04", "rates": {"USD": "abc"}}',
    ],
)
def test_malformed_body_raises_provider_unavailable(text):
    def handler(request: httpx.Request) -> httpx.Response:
        return json_response(text)

    with pytest.raises(ProviderUnavailable):
        make_provider(handler).publication(date(2026, 12, 5))


@pytest.mark.unit
def test_from_settings_uses_settings_values(monkeypatch):
    from app.config import settings

    monkeypatch.setattr(settings, "rates_provider_url", "https://configured.test")
    monkeypatch.setattr(settings, "rates_provider_timeout_seconds", 2.5)

    provider = FrankfurterProvider.from_settings()

    assert provider._base_url == "https://configured.test"
    assert provider._timeout_seconds == 2.5
