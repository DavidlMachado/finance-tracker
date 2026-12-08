from sqlalchemy import CheckConstraint, ForeignKey, Index, String, text
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base

CATEGORY_KINDS = ("expense", "income")


class Category(Base):
    """A category, or a subcategory when `parent_id` is set (two levels max)."""

    __tablename__ = "categories"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(50))
    kind: Mapped[str] = mapped_column(String(10))
    parent_id: Mapped[int | None] = mapped_column(ForeignKey("categories.id", ondelete="RESTRICT"))

    __table_args__ = (
        CheckConstraint("kind IN ('expense', 'income')", name="kind_valid"),
        # COALESCE: top-level rows have NULL parent_id, which a plain unique index would not
        # treat as equal.
        Index(
            "uq_categories_kind_parent_name",
            "kind",
            text("COALESCE(parent_id, 0)"),
            text("lower(name)"),
            unique=True,
        ),
    )
