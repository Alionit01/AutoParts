from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from decimal import Decimal

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select

from app.config import Settings
from app.database import create_engine
from app.main import create_app
from app.models import Fitment
from app.seed import seed_database

BASE = "/api/v1"
pytestmark = pytest.mark.anyio


@pytest.fixture
def anyio_backend() -> str:
    return "asyncio"


@asynccontextmanager
async def request_client(config: Settings) -> AsyncIterator[AsyncClient]:
    app = create_app(config)
    async with (
        app.router.lifespan_context(app),
        AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client,
    ):
        yield client


@pytest.fixture
async def catalog_client(database_url: str) -> AsyncIterator[AsyncClient]:
    config = Settings(database_url=database_url, environment="development", _env_file=None)
    await seed_database(config)
    async with request_client(config) as client:
        yield client


async def test_catalog_query_validation_and_openapi():
    config = Settings(
        database_url="postgresql+asyncpg://autoparts@localhost/autoparts",
        environment="development",
        docs_enabled=True,
        _env_file=None,
    )
    async with request_client(config) as client:
        for path, params in (
            ("/products", {"page": 0}),
            ("/products", {"page_size": 49}),
            ("/products", {"sort": "unknown"}),
            ("/products", {"availability": "maybe"}),
            ("/products", {"min_price": "-1"}),
            ("/products", {"min_price": "10.001"}),
            ("/products", {"min_price": "100", "max_price": "5"}),
            ("/products", {"q": " "}),
            ("/products", {"unknown": "value"}),
            ("/products", {"vehicle_id": 2147483648}),
            ("/products/0", {}),
            ("/vehicles", {"model": "Corolla"}),
            ("/vehicles", {"make": "Toyota", "model": "Corolla", "year": 1800}),
            ("/vehicles", {"make": "Toyota", "model": "Corolla", "variant": "XLi"}),
        ):
            response = await client.get(BASE + path, params=params)
            assert response.status_code == 422, (path, params, response.json())
            assert response.json()["detail"]

        document = (await client.get("/openapi.json")).json()
        routes = document["paths"]
        assert {
            BASE + path
            for path in (
                "/products",
                "/products/{product_id}",
                "/categories",
                "/categories/{category_id}",
                "/vehicles",
                "/brands",
            )
        } <= routes.keys()
        assert {
            parameter["name"] for parameter in routes[BASE + "/products"]["get"]["parameters"]
        } == {
            "q",
            "brand",
            "category_id",
            "availability",
            "min_price",
            "max_price",
            "vehicle_id",
            "sort",
            "page",
            "page_size",
        }


@pytest.mark.integration
async def test_search_sort_and_page_boundaries(catalog_client: AsyncClient):
    client = catalog_client
    first = (
        await client.get(BASE + "/products", params={"sort": "price_asc", "page_size": 8})
    ).json()
    second = (
        await client.get(
            BASE + "/products", params={"sort": "price_asc", "page_size": 8, "page": 2}
        )
    ).json()
    assert first["total"] == second["total"] == 120
    assert first["total_pages"] == 15
    first_ids = {item["id"] for item in first["items"]}
    assert len(first_ids) == 8
    assert first_ids.isdisjoint(item["id"] for item in second["items"])
    prices = [Decimal(item["price"]) for item in first["items"] + second["items"]]
    assert prices == sorted(prices)

    descending = (
        await client.get(BASE + "/products", params={"sort": "price_desc", "page_size": 8})
    ).json()
    prices = [Decimal(item["price"]) for item in descending["items"]]
    assert prices == sorted(prices, reverse=True)
    assert prices[0] > Decimal(second["items"][-1]["price"])

    search = (await client.get(BASE + "/products", params={"q": "Toyota brake"})).json()
    assert search["total"] == 6
    assert all("Toyota" in row["name"] and "brake" in row["name"] for row in search["items"])
    sku = (await client.get(BASE + "/products", params={"q": "demo-ty-cor-pad"})).json()
    assert [row["sku"] for row in sku["items"]] == ["DEMO-TY-COR-PAD"]
    for term in ("xyz-no-catalog-part", "%", "_"):
        assert (await client.get(BASE + "/products", params={"q": term})).json()["total"] == 0
    outside = await client.get(BASE + "/products", params={"page": 999})
    assert outside.status_code == 200
    assert outside.json()["items"] == []
    assert outside.json()["total"] == 120


