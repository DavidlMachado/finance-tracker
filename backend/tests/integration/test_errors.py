import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.errors import ApiError
from app.main import app, create_app
from app.schemas.base import StrictModel


class Probe(StrictModel):
    name: str
    amount: int


@pytest.fixture(scope="module")
def probe_client() -> TestClient:
    test_app: FastAPI = create_app()

    @test_app.post("/api/_probe")
    def probe(body: Probe) -> dict:
        return body.model_dump()

    @test_app.get("/api/_probe/missing")
    def missing():
        raise ApiError(404, "not_found", "Thing not found", {"id": 1})

    @test_app.get("/api/_probe/boom")
    def boom():
        raise RuntimeError("secret")

    return TestClient(test_app, raise_server_exceptions=False)


def assert_envelope(response, code: str) -> dict:
    assert response.json().keys() == {"error"}
    error = response.json()["error"]
    assert error.keys() == {"code", "message", "details"}
    assert error["code"] == code
    return error


@pytest.mark.integration
def test_valid_body_is_accepted_and_trimmed(probe_client):
    response = probe_client.post("/api/_probe", json={"name": "  Rent  ", "amount": 1})
    assert response.status_code == 200
    assert response.json() == {"name": "Rent", "amount": 1}


@pytest.mark.integration
def test_wrong_type_returns_400_validation_error(probe_client):
    response = probe_client.post("/api/_probe", json={"name": "x", "amount": "abc"})
    assert response.status_code == 400
    error = assert_envelope(response, "validation_error")
    assert "amount" in error["details"]["fields"]


@pytest.mark.integration
def test_missing_fields_return_400_validation_error(probe_client):
    response = probe_client.post("/api/_probe", json={})
    assert response.status_code == 400
    error = assert_envelope(response, "validation_error")
    assert "name" in error["details"]["fields"]
    assert "amount" in error["details"]["fields"]


@pytest.mark.integration
def test_unknown_field_returns_400_validation_error(probe_client):
    response = probe_client.post("/api/_probe", json={"name": "x", "amount": 1, "extra": 1})
    assert response.status_code == 400
    error = assert_envelope(response, "validation_error")
    assert "extra" in error["details"]["fields"]


@pytest.mark.integration
def test_malformed_json_returns_400_validation_error(probe_client):
    response = probe_client.post(
        "/api/_probe", content=b"{bad", headers={"content-type": "application/json"}
    )
    assert response.status_code == 400
    error = assert_envelope(response, "validation_error")
    assert error["details"]["fields"] == {"body": "Invalid JSON"}


@pytest.mark.integration
def test_unknown_route_returns_404_envelope():
    client = TestClient(app)
    response = client.get("/api/does-not-exist")
    assert response.status_code == 404
    error = assert_envelope(response, "not_found")
    assert error["message"]
    assert error["details"] == {}


@pytest.mark.integration
def test_wrong_method_returns_405_envelope_with_allow_header():
    client = TestClient(app)
    response = client.post("/api/health")
    assert response.status_code == 405
    assert "GET" in response.headers["allow"]
    assert_envelope(response, "method_not_allowed")


@pytest.mark.integration
def test_api_error_is_enveloped(probe_client):
    response = probe_client.get("/api/_probe/missing")
    assert response.status_code == 404
    error = assert_envelope(response, "not_found")
    assert error["message"] == "Thing not found"
    assert error["details"] == {"id": 1}


@pytest.mark.integration
def test_unhandled_exception_returns_500_without_leaking(probe_client):
    response = probe_client.get("/api/_probe/boom")
    assert response.status_code == 500
    assert_envelope(response, "internal_error")
    assert "secret" not in response.text
