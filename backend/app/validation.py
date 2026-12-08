"""Reusable Pydantic-annotated types for query params and bodies."""

import re
from datetime import date, datetime
from typing import Annotated

from pydantic import BeforeValidator

from app.currencies import CURRENCY_CODES

ISO_DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")

_DATE_ERROR = "Invalid date, expected YYYY-MM-DD"


def parse_iso_date(value: object) -> date:
    """Accept a ``date`` or a strict ``YYYY-MM-DD`` string; reject everything else."""
    if isinstance(value, datetime):
        raise ValueError(_DATE_ERROR)
    if isinstance(value, date):
        return value
    if isinstance(value, str) and ISO_DATE_RE.fullmatch(value):
        try:
            return date.fromisoformat(value)
        except ValueError as exc:
            raise ValueError(_DATE_ERROR) from exc
    raise ValueError(_DATE_ERROR)


def check_currency(value: object) -> str:
    """Accept only an exact, uppercase supported currency code (no trimming or normalising)."""
    if isinstance(value, str) and value in CURRENCY_CODES:
        return value
    raise ValueError("Unsupported currency")


IsoDate = Annotated[date, BeforeValidator(parse_iso_date)]
CurrencyCode = Annotated[str, BeforeValidator(check_currency)]
