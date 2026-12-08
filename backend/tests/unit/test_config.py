import pytest

from app.config import Settings


@pytest.mark.unit
def test_default_settings_point_to_local_postgres():
    settings = Settings(_env_file=None)
    assert settings.database_url.startswith("postgresql+psycopg://")
    assert "http://localhost:5173" in settings.cors_origins
