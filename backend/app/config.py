from typing import Annotated, Literal

from pydantic import AnyHttpUrl, Field, PostgresDsn, SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy.engine import make_url


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_prefix="AUTOPARTS_",
        env_file=".env",
        env_file_encoding="utf-8",
        hide_input_in_errors=True,
    )

    database_url: PostgresDsn
    database_pool_enabled: bool = True
    cors_origins: list[AnyHttpUrl] = [
        AnyHttpUrl("http://localhost:3000"),
        AnyHttpUrl("http://127.0.0.1:3000"),
    ]
    docs_enabled: bool = True
    environment: Literal["development", "production"] = "production"
    jwt_secret: SecretStr | None = None
    jwt_lifetime_minutes: Annotated[int, Field(ge=5, le=60)] = 30

    @field_validator("database_url", mode="before")
    @classmethod
    def normalize_postgres_url(cls, value: object) -> object:
        if not isinstance(value, str):
            return value

        url = make_url(value)
        if url.drivername not in {"postgres", "postgresql"}:
            return value

        query = dict(url.query)
        sslmode = query.pop("sslmode", None)
        query.pop("channel_binding", None)
        if sslmode is not None:
            query.setdefault("ssl", sslmode)

        return url.set(drivername="postgresql+asyncpg", query=query).render_as_string(
            hide_password=False
        )

    @field_validator("jwt_secret")
    @classmethod
    def require_long_signing_key(cls, secret: SecretStr | None) -> SecretStr | None:
        if secret is not None and len(secret.get_secret_value().encode()) < 32:
            raise ValueError("JWT signing key must be at least 32 bytes")
        return secret

    @field_validator("database_url")
    @classmethod
    def require_asyncpg(cls, url: PostgresDsn) -> PostgresDsn:
        if url.scheme != "postgresql+asyncpg":
            raise ValueError("Use a postgresql+asyncpg connection URL")
        return url

    @field_validator("cors_origins")
    @classmethod
    def require_origins(cls, urls: list[AnyHttpUrl]) -> list[AnyHttpUrl]:
        for url in urls:
            if url.path != "/" or url.query or url.fragment or url.username or url.password:
                raise ValueError("CORS entries must contain only a scheme, host and port")
        return urls
