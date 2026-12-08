import json
from collections.abc import Callable
from datetime import UTC, date, datetime
from decimal import Decimal

import httpx

from app.config import settings
from app.rates.types import ProviderUnavailable, Publication


class FrankfurterProvider:
    """ECB reference rates from frankfurter.app (base EUR)."""

    def __init__(
        self,
        base_url: str,
        timeout_seconds: float,
        transport: httpx.BaseTransport | None = None,
        today: Callable[[], date] | None = None,
    ) -> None:
        self._base_url = base_url
        self._timeout_seconds = timeout_seconds
        self._transport = transport
        self._today = today or (lambda: datetime.now(UTC).date())

    @classmethod
    def from_settings(cls) -> "FrankfurterProvider":
        return cls(
            base_url=settings.rates_provider_url,
            timeout_seconds=settings.rates_provider_timeout_seconds,
        )

    def publication(self, on: date) -> Publication | None:
        if on >= self._today():
            url = f"{self._base_url}/latest"
        else:
            url = f"{self._base_url}/{on.isoformat()}"

        try:
            with httpx.Client(
                timeout=self._timeout_seconds,
                transport=self._transport,
                follow_redirects=True,
            ) as client:
                response = client.get(url)
        except httpx.HTTPError as exc:
            raise ProviderUnavailable(f"rate provider unreachable: {exc}") from exc

        if response.status_code == 404:
            return None
        if not response.is_success:
            raise ProviderUnavailable(f"rate provider answered HTTP {response.status_code}")

        return _parse_publication(response.content)


def _parse_publication(content: bytes) -> Publication:
    try:
        body = json.loads(content, parse_float=Decimal)
    except ValueError as exc:
        raise ProviderUnavailable("rate provider answered invalid JSON") from exc

    if not isinstance(body, dict):
        raise ProviderUnavailable("rate provider answered an unexpected body")
    if body.get("base") != "EUR":
        raise ProviderUnavailable("rate provider answered an unexpected base currency")

    try:
        rate_date = date.fromisoformat(body["date"])
    except (KeyError, TypeError, ValueError) as exc:
        raise ProviderUnavailable("rate provider answered an invalid date") from exc

    raw_rates = body.get("rates")
    if not isinstance(raw_rates, dict):
        raise ProviderUnavailable("rate provider answered without rates")

    rates: dict[str, Decimal] = {}
    for code, value in raw_rates.items():
        if isinstance(value, bool) or not isinstance(value, Decimal | int):
            raise ProviderUnavailable(f"rate provider answered a non-numeric rate for {code}")
        rate = Decimal(value)
        if rate <= 0:
            raise ProviderUnavailable(f"rate provider answered a non-positive rate for {code}")
        rates[code] = rate

    return Publication(rate_date=rate_date, rates=rates)
