import pytest

from app.categories.defaults import DEFAULT_EXPENSE_CATEGORIES, DEFAULT_INCOME_CATEGORIES


@pytest.mark.unit
def test_default_expense_categories_in_order():
    assert DEFAULT_EXPENSE_CATEGORIES == (
        "Housing",
        "Utilities",
        "Groceries",
        "Restaurants",
        "Transport",
        "Leisure",
        "Health",
        "Shopping",
        "Subscriptions",
        "Education",
        "Travel",
        "Gifts",
        "Other",
    )


@pytest.mark.unit
def test_default_income_categories_in_order():
    assert DEFAULT_INCOME_CATEGORIES == ("Salary", "Freelance", "Refunds", "Gifts", "Other")
