import asyncio
from collections.abc import AsyncIterator, Iterator
from contextlib import asynccontextmanager
from datetime import UTC, datetime, timedelta
from typing import Literal
from uuid import uuid4

import jwt
import pytest
from httpx import ASGITransport, AsyncClient
from pydantic import SecretStr
from sqlalchemy import delete, select, update

from app.auth.service import ALGORITHM, AUDIENCE, DEMO_ADMIN_EMAIL, ISSUER
from app.config import Settings
from app.database import create_engine
from app.main import create_app
from app.models import User
from app.seed import seed_database

TEST_DATABASE = "postgresql+asyncpg://autoparts:test@127.0.0.1:5432/autoparts"
KEY = "test-only-signing-key-for-autoparts-integration"
PASSWORD = "Throttle Cable Example 2026"


def settings(
    url: str, environment: Literal["development", "production"] = "development"
) -> Settings:
    return Settings(
        database_url=url, environment=environment, jwt_secret=SecretStr(KEY), _env_file=None
    )


@asynccontextmanager
async def client_for(config: Settings) -> AsyncIterator[AsyncClient]:
    app = create_app(config)
    async with (
        app.router.lifespan_context(app),
        AsyncClient(transport=ASGITransport(app=app), base_url="http://test/api/v1/") as client,
    ):
        yield client


