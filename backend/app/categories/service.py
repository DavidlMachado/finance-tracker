from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.errors import ApiError
from app.models import Category
from app.schemas.category import CategoryCreate, CategoryRename

DUPLICATE_NAME_MESSAGE = "A category with this name already exists"
INVALID_MOVE_TARGET_MESSAGE = "move_to must be another existing category of the same kind"


def _duplicate_name() -> ApiError:
    return ApiError(409, "duplicate_name", DUPLICATE_NAME_MESSAGE)


def _sibling_name_taken(
    session: Session,
    kind: str,
    parent_id: int | None,
    name: str,
    exclude_id: int | None = None,
) -> bool:
    """Case-insensitive name check among siblings (same kind and parent; NULL = top-level)."""
    stmt = select(Category.id).where(
        Category.kind == kind,
        Category.parent_id.is_(None) if parent_id is None else Category.parent_id == parent_id,
        func.lower(Category.name) == func.lower(name),
    )
    if exclude_id is not None:
        stmt = stmt.where(Category.id != exclude_id)
    return session.scalar(stmt.limit(1)) is not None


def get_category(session: Session, category_id: int) -> Category:
    category = session.get(Category, category_id)
    if category is None:
        raise ApiError(404, "not_found", "Category not found")
    return category


def list_categories(session: Session, kind: str | None) -> list[tuple[Category, list[Category]]]:
    top_stmt = select(Category).where(Category.parent_id.is_(None))
    if kind is not None:
        top_stmt = top_stmt.where(Category.kind == kind)
    top_stmt = top_stmt.order_by(func.lower(Category.name), Category.id)
    tops = list(session.scalars(top_stmt))

    children_stmt = (
        select(Category)
        .where(Category.parent_id.in_([top.id for top in tops]))
        .order_by(func.lower(Category.name), Category.id)
    )
    children: dict[int, list[Category]] = {top.id: [] for top in tops}
    for child in session.scalars(children_stmt):
        children[child.parent_id].append(child)
    return [(top, children[top.id]) for top in tops]


def create_category(session: Session, data: CategoryCreate) -> Category:
    if data.parent_id is not None:
        parent = session.get(Category, data.parent_id)
        if parent is None:
            raise ApiError(400, "invalid_parent", "Parent category does not exist")
        if parent.parent_id is not None:
            raise ApiError(400, "invalid_parent", "A subcategory cannot be a parent")
        if parent.kind != data.kind:
            raise ApiError(400, "invalid_parent", "Parent category has a different kind")

    if _sibling_name_taken(session, data.kind, data.parent_id, data.name):
        raise _duplicate_name()

    category = Category(name=data.name, kind=data.kind, parent_id=data.parent_id)
    try:
        with session.begin_nested():
            session.add(category)
            session.flush()
    except IntegrityError:
        # A concurrent insert won the race and hit the unique index.
        raise _duplicate_name() from None
    return category


def rename_category(session: Session, category_id: int, data: CategoryRename) -> Category:
    category = get_category(session, category_id)
    if _sibling_name_taken(
        session, category.kind, category.parent_id, data.name, exclude_id=category.id
    ):
        raise _duplicate_name()

    category.name = data.name
    try:
        with session.begin_nested():
            session.flush()
    except IntegrityError:
        raise _duplicate_name() from None
    return category


def delete_category(session: Session, category_id: int, move_to: int | None) -> None:
    category = get_category(session, category_id)

    subcategory_count = session.scalar(
        select(func.count()).select_from(Category).where(Category.parent_id == category_id)
    )
    if subcategory_count:
        raise ApiError(
            409,
            "has_subcategories",
            "Delete the subcategories first",
            {"subcategory_count": subcategory_count},
        )

    if move_to is not None:
        target = session.get(Category, move_to) if move_to != category_id else None
        if target is None or target.kind != category.kind:
            raise ApiError(400, "invalid_move_target", INVALID_MOVE_TARGET_MESSAGE)

    # TODO(B6): 409 category_in_use and moving transactions to move_to come with transactions.
    session.delete(category)
    session.flush()
