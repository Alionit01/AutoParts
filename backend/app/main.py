from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.ext.asyncio import async_sessionmaker
from starlette.middleware.base import RequestResponseEndpoint

from app.admin.router import router as administration_router
from app.api.health import router as health_router
from app.auth.router import admin_router
from app.auth.router import router as auth_router
from app.auth.service import AuthService
from app.catalog.router import router as catalog_router
from app.commerce.router import router as commerce_router
from app.config import Settings
from app.database import create_engine
from app.errors import internal_error, validation_error


def create_app(settings: Settings | None = None) -> FastAPI:
    config = settings if settings is not None else Settings()
    auth = AuthService(config)

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        engine = create_engine(config)
        app.state.database = engine
        app.state.session_factory = async_sessionmaker(engine, expire_on_commit=False)
        try:
            yield
        finally:
            await engine.dispose()

    app = FastAPI(
        title="AutoParts API",
        version="0.5.0",
        description="REST API for the AutoParts vehicle-fitment storefront.",
        docs_url="/docs" if config.docs_enabled else None,
        openapi_url="/openapi.json" if config.docs_enabled else None,
        redoc_url=None,
        lifespan=lifespan,
    )
    app.state.auth = auth
    app.add_exception_handler(RequestValidationError, validation_error)
    app.add_exception_handler(Exception, internal_error)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[str(origin).rstrip("/") for origin in config.cors_origins],
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
        allow_headers=["Authorization"],
    )

    @app.middleware("http")
    async def uncached_api(request: Request, call_next: RequestResponseEndpoint) -> Response:
        response = await call_next(request)
        if request.url.path.startswith("/api/v1/"):
            response.headers["Cache-Control"] = "no-store"
        return response

    app.include_router(catalog_router, prefix="/api/v1")
    app.include_router(commerce_router, prefix="/api/v1")
    app.include_router(health_router, prefix="/api/v1")
    app.include_router(auth_router, prefix="/api/v1")
    app.include_router(admin_router, prefix="/api/v1")
    app.include_router(administration_router, prefix="/api/v1")
    return app
