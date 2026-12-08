from unittest.mock import MagicMock

import pytest

from app import startup


@pytest.mark.unit
def test_run_startup_tasks_seeds_and_commits(monkeypatch):
    seed = MagicMock(return_value=True)
    monkeypatch.setattr(startup, "seed_default_categories", seed)
    session = MagicMock()
    session_factory = MagicMock()
    session_factory.return_value.__enter__.return_value = session
    session_factory.return_value.__exit__.return_value = False

    startup.run_startup_tasks(session_factory)

    seed.assert_called_once_with(session)
    session.commit.assert_called_once_with()
