from datetime import date, datetime

import pytest
from pydantic import BaseModel, ValidationError

from app.validation import CurrencyCode, IsoDate, check_currency, parse_iso_date


class M(BaseModel):
    d: IsoDate
    c: CurrencyCode


@pytest.mark.unit
@pytest.mark.parametrize(
    "value",
    ["2026-12-05", date(2026, 12, 5)],
)
def test_parse_iso_date_accepts_valid_input(value):
    assert parse_iso_date(value) == date(2026, 12, 5)


@pytest.mark.unit
@pytest.mark.parametrize(
    "value",
    [
        "2026-2-5",
        "2026-02-30",
        "20261205",
        "2026-12-05T00:00:00",
        20261205,
        None,
        datetime(2026, 12, 5, 10, 0),
    ],
)
def test_parse_iso_date_rejects_invalid_input(value):
    with pytest.raises(ValueError, match="Invalid date, expected YYYY-MM-DD"):
        parse_iso_date(value)


@pytest.mark.unit
def test_check_currency_accepts_supported_code():
    assert check_currency("EUR") == "EUR"


@pytest.mark.unit
@pytest.mark.parametrize("value", ["eur", " EUR", "XXX", 1, None])
def test_check_currency_rejects_invalid_input(value):
    with pytest.raises(ValueError, match="Unsupported currency"):
        check_currency(value)


@pytest.mark.unit
def test_annotated_types_validate_in_pydantic_model():
    model = M(d="2026-12-05", c="EUR")
    assert model.d == date(2026, 12, 5)
    assert model.c == "EUR"


@pytest.mark.unit
@pytest.mark.parametrize(
    ("payload", "bad_field"),
    [
        ({"d": "2026-02-30", "c": "EUR"}, "d"),
        ({"d": "2026-12-05", "c": "eur"}, "c"),
        ({"d": None, "c": "EUR"}, "d"),
        ({"d": "2026-12-05", "c": None}, "c"),
    ],
)
def test_annotated_types_reject_bad_input_in_pydantic_model(payload, bad_field):
    with pytest.raises(ValidationError) as exc_info:
        M(**payload)
    assert exc_info.value.errors()[0]["loc"] == (bad_field,)
