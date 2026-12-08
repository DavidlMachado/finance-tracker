"""/api/categories endpoints."""

from typing import Annotated

from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy.orm import Session

from app.categories import service
from app.db import get_db
from app.schemas.category import (
    CategoryCreate,
    CategoryKind,
    CategoryRename,
    category_out,
    category_tree_out,
)

router = APIRouter(prefix="/api", tags=["categories"])


@router.get("/categories")
def list_categories(
    session: Annotated[Session, Depends(get_db)],
    kind: Annotated[CategoryKind | None, Query()] = None,
) -> dict:
    rows = service.list_categories(session, kind)
    return {
        "items": [category_tree_out(top, children) for top, children in rows],
        "total": len(rows),
    }


@router.post("/categories", status_code=201)
def create_category(
    data: CategoryCreate,
    session: Annotated[Session, Depends(get_db)],
) -> dict:
    category = service.create_category(session, data)
    session.commit()
    return category_out(category)


@router.patch("/categories/{category_id}")
def rename_category(
    category_id: int,
    data: CategoryRename,
    session: Annotated[Session, Depends(get_db)],
) -> dict:
    category = service.rename_category(session, category_id, data)
    session.commit()
    return category_out(category)


@router.delete("/categories/{category_id}", status_code=204)
def delete_category(
    category_id: int,
    session: Annotated[Session, Depends(get_db)],
    move_to: Annotated[int | None, Query()] = None,
) -> Response:
    service.delete_category(session, category_id, move_to)
    session.commit()
    return Response(status_code=204)
