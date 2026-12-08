"""GET /api/exchange-rates."""

from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.db import get_db
from app.money import format_rate
from app.rates.dependencies import get_exchange_rate_service
from app.rates.service import ExchangeRateService, RateResult
from app.validation import CurrencyCode, IsoDate

router = APIRouter(prefix="/api", tags=["exchange-rates"])


def rate_response(result: RateResult) -> dict[str, str]:
    return {
        "from": result.from_currency,
        "to": result.to_currency,
        "date": result.date.isoformat(),
        "rate": format_rate(result.rate),
        "rate_date": result.rate_date.isoformat(),
        "source": result.source,
    }


@router.get("/exchange-rates")
def get_exchange_rate(
    from_currency: Annotated[CurrencyCode, Query(alias="from")],
    to_currency: Annotated[CurrencyCode, Query(alias="to")],
    on: Annotated[IsoDate, Query(alias="date")],
    service: Annotated[ExchangeRateService, Depends(get_exchange_rate_service)],
    session: Annotated[Session, Depends(get_db)],
) -> dict[str, str]:
    result = service.get_rate(from_currency, to_currency, on)
    session.commit()  # persist cache rows written by the service
    return rate_response(result)
