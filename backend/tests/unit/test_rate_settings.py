import pytest

from app.config import Settings


@pytest.mark.unit
def test_default_rate_provider_settings():
    settings = Settings(_env_file=None)
    assert settings.rates_provider_url == "https://api.frankfurter.app"
    assert settings.rates_provider_timeout_seconds == 5.0
