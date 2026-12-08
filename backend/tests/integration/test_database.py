import pytest
from alembic.script import ScriptDirectory
from sqlalchemy import text

from tests.db_support import alembic_config


@pytest.mark.integration
def test_migrations_are_applied(db_session, database_url):
    version = db_session.execute(text("SELECT version_num FROM alembic_version")).scalar_one()
    head = ScriptDirectory.from_config(alembic_config(database_url)).get_current_head()
    assert version == head


@pytest.mark.integration
def test_isolation_first_run(db_session):
    db_session.execute(text("CREATE TABLE isolation_probe (id serial primary key, name text)"))
    db_session.execute(text("INSERT INTO isolation_probe (name) VALUES ('probe')"))
    db_session.commit()
    count = db_session.execute(text("SELECT count(*) FROM isolation_probe")).scalar_one()
    assert count == 1


@pytest.mark.integration
def test_isolation_second_run(db_session):
    db_session.execute(text("CREATE TABLE isolation_probe (id serial primary key, name text)"))
    db_session.execute(text("INSERT INTO isolation_probe (name) VALUES ('probe')"))
    db_session.commit()
    count = db_session.execute(text("SELECT count(*) FROM isolation_probe")).scalar_one()
    assert count == 1


@pytest.mark.integration
def test_client_fixture_serves_health(client):
    response = client.get("/api/health")
    assert response.status_code == 200
