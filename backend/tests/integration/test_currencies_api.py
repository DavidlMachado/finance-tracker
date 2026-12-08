import pytest


@pytest.mark.integration
def test_get_currencies_returns_sorted_list_with_total(client):
    response = client.get("/api/currencies")

    assert response.status_code == 200
    body = response.json()
    assert set(body) == {"items", "total"}
    assert body["total"] == 31
    assert body["items"][0] == {"code": "AUD", "name": "Australian Dollar"}
    codes = [item["code"] for item in body["items"]]
    assert codes == sorted(codes)
    assert len(codes) == 31
