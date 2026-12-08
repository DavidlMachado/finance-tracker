import pytest

from app.models import Category

ENDPOINT = "/api/categories"


def create(client, name, kind="expense", parent_id=None):
    body = {"name": name, "kind": kind}
    if parent_id is not None:
        body["parent_id"] = parent_id
    response = client.post(ENDPOINT, json=body)
    assert response.status_code == 201, response.text
    return response.json()["id"]


def assert_error(response, status: int, code: str) -> dict:
    assert response.status_code == status
    assert response.json().keys() == {"error"}
    error = response.json()["error"]
    assert error.keys() == {"code", "message", "details"}
    assert error["code"] == code
    return error


# GET /api/categories


@pytest.mark.integration
def test_list_empty_returns_no_items(client):
    response = client.get(ENDPOINT)

    assert response.status_code == 200
    assert response.json() == {"items": [], "total": 0}


@pytest.mark.integration
def test_list_tree_shape_matches_contract(client):
    housing = create(client, "Housing")
    rent = create(client, "Rent", parent_id=housing)

    response = client.get(ENDPOINT)

    assert response.status_code == 200
    assert response.json() == {
        "items": [
            {
                "id": housing,
                "name": "Housing",
                "kind": "expense",
                "parent_id": None,
                "children": [{"id": rent, "name": "Rent", "kind": "expense", "parent_id": housing}],
            }
        ],
        "total": 1,
    }


@pytest.mark.integration
def test_list_sorts_case_insensitively_by_name(client):
    cherry = create(client, "cherry")
    banana = create(client, "Banana")
    apple = create(client, "apple")

    items = client.get(ENDPOINT).json()["items"]

    assert [item["name"] for item in items] == ["apple", "Banana", "cherry"]
    assert [item["id"] for item in items] == [apple, banana, cherry]


@pytest.mark.integration
def test_list_sorts_children_case_insensitively(client):
    parent = create(client, "Food")
    zucchini = create(client, "zucchini", parent_id=parent)
    bread = create(client, "Bread", parent_id=parent)

    children = client.get(ENDPOINT).json()["items"][0]["children"]

    assert [child["id"] for child in children] == [bread, zucchini]


@pytest.mark.integration
def test_list_ties_are_ordered_by_id_across_kinds(client):
    expense_gifts = create(client, "Gifts", kind="expense")
    income_gifts = create(client, "Gifts", kind="income")

    items = client.get(ENDPOINT).json()["items"]

    assert [item["id"] for item in items] == [expense_gifts, income_gifts]


@pytest.mark.integration
def test_list_filters_by_kind(client):
    create(client, "Food", kind="expense")
    salary = create(client, "Salary", kind="income")

    response = client.get(ENDPOINT, params={"kind": "income"})

    assert response.status_code == 200
    assert [item["id"] for item in response.json()["items"]] == [salary]
    assert response.json()["total"] == 1


@pytest.mark.integration
def test_list_invalid_kind_is_validation_error(client):
    error = assert_error(client.get(ENDPOINT, params={"kind": "bad"}), 400, "validation_error")

    assert "kind" in error["details"]["fields"]


@pytest.mark.integration
def test_list_total_counts_top_level_only(client):
    housing = create(client, "Housing")
    create(client, "Rent", parent_id=housing)
    create(client, "Utilities", parent_id=housing)

    response = client.get(ENDPOINT)

    assert response.json()["total"] == 1
    assert len(response.json()["items"][0]["children"]) == 2


# POST /api/categories


@pytest.mark.integration
def test_create_returns_201_with_category(client):
    response = client.post(ENDPOINT, json={"name": "Food", "kind": "expense"})

    assert response.status_code == 201
    body = response.json()
    assert body.keys() == {"id", "name", "kind", "parent_id"}
    assert body["name"] == "Food"
    assert body["kind"] == "expense"
    assert body["parent_id"] is None


@pytest.mark.integration
def test_create_trims_name(client):
    response = client.post(ENDPOINT, json={"name": "  Food  ", "kind": "expense"})

    assert response.status_code == 201
    assert response.json()["name"] == "Food"


