from sqlalchemy.engine import make_url

from app.config import Settings


def test_neon_connection_url_uses_asyncpg_and_tls() -> None:
    settings = Settings(
        database_url=(
            "postgresql://autoparts:secret@ep-example-pooler.neon.tech/autoparts"
            "?sslmode=require&channel_binding=require"
        ),
        _env_file=None,
    )

    url = make_url(str(settings.database_url))

    assert url.drivername == "postgresql+asyncpg"
    assert url.query == {"ssl": "require"}
    assert url.password == "secret"


def test_asyncpg_connection_url_keeps_existing_tls_options() -> None:
    settings = Settings(
        database_url=("postgresql+asyncpg://autoparts:secret@db.example/autoparts?ssl=verify-full"),
        _env_file=None,
    )

    url = make_url(str(settings.database_url))

    assert url.drivername == "postgresql+asyncpg"
    assert url.query == {"ssl": "verify-full"}
