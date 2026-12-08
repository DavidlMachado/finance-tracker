import pytest

from tests.db_support import DOCKER_REQUIRED_MESSAGE, alembic_config, start_container


class FailingContainer:
    def start(self):
        raise RuntimeError("boom")


class FakeContainer:
    def __init__(self):
        self.started = False

    def start(self):
        self.started = True


@pytest.mark.unit
def test_start_container_fails_with_docker_message_when_start_raises():
    with pytest.raises(pytest.fail.Exception) as excinfo:
        start_container(FailingContainer())
    message = str(excinfo.value)
    assert DOCKER_REQUIRED_MESSAGE in message
    assert "boom" in message


@pytest.mark.unit
def test_start_container_returns_started_container():
    container = FakeContainer()
    assert start_container(container) is container
    assert container.started is True


@pytest.mark.unit
def test_alembic_config_keeps_percent_in_url_and_points_to_migrations():
    url = "postgresql+psycopg://u:p%40x@h/db"
    config = alembic_config(url)
    assert config.get_main_option("sqlalchemy.url") == url
    assert config.get_main_option("script_location").endswith("migrations")
