from datetime import date
from decimal import Decimal

import pytest
from alembic.autogenerate import compare_metadata
from alembic.migration import MigrationContext
from sqlalchemy.exc import IntegrityError

from app.models import Base, ExchangeRate, RateDateLookup
from app.rates.cache import SqlRateCache


@pytest.mark.integration
def test_save_publication_then_publication_keeps_precision(db_session):
    cache = SqlRateCache(db_session)
    cache.save_publication(
        date(2026, 12, 3),
        {"USD": Decimal("1.0532"), "JPY": Decimal("16245.12345678"), "EUR": Decimal("1")},
    )

    rates = cache.publication(date(2026, 12, 3))

    assert rates == {"USD": Decimal("1.0532"), "JPY": Decimal("16245.12345678")}
    assert rates["JPY"] == Decimal("16245.12345678")


@pytest.mark.integration
def test_save_publication_twice_keeps_first_value(db_session):
    cache = SqlRateCache(db_session)
    cache.save_publication(date(2026, 12, 3), {"USD": Decimal("1.0532")})
    cache.save_publication(date(2026, 12, 3), {"USD": Decimal("9.9999")})

    assert cache.publication(date(2026, 12, 3)) == {"USD": Decimal("1.0532")}


@pytest.mark.integration
def test_save_empty_publication_is_noop(db_session):
    cache = SqlRateCache(db_session)
    cache.save_publication(date(2026, 12, 3), {})
    cache.save_publication(date(2026, 12, 3), {"EUR": Decimal("1")})

    assert cache.publication(date(2026, 12, 3)) is None


@pytest.mark.integration
def test_publication_for_date_without_rows_is_none(db_session):
    assert SqlRateCache(db_session).publication(date(2026, 1, 1)) is None


@pytest.mark.integration
def test_newest_publication_on_or_before(db_session):
    cache = SqlRateCache(db_session)
    cache.save_publication(date(2026, 12, 3), {"USD": Decimal("1.1")})
    cache.save_publication(date(2026, 12, 4), {"USD": Decimal("1.2")})

    newest = cache.newest_publication_on_or_before(date(2026, 12, 6))
    assert newest == (date(2026, 12, 4), {"USD": Decimal("1.2")})
    assert cache.newest_publication_on_or_before(date(2026, 12, 3)) == (
        date(2026, 12, 3),
        {"USD": Decimal("1.1")},
    )
    assert cache.newest_publication_on_or_before(date(2026, 12, 2)) is None


@pytest.mark.integration
def test_lookup_rate_date_round_trip(db_session):
    cache = SqlRateCache(db_session)
    assert cache.lookup_rate_date(date(2026, 12, 6)) is None

    cache.save_lookup(date(2026, 12, 6), date(2026, 12, 4))
    assert cache.lookup_rate_date(date(2026, 12, 6)) == date(2026, 12, 4)

    cache.save_lookup(date(2026, 12, 6), date(2026, 12, 4))
    assert cache.lookup_rate_date(date(2026, 12, 6)) == date(2026, 12, 4)


@pytest.mark.integration
def test_save_lookup_rejects_later_rate_date(db_session):
    with pytest.raises(ValueError):
        SqlRateCache(db_session).save_lookup(date(2026, 12, 4), date(2026, 12, 5))


@pytest.mark.integration
def test_database_rejects_lookup_with_rate_date_after_requested(db_session):
    with db_session.begin_nested():
        db_session.add(
            RateDateLookup(requested_date=date(2026, 12, 4), rate_date=date(2026, 12, 5))
        )
        with pytest.raises(IntegrityError):
            db_session.flush()


@pytest.mark.integration
def test_database_rejects_non_positive_rate(db_session):
    with db_session.begin_nested():
        db_session.add(
            ExchangeRate(
                from_currency="EUR",
                to_currency="USD",
                rate_date=date(2026, 12, 4),
                rate=Decimal("0"),
            )
        )
        with pytest.raises(IntegrityError):
            db_session.flush()


@pytest.mark.integration
def test_models_match_migrations_without_drift(db_session):
    connection = db_session.connection()
    diff = compare_metadata(MigrationContext.configure(connection), Base.metadata)
    assert diff == []
