import pytest
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError

from app.models.settings import AppSettings


@pytest.mark.integration
def test_get_settings_on_empty_database_creates_default_row(client, db_session):
    assert db_session.execute(select(func.count()).select_from(AppSettings)).scalar_one() == 0

    response = client.get("/api/settings")

    assert response.status_code == 200
    assert response.json() == {"base_currency": "EUR"}
    rows = db_session.execute(select(AppSettings)).scalars().all()
    assert [row.id for row in rows] == [1]


@pytest.mark.integration
def test_get_settings_twice_keeps_one_row(client, db_session):
    client.get("/api/settings")
    response = client.get("/api/settings")

    assert response.status_code == 200
    assert response.json() == {"base_currency": "EUR"}
    assert db_session.execute(select(func.count()).select_from(AppSettings)).scalar_one() == 1


@pytest.mark.integration
def test_get_settings_returns_existing_row(client, db_session):
    db_session.add(AppSettings(id=1, base_currency="USD"))
    db_session.flush()

    response = client.get("/api/settings")

    assert response.status_code == 200
    assert response.json() == {"base_currency": "USD"}


@pytest.mark.integration
def test_database_rejects_second_settings_row(db_session):
    with db_session.begin_nested():
        db_session.add(AppSettings(id=2, base_currency="EUR"))
        with pytest.raises(IntegrityError):
            db_session.flush()


@pytest.mark.integration
def test_post_settings_is_method_not_allowed_envelope(client):
    response = client.post("/api/settings", json={"base_currency": "USD"})

    assert response.status_code == 405
    assert response.json()["error"]["code"] == "method_not_allowed"