@pytest.mark.integration
@pytest.mark.parametrize(
    "body",
    [
        {"name": "", "kind": "expense"},
        {"name": "   ", "kind": "expense"},
        {"name": "x" * 51, "kind": "expense"},
        {"name": "Food"},
        {"name": "Food", "kind": "expense", "extra": 1},
        {"name": "Food", "kind": "expense", "parent_id": "3"},
    ],
)
def test_create_bad_body_is_validation_error(client, body):
    assert_error(client.post(ENDPOINT, json=body), 400, "validation_error")


@pytest.mark.integration
def test_create_name_of_50_chars_is_allowed(client):
    response = client.post(ENDPOINT, json={"name": "x" * 50, "kind": "expense"})

    assert response.status_code == 201


@pytest.mark.integration
def test_create_with_missing_parent_is_invalid_parent(client):
    error = assert_error(
        client.post(ENDPOINT, json={"name": "Rent", "kind": "expense", "parent_id": 999999}),
        400,
        "invalid_parent",
    )

    assert error["message"]


@pytest.mark.integration
def test_create_with_subcategory_parent_is_invalid_parent(client):
    housing = create(client, "Housing")
    rent = create(client, "Rent", parent_id=housing)

    assert_error(
        client.post(ENDPOINT, json={"name": "Deposit", "kind": "expense", "parent_id": rent}),
        400,
        "invalid_parent",
    )


@pytest.mark.integration
def test_create_with_parent_of_other_kind_is_invalid_parent(client):
    salary = create(client, "Salary", kind="income")

    assert_error(
        client.post(ENDPOINT, json={"name": "Bonus", "kind": "expense", "parent_id": salary}),
        400,
        "invalid_parent",
    )


@pytest.mark.integration
def test_create_duplicate_top_level_different_case_is_conflict(client):
    create(client, "Food")

    assert_error(
        client.post(ENDPOINT, json={"name": "food", "kind": "expense"}), 409, "duplicate_name"
    )


@pytest.mark.integration
def test_create_duplicate_sibling_different_case_is_conflict(client):
    housing = create(client, "Housing")
    create(client, "Rent", parent_id=housing)

    assert_error(
        client.post(ENDPOINT, json={"name": "rent", "kind": "expense", "parent_id": housing}),
        409,
        "duplicate_name",
    )


@pytest.mark.integration
def test_create_same_name_under_different_parent_is_allowed(client):
    housing = create(client, "Housing")
    transport = create(client, "Transport")
    create(client, "Rent", parent_id=housing)

    response = client.post(
        ENDPOINT, json={"name": "Rent", "kind": "expense", "parent_id": transport}
    )

    assert response.status_code == 201


@pytest.mark.integration
def test_create_same_name_other_kind_is_allowed(client):
    create(client, "Gifts", kind="expense")

    response = client.post(ENDPOINT, json={"name": "Gifts", "kind": "income"})

    assert response.status_code == 201


@pytest.mark.integration
def test_create_null_parent_is_same_as_omitted(client):
    response = client.post(ENDPOINT, json={"name": "Food", "kind": "expense", "parent_id": None})

    assert response.status_code == 201
    assert response.json()["parent_id"] is None
    assert_error(
        client.post(ENDPOINT, json={"name": "Food", "kind": "expense"}), 409, "duplicate_name"
    )


# PATCH /api/categories/{id}


@pytest.mark.integration
def test_rename_returns_200_with_trimmed_name(client):
    category_id = create(client, "Housing")

    response = client.patch(f"{ENDPOINT}/{category_id}", json={"name": "  Home  "})

    assert response.status_code == 200
    assert response.json()["id"] == category_id
    assert response.json()["name"] == "Home"


@pytest.mark.integration
def test_rename_missing_is_not_found(client):
    assert_error(client.patch(f"{ENDPOINT}/999999", json={"name": "x"}), 404, "not_found")


