from collections.abc import Callable

from sqlalchemy.orm import Session

from app.categories.defaults import seed_default_categories


def run_startup_tasks(session_factory: Callable[[], Session]) -> None:
    with session_factory() as session:
        seed_default_categories(session)
        session.commit()
