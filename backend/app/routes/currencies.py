"""/api/currencies endpoints."""

from fastapi import APIRouter

from app.currencies import currencies_out

router = APIRouter(prefix="/api", tags=["currencies"])


@router.get("/currencies")
def list_currencies() -> dict:
    return currencies_out()
