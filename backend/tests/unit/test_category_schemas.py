from types import SimpleNamespace

import pytest
from pydantic import ValidationError

from app.schemas.category import (
    CategoryCreate,
    CategoryRename,
    category_out,
    category_tree_out,
)


@pytest.mark.unit
def test_name_is_trimmed():
    assert CategoryCreate(name="  Rent  ", kind="expense").name == "Rent"


@pytest.mark.unit
@pytest.mark.parametrize("name", ["", "   "])
def test_blank_name_is_rejected(name):
    with pytest.raises(ValidationError):
        CategoryCreate(name=name, kind="expense")


@pytest.mark.unit
def test_name_of_50_characters_is_accepted():
    assert CategoryCreate(name="a" * 50, kind="expense").name == "a" * 50


@pytest.mark.unit
def test_name_of_51_characters_is_rejected():
    with pytest.raises(ValidationError):
        CategoryCreate(name="a" * 51, kind="expense")


@pytest.mark.unit
def test_50_characters_with_surrounding_spaces_is_accepted():
    assert CategoryCreate(name=f"  {'a' * 50}  ", kind="expense").name == "a" * 50


@pytest.mark.unit
def test_non_string_name_is_rejected():
    with pytest.raises(ValidationError):
        CategoryCreate(name=123, kind="expense")


@pytest.mark.unit
@pytest.mark.parametrize("kind", ["Expense", "other"])
def test_kind_must_be_expense_or_income(kind):
    with pytest.raises(ValidationError):
        CategoryCreate(name="Rent", kind=kind)


@pytest.mark.unit
def test_parent_id_null_is_same_as_omitted():
    assert CategoryCreate(name="Rent", kind="expense", parent_id=None).parent_id is None
    assert CategoryCreate(name="Rent", kind="expense").parent_id is None


@pytest.mark.unit
@pytest.mark.parametrize("parent_id", ["3", True])
def test_parent_id_must_be_a_strict_int(parent_id):
    with pytest.raises(ValidationError):
        CategoryCreate(name="Rent", kind="expense", parent_id=parent_id)


@pytest.mark.unit
def test_unknown_field_is_rejected():
    with pytest.raises(ValidationError):
        CategoryCreate(name="Rent", kind="expense", colour="red")


@pytest.mark.unit
def test_rename_without_name_is_rejected():
    with pytest.raises(ValidationError):
        CategoryRename.model_validate({})


@pytest.mark.unit
def test_rename_rejects_fields_other_than_name():
    with pytest.raises(ValidationError):
        CategoryRename.model_validate({"name": "x", "kind": "income"})


@pytest.mark.unit
def test_category_out_shape():
    category = SimpleNamespace(id=3, name="Housing", kind="expense", parent_id=None)
    assert category_out(category) == {
        "id": 3,
        "name": "Housing",
        "kind": "expense",
        "parent_id": None,
    }


@pytest.mark.unit
def test_category_tree_out_shape():
    parent = SimpleNamespace(id=3, name="Housing", kind="expense", parent_id=None)
    child = SimpleNamespace(id=14, name="Rent", kind="expense", parent_id=3)
    assert category_tree_out(parent, [child]) == {
        "id": 3,
        "name": "Housing",
        "kind": "expense",
        "parent_id": None,
        "children": [{"id": 14, "name": "Rent", "kind": "expense", "parent_id": 3}],
    }
