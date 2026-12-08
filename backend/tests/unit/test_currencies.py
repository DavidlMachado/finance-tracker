import pytest

from app.currencies import CURRENCIES, CURRENCY_CODES, is_supported

EXPECTED_CODES = [
    "AUD", "BGN", "BRL", "CAD", "CHF", "CNY", "CZK", "DKK", "EUR", "GBP", "HKD", "HUF",
    "IDR", "ILS", "INR", "ISK", "JPY", "KRW", "MXN", "MYR", "NOK", "NZD", "PHP", "PLN",
    "RON", "SEK", "SGD", "THB", "TRY", "USD", "ZAR",
]  # fmt: skip


@pytest.mark.unit
def test_currencies_are_exactly_the_ecb_list():
    assert len(EXPECTED_CODES) == 31
    assert list(CURRENCIES) == EXPECTED_CODES
    assert CURRENCY_CODES == frozenset(EXPECTED_CODES)


@pytest.mark.unit
def test_currency_keys_are_sorted():
    assert list(CURRENCIES) == sorted(CURRENCIES)


@pytest.mark.unit
def test_every_currency_has_a_name_and_a_three_letter_uppercase_code():
    for code, name in CURRENCIES.items():
        assert name
        assert len(code) == 3
        assert code.isascii()
        assert code.isalpha()
        assert code.isupper()


@pytest.mark.unit
def test_is_supported_is_exact_match():
    assert is_supported("USD") is True
    assert is_supported("usd") is False
    assert is_supported("XXX") is False
