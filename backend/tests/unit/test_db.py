import pytest
from sqlalchemy.orm import Session

from app.db import Base, get_db


@pytest.mark.unit
def test_get_db_yields_session_and_closes_it(monkeypatch):
    closed = []

    class RecordingSession(Session):
        def close(self):
            closed.append(True)
            super().close()

    monkeypatch.setattr("app.db.SessionLocal", RecordingSession)
    gen = get_db()
    session = next(gen)
    assert isinstance(session, Session)
    assert closed == []
    gen.close()
    assert closed == [True]


@pytest.mark.unit
def test_pk_naming_convention():
    assert Base.metadata.naming_convention["pk"] == "pk_%(table_name)s"
