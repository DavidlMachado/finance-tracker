"""/api/settings endpoints."""

from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.db import get_db
from app.settings.service import get_settings, settings_out

router = APIRouter(prefix="/api", tags=["settings"])


@router.get("/settings")
def read_settings(session: Annotated[Session, Depends(get_db)]) -> dict[str, str]:
    settings = get_settings(session)
    session.commit()
    return settings_out(settings)
