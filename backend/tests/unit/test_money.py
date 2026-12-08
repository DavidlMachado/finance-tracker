from decimal import Decimal

import pytest

from app.money import RATE_QUANT, format_rate, quantize_rate


@pytest.mark.unit
def test_rate_quant_has_eight_decimals():
    assert RATE_QUANT == Decimal("0.00000001")


@pytest.mark.unit
@pytest.mark.parametrize(
    ("value", "expected"),
    [
        (Decimal("0.123456785"), Decimal("0.12345679")),
        (Decimal("0.123456784"), Decimal("0.12345678")),
    ],
)
def test_quantize_rate_rounds_half_up(value, expected):
    assert quantize_rate(value) == expected


@pytest.mark.unit
@pytest.mark.parametrize(
    ("value", "expected"),
    [
        (Decimal("1"), "1.00000000"),
        (Decimal("0.9231"), "0.92310000"),
        (Decimal("17000.5"), "17000.50000000"),
        (Decimal("1E-8"), "0.00000001"),
        (Decimal("0.123456785"), "0.12345679"),
    ],
)
def test_format_rate_has_eight_decimals_and_no_exponent(value, expected):
    assert format_rate(value) == expected
