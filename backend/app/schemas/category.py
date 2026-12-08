from typing import Annotated, Literal

from pydantic import StrictInt, StrictStr, StringConstraints

from app.schemas.base import StrictModel

CategoryKind = Literal["expense", "income"]
CategoryName = Annotated[
    StrictStr,
    StringConstraints(strip_whitespace=True, min_length=1, max_length=50),
]


class CategoryCreate(StrictModel):
    name: CategoryName
    kind: CategoryKind
    parent_id: StrictInt | None = None  # null == omitted


class CategoryRename(StrictModel):
    name: CategoryName  # the only allowed field


def category_out(category) -> dict:
    return {
        "id": category.id,
        "name": category.name,
        "kind": category.kind,
        "parent_id": category.parent_id,
    }


def category_tree_out(category, children: list) -> dict:
    return {**category_out(category), "children": [category_out(child) for child in children]}
