import pytest

from app.errors import ApiError, code_for_status, error_body, field_name, validation_fields


@pytest.mark.unit
def test_error_body_has_envelope_shape():
    assert error_body("not_found", "Gone") == {
        "error": {"code": "not_found", "message": "Gone", "details": {}}
    }


@pytest.mark.unit
def test_error_body_does_not_share_default_details():
    first = error_body("a", "b")
    first["error"]["details"]["leak"] = 1
    assert error_body("a", "b")["error"]["details"] == {}


@pytest.mark.unit
@pytest.mark.parametrize(
    ("loc", "expected"),
    [
        (("body", "amount"), "amount"),
        (("body", "items", 0, "name"), "items.0.name"),
        (("query", "limit"), "limit"),
        (("body",), "body"),
        ((), "request"),
    ],
)
def test_field_name(loc, expected):
    assert field_name(loc) == expected


@pytest.mark.unit
def test_validation_fields_extra_forbidden():
    errors = [
        {
            "type": "extra_forbidden",
            "loc": ("body", "foo"),
            "msg": "Extra inputs are not permitted",
        }
    ]
    assert validation_fields(errors) == {"foo": "Extra inputs are not permitted"}


@pytest.mark.unit
def test_validation_fields_strips_value_error_prefix():
    errors = [{"type": "value_error", "loc": ("body", "amount"), "msg": "Value error, bad amount"}]
    assert validation_fields(errors) == {"amount": "bad amount"}


@pytest.mark.unit
def test_validation_fields_json_invalid_maps_to_body():
    errors = [{"type": "json_invalid", "loc": ("body", 1), "msg": "JSON decode error"}]
    assert validation_fields(errors) == {"body": "Invalid JSON"}


@pytest.mark.unit
def test_validation_fields_first_error_per_field_wins():
    errors = [
        {"type": "missing", "loc": ("body", "name"), "msg": "Field required"},
        {"type": "string_type", "loc": ("body", "name"), "msg": "Input should be a string"},
    ]
    assert validation_fields(errors) == {"name": "Field required"}


@pytest.mark.unit
def test_code_for_status():
    assert code_for_status(404) == "not_found"
    assert code_for_status(405) == "method_not_allowed"
    assert code_for_status(418) == "http_error"


@pytest.mark.unit
def test_api_error_stores_attributes_and_default_details():
    error = ApiError(409, "conflict", "Already exists")
    assert error.status_code == 409
    assert error.code == "conflict"
    assert error.message == "Already exists"
    assert error.details == {}
