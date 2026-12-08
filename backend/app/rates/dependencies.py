"""FastAPI dependencies for exchange rates. Overridable seams for tests and later issues."""

from datetime import date
from typing import Annotated

from fastapi import Depends
from sqlalchemy.orm import Session

from app.db import get_db
from app.rates.cache import SqlRateCache
from app.rates.provider import FrankfurterProvider
from app.rates.service import ExchangeRateService, utc_today
from app.rates.types import RateProvider


def get_rate_provider() -> RateProvider:
    return FrankfurterProvider.from_settings()


def get_today() -> date:
    return utc_today()


def get_exchange_rate_service(
    session: Annotated[Session, Depends(get_db)],
    provider: Annotated[RateProvider, Depends(get_rate_provider)],
    today: Annotated[date, Depends(get_today)],
) -> ExchangeRateService:
    return ExchangeRateService(SqlRateCache(session), provider, today=lambda: today)
