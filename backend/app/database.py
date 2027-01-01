from collections.abc import AsyncIterator
from ssl import SSLContext, create_default_context

from fastapi import Request
from sqlalchemy import pool, text
from sqlalchemy.engine import make_url
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, create_async_engine
from sqlalchemy.orm import DeclarativeBase

from app.config import Settings


class Base(DeclarativeBase):
    """Shared metadata for SQLAlchemy and Alembic."""


def create_engine(settings: Settings, *, migrations: bool = False) -> AsyncEngine:
    url = make_url(str(settings.database_url))
    use_external_pool = not settings.database_pool_enabled
    connect_args: dict[str, int | SSLContext] = {
        "timeout": 10 if migrations or use_external_pool else 3
    }
    if url.query.get("ssl") == "verify-full" and "sslrootcert" not in url.query:
        url = url.difference_update_query(["ssl"])
        connect_args["ssl"] = create_default_context()

    if not migrations:
        connect_args["command_timeout"] = 3

    if migrations or use_external_pool:
        return create_async_engine(url, poolclass=pool.NullPool, connect_args=connect_args)

    return create_async_engine(url, pool_pre_ping=True, pool_timeout=3, connect_args=connect_args)


async def check_database(engine: AsyncEngine) -> None:
    async with engine.connect() as connection:
        await connection.execute(text("SELECT 1"))


async def get_session(request: Request) -> AsyncIterator[AsyncSession]:
    async with request.app.state.session_factory() as session:
        yield session