def bearer(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def new_email(database_url: str) -> Iterator[str]:
    email = f"test-{uuid4().hex}@example.com"
    yield email

    async def clean_up() -> None:
        engine = create_engine(settings(database_url))
        try:
            async with engine.begin() as connection:
                await connection.execute(delete(User).where(User.email == email))
        finally:
            await engine.dispose()

    asyncio.run(clean_up())


def test_auth_requires_sign_in_and_returns_documented_errors():
    async def run() -> None:
        async with client_for(settings(TEST_DATABASE)) as client:
            for path, method in (
                ("auth/me", "GET"),
                ("auth/logout", "POST"),
                ("admin/access", "GET"),
            ):
                response = await client.request(method, path)
                assert response.status_code == 401
                assert response.headers["WWW-Authenticate"] == "Bearer"
                assert response.headers["Cache-Control"] == "no-store"

            invalid = await client.post(
                "auth/register",
                json={"email": "bad", "password": "private", "display_name": "Test"},
            )
            assert invalid.status_code == 422
            assert "private" not in invalid.text

            elevated = await client.post(
                "auth/register",
                json={
                    "email": "test@example.com",
                    "password": PASSWORD,
                    "display_name": "Test",
                    "role": "admin",
                    "is_demo": True,
                },
            )
            assert elevated.status_code == 422

            preflight = await client.options(
                "auth/me",
                headers={
                    "Origin": "http://localhost:3000",
                    "Access-Control-Request-Method": "PATCH",
                    "Access-Control-Request-Headers": "Authorization, Content-Type",
                },
            )
            assert preflight.status_code == 200

    asyncio.run(run())


def test_production_requires_a_signing_key():
    with pytest.raises(ValueError, match="AUTOPARTS_JWT_SECRET"):
        create_app(
            Settings(
                database_url=TEST_DATABASE,
                environment="production",
                jwt_secret=None,
                _env_file=None,
            )
        )


@pytest.mark.integration
def test_registration_rejects_concurrent_duplicate_and_stores_hash(
    database_url: str, new_email: str
):
    async def run() -> None:
        config = settings(database_url)
        payload = {"email": new_email, "display_name": "  Workshop Member ", "password": PASSWORD}
        async with client_for(config) as client:
            responses = await asyncio.gather(
                client.post("auth/register", json=payload),
                client.post("auth/register", json={**payload, "email": new_email.upper()}),
            )
            assert sorted(response.status_code for response in responses) == [201, 409]
            session = next(response.json() for response in responses if response.status_code == 201)
            assert session["user"] == {
                "id": session["user"]["id"],
                "email": new_email,
                "display_name": "Workshop Member",
                "role": "customer",
                "is_demo": False,
            }
            assert session["token_type"] == "bearer"
            assert session["expires_in"] == 1800
            me = await client.get("auth/me", headers=bearer(session["access_token"]))
            assert me.json() == session["user"]
            assert me.headers["Cache-Control"] == "no-store"

        engine = create_engine(config)
        try:
            async with engine.connect() as connection:
                stored_hash = await connection.scalar(
                    select(User.password_hash).where(User.email == new_email)
                )
                assert stored_hash is not None and stored_hash.startswith("$argon2id$")
                assert PASSWORD not in stored_hash
        finally:
            await engine.dispose()

    asyncio.run(run())


@pytest.mark.integration
def test_login_profile_roles_and_token_revocation(database_url: str, new_email: str):
    async def run() -> None:
        config = settings(database_url)
        credentials = {"email": new_email, "password": PASSWORD}
        async with client_for(config) as client:
            registered = await client.post(
                "auth/register", json={**credentials, "display_name": "First Name"}
            )
            assert registered.status_code == 201
            second_session = await client.post(
                "auth/login", json={**credentials, "email": new_email.upper()}
            )
            assert second_session.status_code == 200
            missing = await client.post(
                "auth/login", json={**credentials, "email": "missing-account@example.com"}
            )
            wrong = await client.post(
                "auth/login", json={**credentials, "password": "wrong password"}
            )
            assert missing.status_code == wrong.status_code == 401
            assert missing.json() == wrong.json() == {"detail": "Email or password is incorrect"}

            current = bearer(registered.json()["access_token"])
            other = bearer(second_session.json()["access_token"])
            assert (await client.get("admin/access", headers=current)).status_code == 403
            for field in ("id", "email", "role", "is_demo"):
                rejected = await client.patch(
                    "auth/me", json={"display_name": "New", field: "forbidden"}, headers=current
                )
                assert rejected.status_code == 422
            updated = await client.patch(
                "auth/me", json={"display_name": " Revised Name "}, headers=current
            )
            assert updated.status_code == 200
            assert updated.json()["display_name"] == "Revised Name"
            assert updated.json()["role"] == "customer"

            # A change by a trusted operator takes effect even with an existing JWT.
            engine = create_engine(config)
            try:
                async with engine.begin() as connection:
                    await connection.execute(
                        update(User).where(User.email == new_email).values(role="admin")
                    )
            finally:
                await engine.dispose()

            assert (await client.get("admin/access", headers=current)).status_code == 200
            assert (await client.post("auth/logout", headers=current)).status_code == 204
            assert (await client.post("auth/logout", headers=current)).status_code == 204
            assert (await client.get("auth/me", headers=current)).status_code == 401
            assert (await client.get("auth/me", headers=other)).status_code == 200

    asyncio.run(run())


@pytest.mark.integration
def test_expired_mismatched_unstored_and_tampered_tokens(database_url: str, new_email: str):
    async def run() -> None:
        config = settings(database_url)
        async with client_for(config) as client:
            response = await client.post(
                "auth/register",
                json={"email": new_email, "password": PASSWORD, "display_name": "Token Test"},
            )
            assert response.status_code == 201
            token = response.json()["access_token"]
            claims = jwt.decode(
                token, KEY, algorithms=[ALGORITHM], issuer=ISSUER, audience=AUDIENCE
            )
            now = datetime.now(UTC)
            invalid_tokens = (
                jwt.encode(claims, KEY + "different", algorithm=ALGORITHM),
                jwt.encode({**claims, "exp": now - timedelta(seconds=1)}, KEY, algorithm=ALGORITHM),
                jwt.encode({**claims, "aud": "other"}, KEY, algorithm=ALGORITHM),
                jwt.encode(
                    {**claims, "sub": str(int(claims["sub"]) + 1)}, KEY, algorithm=ALGORITHM
                ),
                jwt.encode({**claims, "jti": str(uuid4())}, KEY, algorithm=ALGORITHM),
            )
            for invalid in invalid_tokens:
                assert (await client.get("auth/me", headers=bearer(invalid))).status_code == 401

    asyncio.run(run())


@pytest.mark.integration
def test_demo_admin_is_disabled_in_production(database_url: str):
    async def run() -> None:
        development = settings(database_url)
        await seed_database(development)
        credentials = {"email": DEMO_ADMIN_EMAIL, "password": "AutoPartsDemoAdmin!26"}
        async with client_for(development) as client:
            response = await client.post("auth/login", json=credentials)
            assert response.status_code == 200
            assert response.json()["user"]["is_demo"]
            token = response.json()["access_token"]
            assert (await client.get("admin/access", headers=bearer(token))).status_code == 200

        async with client_for(settings(database_url, "production")) as client:
            assert (await client.post("auth/login", json=credentials)).status_code == 401
            assert (await client.get("admin/access", headers=bearer(token))).status_code == 401
            reserved = await client.post(
                "auth/register", json={**credentials, "display_name": "Public Registration"}
            )
            assert reserved.status_code == 409

    asyncio.run(run())
