import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from testcontainers.community.postgres import PostgresContainer

from app.db import get_db
from app.main import app
from tests.db_support import apply_migrations, fail_docker_required, start_container


@pytest.fixture(scope="session")
def database_url():
    """URL of a throwaway PostgreSQL container with all migrations applied."""
    try:
        container = PostgresContainer("postgres:17", driver="psycopg")
    except Exception as exc:
        fail_docker_required(exc)
    start_container(container)
    try:
        url = container.get_connection_url()
        apply_migrations(url)
        yield url
    finally:
        container.stop()


@pytest.fixture(scope="session")
def db_engine(database_url):
    engine = create_engine(database_url)
    yield engine
    engine.dispose()


@pytest.fixture
def db_session(db_engine):
    """Session whose work is rolled back at the end of the test.

    Code under test may call session.commit(); the outer transaction still rolls back.
    """
    connection = db_engine.connect()
    transaction = connection.begin()
    session = Session(
        bind=connection,
        join_transaction_mode="create_savepoint",
        autoflush=False,
        expire_on_commit=False,
    )
    yield session
    session.close()
    transaction.rollback()
    connection.close()


@pytest.fixture
def client(db_session):
    app.dependency_overrides[get_db] = lambda: db_session
    yield TestClient(app)
    app.dependency_overrides.pop(get_db, None)


@pytest.fixture(autouse=True)
def _integration_tests_need_database(request):
    """Integration tests always get the database, so a missing Docker fails them loudly."""
    if request.node.get_closest_marker("integration"):
        request.getfixturevalue("database_url")
