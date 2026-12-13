import asyncio
import os
from unittest.mock import AsyncMock

import pytest
from httpx import ASGITransport, AsyncClient

from app.config import Settings
from app.main import create_app

TEST_URL = "postgresql+asyncpg://autoparts:test@127.0.0.1:5432/autoparts"


@pytest.fixture
def request_api():
    return make_request(TEST_URL)


def make_request(database_url: str):
    app = create_app(
        Settings(
            database_url=database_url,
            cors_origins=["http://localhost:3000"],
            docs_enabled=True,
            _env_file=None,
        )
    )

    def request(method, path, **kwargs):
        async def send():
            async with (
                app.router.lifespan_context(app),
                AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client,
            ):
                return await client.request(method, path, **kwargs)

        return asyncio.run(send())

    return request


def test_ready(request_api, monkeypatch):
    check = AsyncMock()
    monkeypatch.setattr("app.api.health.check_database", check)

    response = request_api("GET", "/api/v1/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok", "database": "ok"}
    check.assert_awaited_once()


def test_database_failure_does_not_expose_details(request_api, monkeypatch):
    monkeypatch.setattr(
        "app.api.health.check_database",
        AsyncMock(side_effect=OSError("internal connection details")),
    )

    response = request_api("GET", "/api/v1/health")

    assert response.status_code == 503
    assert response.json() == {"status": "unavailable", "database": "unavailable"}


def test_openapi_and_swagger(request_api):
    spec = request_api("GET", "/openapi.json")
    assert spec.status_code == 200
    operation = spec.json()["paths"]["/api/v1/health"]["get"]
    assert {"200", "503"} <= operation["responses"].keys()
    swagger = request_api("GET", "/docs")
    assert swagger.status_code == 200
    assert "Swagger UI" in swagger.text


def test_cors_allows_configured_origin_only(request_api):
    for origin, allowed in (
        ("http://localhost:3000", True),
        ("https://unconfigured.example", False),
    ):
        response = request_api(
            "OPTIONS",
            "/api/v1/health",
            headers={"Origin": origin, "Access-Control-Request-Method": "GET"},
        )
        assert response.status_code == (200 if allowed else 400)
        assert response.headers.get("access-control-allow-origin") == (origin if allowed else None)


@pytest.mark.integration
def test_health_checks_live_postgres():
    url = os.environ.get("AUTOPARTS_TEST_DATABASE_URL")
    if url is None:
        pytest.skip("Set AUTOPARTS_TEST_DATABASE_URL to a test PostgreSQL database")
    response = make_request(url)("GET", "/api/v1/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok", "database": "ok"}
