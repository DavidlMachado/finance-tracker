from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.models.settings import SETTINGS_ROW_ID, AppSettings


def get_settings(session: Session) -> AppSettings:
    """Return the single settings row, creating it with the defaults if missing."""
    session.execute(
        insert(AppSettings).values(id=SETTINGS_ROW_ID).on_conflict_do_nothing(index_elements=["id"])
    )
    session.flush()
    return session.execute(
        select(AppSettings).where(AppSettings.id == SETTINGS_ROW_ID)
    ).scalar_one()


def settings_out(settings: AppSettings) -> dict[str, str]:
    return {"base_currency": settings.base_currency}
