import asyncio
from collections.abc import AsyncIterator
from dataclasses import dataclass
from decimal import Decimal
from typing import Any
from uuid import uuid4

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import delete, text, update
from sqlalchemy.ext.asyncio import AsyncEngine, async_sessionmaker

from app.config import Settings
from app.database import create_engine
from app.main import create_app
from app.models import Category, Order, Product, User

BASE = "/api/v1"
DELIVERY = {
    "recipient_name": "  Ayesha   Malik ",
    "phone": "0300-1234567",
    "address": "  21   Garden Road  ",
    "city": " Karachi ",
}
pytestmark = [pytest.mark.anyio, pytest.mark.integration]


@pytest.fixture
def anyio_backend() -> str:
    return "asyncio"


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


def checkout_input(cart: dict[str, Any], **overrides: str) -> dict[str, str]:
    return {
        **DELIVERY,
        "quote_version": cart["quote_version"],
        "idempotency_key": str(uuid4()),
        **overrides,
    }


async def test_cart_mutations_validate_quantities_and_isolate_owners(shop: Shop):
    client = shop.client
    owner, stranger = shop.buyers
    path = f"{BASE}/cart/items"
    line = f"{path}/{shop.part}"
    assert (await client.get(f"{BASE}/cart")).status_code == 401
    assert (await client.get(f"{BASE}/orders")).status_code == 401
    assert (
        await client.post(path, json={"product_id": shop.part, "quantity": 1})
    ).status_code == 401
    assert (await shop.cart(owner))["unit_count"] == 0
    for invalid in (0, -1, 100, 1.5, 1.0, "2", True):
        assert (
            await client.post(
                path, headers=owner, json={"product_id": shop.part, "quantity": invalid}
            )
        ).status_code == 422
        assert (
            await client.patch(line, headers=owner, json={"quantity": invalid})
        ).status_code == 422
    assert (
        await client.post(path, headers=owner, json={"product_id": shop.part, "quantity": 13})
    ).status_code == 409

    await asyncio.gather(shop.add(owner, shop.part), shop.add(owner, shop.part))
    cart = await shop.cart(owner)
    assert cart["unit_count"] == cart["items"][0]["quantity"] == 2
    assert cart["total"] == cart["items"][0]["subtotal"] == "238.50"
    assert await shop.stock(shop.part) == 12
    assert (await client.patch(line, headers=stranger, json={"quantity": 3})).status_code == 404
    assert (await client.delete(line, headers=stranger)).json()["items"] == []
    assert (await client.patch(line, headers=owner, json={"quantity": 3})).json()["unit_count"] == 3
    assert (await client.delete(line, headers=owner)).json()["unit_count"] == 0
    assert (await shop.cart(stranger))["items"] == []

    await shop.change_product(shop.part, stock=120)
    assert (await shop.add(owner, shop.part, 99))["unit_count"] == 99
    assert (
        await client.post(path, headers=owner, json={"product_id": shop.part, "quantity": 1})
    ).status_code == 409


@pytest.mark.parametrize("unavailable", ["stock", "product", "category"])
async def test_stale_lines_are_visible_and_removable(shop: Shop, unavailable: str):
    owner = shop.buyers[0]
    cart = await shop.add(owner, shop.part, 2)
    if unavailable == "category":
        async with shop.engine.begin() as connection:
            await connection.execute(
                update(Category).where(Category.id == shop.category_id).values(is_active=False)
            )
    else:
        await shop.change_product(
            shop.part, **({"stock": 1} if unavailable == "stock" else {"is_active": False})
        )
    rejected = await shop.client.post(f"{BASE}/checkout", headers=owner, json=checkout_input(cart))
    assert rejected.status_code == 409, rejected.text
    issue = rejected.json()["detail"]
    assert issue["code"] == "cart_unavailable"
    current = await shop.cart(owner)
    assert issue["cart"] == current
    assert current["unit_count"] == 2 and not current["can_checkout"]
    assert current["items"][0]["issue"]
    assert (
        await shop.client.post(
            f"{BASE}/cart/items", headers=owner, json={"product_id": shop.part, "quantity": 1}
        )
    ).status_code == 409
    removed = await shop.client.delete(f"{BASE}/cart/items/{shop.part}", headers=owner)
    assert removed.json()["items"] == []


