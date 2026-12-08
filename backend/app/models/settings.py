from sqlalchemy import CheckConstraint, String
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base

DEFAULT_BASE_CURRENCY = "EUR"
SETTINGS_ROW_ID = 1


class AppSettings(Base):
    """Single-row table with the user's settings."""

    __tablename__ = "settings"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=False)
    base_currency: Mapped[str] = mapped_column(String(3), server_default=DEFAULT_BASE_CURRENCY)

    __table_args__ = (CheckConstraint("id = 1", name="single_row"),)
