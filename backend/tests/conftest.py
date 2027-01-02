import os
from collections.abc import AsyncIterator
from dataclasses import dataclass
from decimal import Decimal
from typing import Any
from uuid import uuid4

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import delete, update
from sqlalchemy.ext.asyncio import AsyncEngine, async_sessionmaker

from app.config import Settings
from app.database import create_engine
from app.main import create_app
from app.models import Category, Order, Product, User

BASE = "/api/v1"


@pytest.fixture
def database_url() -> str:
    url = os.environ.get("AUTOPARTS_TEST_DATABASE_URL")
    if not url:
        pytest.skip("Set AUTOPARTS_TEST_DATABASE_URL to a migrated test PostgreSQL database")
    return url


@dataclass
class Shop:
    client: AsyncClient
    engine: AsyncEngine
    category_id: int
    buyers: tuple[dict[str, str], dict[str, str]]
    admin: dict[str, str]
    part: int
    other_part: int

    async def cart(self, owner: dict[str, str]) -> dict[str, Any]:
        response = await self.client.get(f"{BASE}/cart", headers=owner)
        assert response.status_code == 200, response.text
        return response.json()

    async def add(self, owner: dict[str, str], part: int, quantity: int = 1) -> dict[str, Any]:
        response = await self.client.post(
            f"{BASE}/cart/items", headers=owner, json={"product_id": part, "quantity": quantity}
        )
        assert response.status_code == 200, response.text
        return response.json()

    async def stock(self, part: int) -> int:
        async with async_sessionmaker(self.engine)() as db:
            product = await db.get_one(Product, part)
            return product.stock

    async def change_product(self, part: int, **values: Any) -> None:
        async with self.engine.begin() as connection:
            await connection.execute(update(Product).where(Product.id == part).values(**values))


@pytest.fixture
async def shop(database_url: str) -> AsyncIterator[Shop]:
    suffix = uuid4().hex
    user_ids: list[int] = []
    config = Settings(database_url=database_url, environment="development", _env_file=None)
    engine = create_engine(config)
    category = Category(name=f"Checkout fixture {suffix}")
    async with async_sessionmaker(engine, expire_on_commit=False)() as db:
        db.add(category)
        parts = [
            Product(
                category=category,
                sku=f"CHECKOUT-{index}-{suffix}",
                name=f"Checkout part {index}",
                brand="Fixture",
                description="Test part",
                price=Decimal("119.25"),
                stock=12,
            )
            for index in range(2)
        ]
        db.add_all(parts)
        await db.commit()

    app = create_app(config)
    try:
        async with (
            app.router.lifespan_context(app),
            AsyncClient(
                transport=ASGITransport(app=app, raise_app_exceptions=False), base_url="http://test"
            ) as client,
        ):
            accounts = []
            for index in range(3):
                response = await client.post(
                    f"{BASE}/auth/register",
                    json={
                        "email": f"checkout-{index}-{suffix}@example.com",
                        "password": "Checkout integration password!",
                        "display_name": "Checkout Tester",
                    },
                )
                assert response.status_code == 201, response.text
                data = response.json()
                user_ids.append(data["user"]["id"])
                accounts.append({"Authorization": f"Bearer {data['access_token']}"})
            async with engine.begin() as connection:
                await connection.execute(
                    update(User).where(User.id == user_ids[-1]).values(role="admin")
                )
            yield Shop(
                client,
                engine,
                category.id,
                (accounts[0], accounts[1]),
                accounts[2],
                parts[0].id,
                parts[1].id,
            )
    finally:
        async with engine.begin() as connection:
            await connection.execute(delete(Order).where(Order.user_id.in_(user_ids)))
            await connection.execute(delete(User).where(User.id.in_(user_ids)))
            await connection.execute(delete(Product).where(Product.category_id == category.id))
            await connection.execute(delete(Category).where(Category.id == category.id))
        await engine.dispose()