async def test_checkout_rechecks_revision_prices_and_delivery(shop: Shop):
    client = shop.client
    owner = shop.buyers[0]
    cart = await shop.add(owner, shop.part)
    change = f"{BASE}/cart/items/{shop.part}"
    for quantity in (2, 1):
        assert (
            await client.patch(change, headers=owner, json={"quantity": quantity})
        ).status_code == 200
    rejected = await client.post(f"{BASE}/checkout", headers=owner, json=checkout_input(cart))
    assert rejected.status_code == 409 and rejected.json()["detail"]["code"] == "quote_changed"
    current = rejected.json()["detail"]["cart"]
    await shop.change_product(shop.part, price=Decimal("139.95"))
    changed = await client.post(f"{BASE}/checkout", headers=owner, json=checkout_input(current))
    assert changed.status_code == 409
    current = changed.json()["detail"]["cart"]
    assert current["total"] == "139.95"
    for invalid in (
        {"phone": "not a phone"},
        {"recipient_name": "  "},
        {"address": "x"},
        {"city": "\x00Karachi"},
        {"idempotency_key": "not-a-uuid"},
        {"quote_version": "outdated version"},
    ):
        assert (
            await client.post(
                f"{BASE}/checkout", headers=owner, json=checkout_input(current, **invalid)
            )
        ).status_code == 422
    payload = checkout_input(current)
    payment = await client.post(f"{BASE}/checkout", headers=owner, json=payload)
    assert payment.status_code == 201, payment.text
    order = payment.json()
    assert order["recipient_name"] == "Ayesha Malik"
    assert order["phone"] == "+923001234567"
    assert order["address"] == "21 Garden Road" and order["city"] == "Karachi"
    assert order["total"] == order["items"][0]["unit_price"] == "139.95"
    assert order["status"] == "pending"
    assert (await shop.cart(owner))["items"] == []
    await shop.change_product(shop.part, price=Decimal("299.95"))
    detail = await client.get(f"{BASE}/orders/{order['id']}", headers=owner)
    assert detail.json() == order
    history = await client.get(f"{BASE}/orders", headers=owner)
    assert [row["total"] for row in history.json()] == ["139.95"]


async def test_concurrent_checkout_replays_one_order_and_rejects_key_reuse(shop: Shop):
    owner = shop.buyers[0]
    payload = checkout_input(await shop.add(owner, shop.part, 2))
    responses = await asyncio.gather(
        *(shop.client.post(f"{BASE}/checkout", headers=owner, json=payload) for _ in range(2))
    )
    assert sorted(response.status_code for response in responses) == [200, 201]
    assert responses[0].json() == responses[1].json()
    assert await shop.stock(shop.part) == 10
    repeated = await shop.client.post(
        f"{BASE}/checkout", headers=owner, json={**payload, "address": "A different street"}
    )
    assert repeated.status_code == 409 and repeated.json()["detail"]["code"] == "key_reused"


async def test_two_orders_compete_for_last_unit(shop: Shop):
    await shop.change_product(shop.part, stock=1)
    key = str(uuid4())
    inputs = [
        checkout_input(await shop.add(owner, shop.part), idempotency_key=key)
        for owner in shop.buyers
    ]
    responses = await asyncio.gather(
        *(
            shop.client.post(f"{BASE}/checkout", headers=owner, json=payload)
            for owner, payload in zip(shop.buyers, inputs, strict=True)
        )
    )
    assert sorted(response.status_code for response in responses) == [201, 409]
    assert await shop.stock(shop.part) == 0
    for owner, response in zip(shop.buyers, responses, strict=True):
        cart = await shop.cart(owner)
        if response.status_code == 409:
            assert cart["unit_count"] == 1 and cart["items"][0]["available"] == 0
        else:
            assert cart["items"] == []