@pytest.mark.integration
@pytest.mark.parametrize(
    "body",
    [{}, {"kind": "income"}, {"name": "x", "parent_id": 1}, {"name": ""}],
)
def test_rename_bad_body_is_validation_error(client, body):
    category_id = create(client, "Housing")

    assert_error(client.patch(f"{ENDPOINT}/{category_id}", json=body), 400, "validation_error")


@pytest.mark.integration
def test_rename_to_sibling_name_is_conflict(client):
    housing = create(client, "Housing")
    create(client, "Rent", parent_id=housing)
    utilities = create(client, "Utilities", parent_id=housing)

    assert_error(
        client.patch(f"{ENDPOINT}/{utilities}", json={"name": "rent"}), 409, "duplicate_name"
    )


@pytest.mark.integration
def test_rename_to_other_case_of_own_name_is_allowed(client):
    category_id = create(client, "Housing")

    response = client.patch(f"{ENDPOINT}/{category_id}", json={"name": "housing"})

    assert response.status_code == 200
    assert response.json()["name"] == "housing"


# DELETE /api/categories/{id}


@pytest.mark.integration
def test_delete_returns_204_and_removes_category(client, db_session):
    category_id = create(client, "Housing")

    response = client.delete(f"{ENDPOINT}/{category_id}")

    assert response.status_code == 204
    assert response.content == b""
    assert db_session.get(Category, category_id) is None
    assert client.get(ENDPOINT).json() == {"items": [], "total": 0}


@pytest.mark.integration
def test_delete_missing_is_not_found(client):
    assert_error(client.delete(f"{ENDPOINT}/999999"), 404, "not_found")


@pytest.mark.integration
def test_delete_with_subcategories_is_conflict(client):
    housing = create(client, "Housing")
    create(client, "Rent", parent_id=housing)
    create(client, "Utilities", parent_id=housing)

    error = assert_error(client.delete(f"{ENDPOINT}/{housing}"), 409, "has_subcategories")

    assert error["details"] == {"subcategory_count": 2}


@pytest.mark.integration
def test_delete_move_to_itself_is_invalid_move_target(client):
    category_id = create(client, "Housing")

    assert_error(
        client.delete(f"{ENDPOINT}/{category_id}", params={"move_to": category_id}),
        400,
        "invalid_move_target",
    )


@pytest.mark.integration
def test_delete_move_to_missing_is_invalid_move_target(client):
    category_id = create(client, "Housing")

    assert_error(
        client.delete(f"{ENDPOINT}/{category_id}", params={"move_to": 999999}),
        400,
        "invalid_move_target",
    )


@pytest.mark.integration
def test_delete_move_to_other_kind_is_invalid_move_target(client):
    expense = create(client, "Food", kind="expense")
    salary = create(client, "Salary", kind="income")

    assert_error(
        client.delete(f"{ENDPOINT}/{expense}", params={"move_to": salary}),
        400,
        "invalid_move_target",
    )


@pytest.mark.integration
def test_delete_subcategories_check_comes_before_move_target(client):
    housing = create(client, "Housing")
    create(client, "Rent", parent_id=housing)

    error = assert_error(
        client.delete(f"{ENDPOINT}/{housing}", params={"move_to": housing}),
        409,
        "has_subcategories",
    )

    assert error["details"] == {"subcategory_count": 1}


@pytest.mark.integration
def test_delete_missing_with_invalid_move_target_is_not_found(client):
    assert_error(client.delete(f"{ENDPOINT}/999999", params={"move_to": 999998}), 404, "not_found")


@pytest.mark.integration
def test_delete_with_valid_move_to_same_kind_returns_204(client):
    food = create(client, "Food")
    groceries = create(client, "Groceries")

    response = client.delete(f"{ENDPOINT}/{food}", params={"move_to": groceries})

    assert response.status_code == 204


@pytest.mark.integration
def test_delete_move_to_not_an_int_is_validation_error(client):
    category_id = create(client, "Housing")

    error = assert_error(
        client.delete(f"{ENDPOINT}/{category_id}", params={"move_to": "abc"}),
        400,
        "validation_error",
    )

    assert "move_to" in error["details"]["fields"]
