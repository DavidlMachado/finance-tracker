from types import SimpleNamespace

import pytest

from app.currencies import currencies_out
from app.settings.service import settings_out

CONTRACT_CODES = [
    "AUD", "BGN", "BRL", "CAD", "CHF", "CNY", "CZK", "DKK", "EUR", "GBP", "HKD", "HUF",
    "IDR", "ILS", "INR", "ISK", "JPY", "KRW", "MXN", "MYR", "NOK", "NZD", "PHP", "PLN",
    "RON", "SEK", "SGD", "THB", "TRY", "USD", "ZAR",
]  # fmt: skip


@pytest.mark.unit
def test_currencies_out_has_the_31_contract_codes_sorted_and_unique():
    body = currencies_out()
    codes = [item["code"] for item in body["items"]]

    assert body["total"] == 31
    assert len(body["items"]) == 31
    assert codes == CONTRACT_CODES
    assert codes == sorted(codes)
    assert len(set(codes)) == len(codes)


@pytest.mark.unit
def test_currency_items_have_exactly_code_and_a_non_empty_name():
    items = currencies_out()["items"]

    for item in items:
        assert set(item) == {"code", "name"}
        assert item["name"]
    assert {"code": "EUR", "name": "Euro"} in items


@pytest.mark.unit
def test_settings_out_returns_base_currency():
    settings = SimpleNamespace(base_currency="USD")

    assert settings_out(settings) == {"base_currency": "USD"}
