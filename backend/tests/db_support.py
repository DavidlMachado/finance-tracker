"""Helpers for the throwaway PostgreSQL test database."""

from pathlib import Path
from typing import NoReturn

import pytest
from alembic import command
from alembic.config import Config

DOCKER_REQUIRED_MESSAGE = "Docker is required for integration tests: start Docker"

_ALEMBIC_INI = Path(__file__).resolve().parent.parent / "alembic.ini"


def fail_docker_required(exc: Exception) -> NoReturn:
    """Fail the test run with the Docker message (never skip)."""
    pytest.fail(f"{DOCKER_REQUIRED_MESSAGE} ({type(exc).__name__}: {exc})", pytrace=False)


def start_container(container):
    """Start a testcontainers container; on ANY exception, fail with the Docker message.

    Never skip. Returns the started container.
    """
    try:
        container.start()
    except Exception as exc:
        fail_docker_required(exc)
    return container


def alembic_config(database_url: str) -> Config:
    """Alembic config from the backend's alembic.ini, pointed at database_url."""
    config = Config(str(_ALEMBIC_INI))
    # configparser interpolates '%', so escape it to keep the URL intact.
    config.set_main_option("sqlalchemy.url", database_url.replace("%", "%%"))
    return config


def apply_migrations(database_url: str) -> None:
    command.upgrade(alembic_config(database_url), "head")