@pytest.mark.integration
async def test_categories_brands_prices_and_stock(catalog_client: AsyncClient):
    client = catalog_client
    categories = (await client.get(BASE + "/categories")).json()
    brakes = next(item for item in categories if item["name"] == "Brakes")
    assert len(categories) == 7
    assert brakes["product_count"] == 24
    assert (await client.get(f"{BASE}/categories/{brakes['id']}")).json() == brakes
    assert "Axleline" in (await client.get(BASE + "/brands")).json()

    data = (
        await client.get(
            BASE + "/products",
            params={
                "category_id": brakes["id"],
                "brand": "axleline",
                "availability": "in_stock",
                "min_price": "3000",
                "max_price": "6000",
                "page_size": 48,
            },
        )
    ).json()
    assert data["items"]
    for row in data["items"]:
        assert row["category"]["id"] == brakes["id"]
        assert row["brand"] == "Axleline"
        assert row["stock"] > 0
        assert Decimal("3000") <= Decimal(row["price"]) <= Decimal("6000")
        assert row["image_url"].startswith("/catalog/")
        assert row["is_demo"] is True

    out = (await client.get(BASE + "/products", params={"availability": "out_of_stock"})).json()
    assert out["items"] and all(row["stock"] == 0 for row in out["items"])
    assert (await client.get(f"{BASE}/products/{data['items'][0]['id']}")).json()["description"]
    assert (await client.get(BASE + "/products/2147483647")).status_code == 404
    assert (await client.get(BASE + "/categories/2147483647")).status_code == 404


@pytest.mark.integration
async def test_vehicle_hierarchy_and_exact_fitment(catalog_client: AsyncClient, database_url: str):
    client = catalog_client
    selection = {
        "make": "toyota",
        "model": "corolla",
        "year": 2017,
        "variant": "1.3 XLi MT",
    }
    matches = (await client.get(BASE + "/vehicles", params=selection)).json()
    assert len(matches) == 1
    vehicle = matches[0]
    assert vehicle["make"] == "Toyota"
    assert (await client.get(f"{BASE}/vehicles/{vehicle['id']}")).json() == vehicle
    wrong_variant = await client.get(
        BASE + "/vehicles", params={**selection, "variant": "Wrong variant"}
    )
    assert wrong_variant.json() == []

    async def expected_product_ids() -> set[int]:
        config = Settings(database_url=database_url, _env_file=None)
        engine = create_engine(config)
        try:
            async with engine.connect() as connection:
                return set(
                    await connection.scalars(
                        select(Fitment.product_id).where(Fitment.vehicle_id == vehicle["id"])
                    )
                )
        finally:
            await engine.dispose()

    expected = await expected_product_ids()
    parts = (await client.get(BASE + "/products", params={"vehicle_id": vehicle["id"]})).json()[
        "items"
    ]
    assert {row["id"] for row in parts} == expected
    assert len(expected) == 9 and all(row["matches_vehicle"] for row in parts)
    item_path = f"{BASE}/products/{parts[0]['id']}"
    assert (await client.get(item_path)).json()["matches_vehicle"] is None
    assert (await client.get(item_path, params={"vehicle_id": vehicle["id"]})).json()[
        "matches_vehicle"
    ] is True
    kia = (await client.get(BASE + "/vehicles", params={"make": "Kia"})).json()[0]
    assert (await client.get(item_path, params={"vehicle_id": kia["id"]})).json()[
        "matches_vehicle"
    ] is False
    assert (
        await client.get(BASE + "/products", params={"vehicle_id": 2147483647})
    ).status_code == 404
