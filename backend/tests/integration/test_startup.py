import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select

from app.main import create_app
from app.models import Category


def _count(session, kind: str) -> int:
    return session.scalar(select(func.count()).select_from(Category).where(Category.kind == kind))


def _startup(db_session) -> None:
    # Replace the session factory before entering the context, so startup never touches
    # the dev database.
    test_app = create_app()
    test_app.state.session_factory = lambda: db_session
    with TestClient(test_app):
        pass


@pytest.mark.integration
def test_startup_seeds_defaults_when_empty(db_session):
    _startup(db_session)

    assert _count(db_session, "expense") == 13
    assert _count(db_session, "income") == 5


@pytest.mark.integration
def test_second_startup_creates_no_duplicates(db_session):
    _startup(db_session)
    _startup(db_session)

    assert _count(db_session, "expense") == 13
    assert _count(db_session, "income") == 5


@pytest.mark.integration
def test_startup_adds_nothing_when_categories_exist(db_session):
    db_session.add(Category(name="Mine", kind="expense", parent_id=None))
    db_session.flush()

    _startup(db_session)

    assert _count(db_session, "expense") == 1
    assert _count(db_session, "income") == 0
