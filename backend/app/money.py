"""Money and rate helpers. Never use float for amounts or rates."""

from decimal import ROUND_HALF_UP, Decimal

RATE_QUANT = Decimal("0.00000001")


def quantize_rate(value: Decimal) -> Decimal:
    """Quantize a rate to 8 decimal places, rounding half up."""
    return value.quantize(RATE_QUANT, rounding=ROUND_HALF_UP)


def format_rate(value: Decimal) -> str:
    """Format a rate with exactly 8 decimals and no exponent, e.g. "0.92310000"."""
    return format(quantize_rate(value), "f")
