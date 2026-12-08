import pytest
from pydantic import ValidationError

from app.schemas.base import StrictModel


class Probe(StrictModel):
    name: str
    notes: str | None = None


@pytest.mark.unit
def test_strict_model_rejects_extra_fields():
    with pytest.raises(ValidationError) as exc_info:
        Probe(name="Rent", extra=1)
    assert exc_info.value.errors()[0]["type"] == "extra_forbidden"


@pytest.mark.unit
def test_strict_model_trims_strings():
    assert Probe(name="  Rent  ").name == "Rent"
