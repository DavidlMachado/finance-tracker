from collections.abc import Iterator
from datetime import date

import pytest

from app.main import app
from app.rates.dependencies import get_rate_provider, get_today
from tests.fakes import SAMPLE_PUBLICATIONS, FakeRateProvider


@pytest.fixture
def fake_provider() -> FakeRateProvider:
    return FakeRateProvider(SAMPLE_PUBLICATIONS)


@pytest.fixture
def today() -> date:
    return date(2026, 12, 8)


@pytest.fixture(autouse=True)
def _fake_rates(fake_provider, today) -> Iterator[None]:
    """Every integration test gets the fake provider and a fixed clock, never the real network."""
    app.dependency_overrides[get_rate_provider] = lambda: fake_provider
    app.dependency_overrides[get_today] = lambda: today
    yield
    app.dependency_overrides.pop(get_rate_provider, None)
    app.dependency_overrides.pop(get_today, None)