async def test_checkout_rolls_back_when_postgres_rejects_second_line(shop: Shop):
    owner = shop.buyers[0]
    await shop.add(owner, shop.part, 2)
    cart = await shop.add(owner, shop.other_part, 3)
    payload = checkout_input(cart)
    async with shop.engine.begin() as connection:
        await connection.execute(
            text(
                "ALTER TABLE order_items ADD CONSTRAINT ck_test_failed_line "
                f"CHECK (product_id <> {shop.other_part}) NOT VALID"
            )
        )
    try:
        response = await shop.client.post(f"{BASE}/checkout", headers=owner, json=payload)
        assert response.status_code == 500
        assert await shop.cart(owner) == cart
        assert await shop.stock(shop.part) == await shop.stock(shop.other_part) == 12
        assert (await shop.client.get(f"{BASE}/orders", headers=owner)).json() == []
    finally:
        async with shop.engine.begin() as connection:
            await connection.execute(
                text("ALTER TABLE order_items DROP CONSTRAINT ck_test_failed_line")
            )
    retry = await shop.client.post(f"{BASE}/checkout", headers=owner, json=payload)
    assert retry.status_code == 201 and len(retry.json()["items"]) == 2


async def test_order_ownership_roles_and_status_transitions(shop: Shop):
    client = shop.client
    owner, stranger = shop.buyers
    order = await client.post(
        f"{BASE}/checkout", headers=owner, json=checkout_input(await shop.add(owner, shop.part))
    )
    order_id = order.json()["id"]
    private = f"{BASE}/orders/{order_id}"
    admin = f"{BASE}/admin/orders/{order_id}/status"
    assert (await client.get(private, headers=stranger)).status_code == 404
    assert (await client.post(f"{private}/cancel", headers=stranger)).status_code == 404
    assert (await client.get(f"{BASE}/orders", headers=stranger)).json() == []
    assert (
        await client.patch(admin, headers=owner, json={"status": "confirmed"})
    ).status_code == 403
    assert (
        await client.patch(admin, headers=shop.admin, json={"status": "shipped"})
    ).status_code == 409
    for status in ("confirmed", "shipped", "delivered"):
        response = await client.patch(admin, headers=shop.admin, json={"status": status})
        assert response.status_code == 200 and response.json()["status"] == status
        assert (await client.post(f"{private}/cancel", headers=owner)).status_code == 409
    assert (
        await client.patch(admin, headers=shop.admin, json={"status": "cancelled"})
    ).status_code == 409
    assert await shop.stock(shop.part) == 11

    other_order = await client.post(
        f"{BASE}/checkout",
        headers=owner,
        json=checkout_input(await shop.add(owner, shop.other_part, 2)),
    )
    other_admin = f"{BASE}/admin/orders/{other_order.json()['id']}/status"
    for status in ("confirmed", "cancelled", "cancelled"):
        response = await client.patch(other_admin, headers=shop.admin, json={"status": status})
        assert response.status_code == 200 and response.json()["status"] == status
    assert (
        await client.patch(other_admin, headers=shop.admin, json={"status": "confirmed"})
    ).status_code == 409
    assert await shop.stock(shop.other_part) == 12


async def test_concurrent_owner_and_admin_cancellation_restore_stock_once(shop: Shop):
    client = shop.client
    owner = shop.buyers[0]
    await shop.add(owner, shop.other_part, 3)
    cart = await shop.add(owner, shop.part, 2)
    purchase = await client.post(f"{BASE}/checkout", headers=owner, json=checkout_input(cart))
    order_id = purchase.json()["id"]
    path = f"{BASE}/orders/{order_id}/cancel"
    first, second = await asyncio.gather(
        client.post(path, headers=owner),
        client.patch(
            f"{BASE}/admin/orders/{order_id}/status",
            headers=shop.admin,
            json={"status": "cancelled"},
        ),
    )
    assert first.status_code == second.status_code == 200
    assert first.json() == second.json() and first.json()["status"] == "cancelled"
    assert (await client.post(path, headers=owner)).json() == first.json()
    assert await shop.stock(shop.part) == await shop.stock(shop.other_part) == 12
