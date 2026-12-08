from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Category

DEFAULT_EXPENSE_CATEGORIES = (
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
DEFAULT_INCOME_CATEGORIES = ("Salary", "Freelance", "Refunds", "Gifts", "Other")


def seed_default_categories(session: Session) -> bool:
    """Create the defaults (all top-level) only when the categories table is completely empty.

    Returns True if it created them. Flushes; never commits.
    """
    existing = session.scalar(select(func.count()).select_from(Category))
    if existing:
        return False
    for name in DEFAULT_EXPENSE_CATEGORIES:
        session.add(Category(name=name, kind="expense", parent_id=None))
    for name in DEFAULT_INCOME_CATEGORIES:
        session.add(Category(name=name, kind="income", parent_id=None))
    session.flush()
    return True
