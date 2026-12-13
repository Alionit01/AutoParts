from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware

from app.api.health import router as health_router
from app.config import Settings
from app.database import create_engine
from app.errors import internal_error, validation_error


def create_app(settings: Settings | None = None) -> FastAPI:
    config = settings if settings is not None else Settings()

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        engine = create_engine(config)
        app.state.database = engine
        try:
            yield
        finally:
            await engine.dispose()

    app = FastAPI(
        title="AutoParts API",
        version="0.1.0",
        description="REST API for the AutoParts vehicle-fitment storefront.",
        docs_url="/docs" if config.docs_enabled else None,
        openapi_url="/openapi.json" if config.docs_enabled else None,
        redoc_url=None,
        lifespan=lifespan,
    )
    app.add_exception_handler(RequestValidationError, validation_error)
    app.add_exception_handler(Exception, internal_error)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[str(origin).rstrip("/") for origin in config.cors_origins],
        allow_methods=["GET"],
    )
    app.include_router(health_router, prefix="/api/v1")
    return app
