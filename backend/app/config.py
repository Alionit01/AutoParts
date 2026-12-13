from pydantic import AnyHttpUrl, PostgresDsn, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_prefix="AUTOPARTS_",
        env_file=".env",
        env_file_encoding="utf-8",
        hide_input_in_errors=True,
    )

    database_url: PostgresDsn
    cors_origins: list[AnyHttpUrl] = [
        AnyHttpUrl("http://localhost:3000"),
        AnyHttpUrl("http://127.0.0.1:3000"),
    ]
    docs_enabled: bool = True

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
