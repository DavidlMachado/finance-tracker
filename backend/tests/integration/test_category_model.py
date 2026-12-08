import pytest
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError

from app.categories.defaults import seed_default_categories
from app.models import Category


def _count_categories(session) -> int:
    return session.scalar(select(func.count()).select_from(Category))


@pytest.mark.integration
def test_seed_on_empty_table_creates_defaults(db_session):
    assert seed_default_categories(db_session) is True

    expense = db_session.scalars(select(Category).where(Category.kind == "expense")).all()
    income = db_session.scalars(select(Category).where(Category.kind == "income")).all()
    assert len(expense) == 13
    assert len(income) == 5
    assert all(c.parent_id is None for c in expense + income)


@pytest.mark.integration
def test_seed_twice_creates_nothing_the_second_time(db_session):
    assert seed_default_categories(db_session) is True
    assert seed_default_categories(db_session) is False
    assert _count_categories(db_session) == 18


@pytest.mark.integration
def test_seed_with_one_existing_category_creates_nothing(db_session):
    db_session.add(Category(name="Custom", kind="expense", parent_id=None))
    db_session.flush()

    assert seed_default_categories(db_session) is False
    assert _count_categories(db_session) == 1


@pytest.mark.integration
def test_top_level_names_are_unique_per_kind_with_null_parent(db_session):
    db_session.add(Category(name="Rent", kind="expense", parent_id=None))
    db_session.flush()

    with pytest.raises(IntegrityError):
        with db_session.begin_nested():
            db_session.add(Category(name="rent", kind="expense", parent_id=None))
            db_session.flush()


@pytest.mark.integration
def test_same_name_different_kind_is_allowed(db_session):
    db_session.add(Category(name="Gifts", kind="expense", parent_id=None))
    db_session.add(Category(name="Gifts", kind="income", parent_id=None))
    db_session.flush()

    assert _count_categories(db_session) == 2


@pytest.mark.integration
def test_same_name_under_different_parents_is_allowed(db_session):
    housing = Category(name="Housing", kind="expense", parent_id=None)
    travel = Category(name="Travel", kind="expense", parent_id=None)
    db_session.add_all([housing, travel])
    db_session.flush()

    db_session.add(Category(name="Other", kind="expense", parent_id=housing.id))
    db_session.add(Category(name="Other", kind="expense", parent_id=travel.id))
    db_session.flush()

    assert _count_categories(db_session) == 4


@pytest.mark.integration
def test_same_name_under_same_parent_different_case_is_rejected(db_session):
    housing = Category(name="Housing", kind="expense", parent_id=None)
    db_session.add(housing)
    db_session.flush()
    db_session.add(Category(name="Rent", kind="expense", parent_id=housing.id))
    db_session.flush()

    with pytest.raises(IntegrityError):
        with db_session.begin_nested():
            db_session.add(Category(name="RENT", kind="expense", parent_id=housing.id))
            db_session.flush()


@pytest.mark.integration
def test_invalid_kind_is_rejected(db_session):
    with pytest.raises(IntegrityError):
        with db_session.begin_nested():
            db_session.add(Category(name="Rent", kind="transfer", parent_id=None))
            db_session.flush()


@pytest.mark.integration
def test_deleting_parent_with_children_is_rejected(db_session):
    housing = Category(name="Housing", kind="expense", parent_id=None)
    db_session.add(housing)
    db_session.flush()
    db_session.add(Category(name="Rent", kind="expense", parent_id=housing.id))
    db_session.flush()

    with pytest.raises(IntegrityError):
        with db_session.begin_nested():
            db_session.delete(housing)
            db_session.flush()
