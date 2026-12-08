from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.db import SessionLocal
from app.errors import register_error_handlers
from app.routes.categories import router as categories_router
from app.routes.currencies import router as currencies_router
from app.routes.exchange_rates import router
from app.routes.settings import router as settings_router
from app.startup import run_startup_tasks


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    run_startup_tasks(app.state.session_factory)
    yield


def health() -> dict[str, str]:
    return {"status": "ok"}


def create_app() -> FastAPI:
    app = FastAPI(title="Finance Tracker API", lifespan=lifespan)
    app.state.session_factory = SessionLocal

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    register_error_handlers(app)
    app.get("/api/health")(health)
    app.include_router(router)
    app.include_router(categories_router)
    app.include_router(settings_router)
    app.include_router(currencies_router)
    return app


app = create_app()
