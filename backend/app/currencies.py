"""Fixed ECB reference currency list.

Hardcoded on purpose: reused by every issue for validation. GET /api/currencies
(issue #5) serves this same list.
"""

CURRENCIES: dict[str, str] = {  # code -> English name, sorted by code
    "AUD": "Australian Dollar",
    "BGN": "Bulgarian Lev",
    "BRL": "Brazilian Real",
    "CAD": "Canadian Dollar",
    "CHF": "Swiss Franc",
    "CNY": "Chinese Yuan",
    "CZK": "Czech Koruna",
    "DKK": "Danish Krone",
    "EUR": "Euro",
    "GBP": "British Pound",
    "HKD": "Hong Kong Dollar",
    "HUF": "Hungarian Forint",
    "IDR": "Indonesian Rupiah",
    "ILS": "Israeli New Shekel",
    "INR": "Indian Rupee",
    "ISK": "Icelandic Krona",
    "JPY": "Japanese Yen",
    "KRW": "South Korean Won",
    "MXN": "Mexican Peso",
    "MYR": "Malaysian Ringgit",
    "NOK": "Norwegian Krone",
    "NZD": "New Zealand Dollar",
    "PHP": "Philippine Peso",
    "PLN": "Polish Zloty",
    "RON": "Romanian Leu",
    "SEK": "Swedish Krona",
    "SGD": "Singapore Dollar",
    "THB": "Thai Baht",
    "TRY": "Turkish Lira",
    "USD": "US Dollar",
    "ZAR": "South African Rand",
}
CURRENCY_CODES: frozenset[str] = frozenset(CURRENCIES)


def is_supported(code: str) -> bool:
    """Return True when ``code`` is one of the supported ISO 4217 codes (exact match, uppercase)."""
    return code in CURRENCY_CODES


def currencies_out() -> dict:
    """Body of GET /api/currencies: the fixed list sorted by code, with its total."""
    return {
        "items": [{"code": code, "name": name} for code, name in sorted(CURRENCIES.items())],
        "total": len(CURRENCIES),
    }
