import asyncio
from uuid import uuid4

import pytest
from conftest import BASE, Shop
from sqlalchemy import delete

from app.models import Category, Vehicle

ADMIN = f"{BASE}/admin"
pytestmark = [pytest.mark.anyio, pytest.mark.integration]


@pytest.fixture
def anyio_backend() -> str:
    return "asyncio"


async def test_admin_routes_require_a_live_admin_session(shop: Shop):
    paths = [
        ("GET", "/products", None),
        ("POST", "/products", {}),
        ("GET", f"/products/{shop.part}", None),
        ("PUT", f"/products/{shop.part}", {}),
        ("PATCH", f"/products/{shop.part}/stock", {"expected_stock": 12, "stock": 0}),
        ("PATCH", f"/products/{shop.part}/availability", {"is_active": False}),
        ("POST", f"/products/{shop.part}/fitments", {"vehicle_id": 1}),
        ("DELETE", f"/products/{shop.part}/fitments/1", None),
        ("GET", "/categories", None),
        ("POST", "/categories", {"name": "Test"}),
        ("GET", f"/categories/{shop.category_id}", None),
        ("PUT", f"/categories/{shop.category_id}", {"name": "Test"}),
        ("PATCH", f"/categories/{shop.category_id}/availability", {"is_active": False}),
        ("GET", "/vehicles", None),
        ("POST", "/vehicles", {}),
        ("GET", "/vehicles/1", None),
        ("PUT", "/vehicles/1", {}),
        ("DELETE", "/vehicles/1", None),
        ("GET", "/orders", None),
        ("GET", "/orders/1", None),
        ("PATCH", "/orders/1/status", {"status": "cancelled"}),
    ]
    for method, path, body in paths:
        unauthenticated = await shop.client.request(method, ADMIN + path, json=body)
        customer = await shop.client.request(
            method, ADMIN + path, json=body, headers=shop.buyers[0]
        )
        assert unauthenticated.status_code == 401, (method, path, unauthenticated.text)
        assert customer.status_code == 403, (method, path, customer.text)
    assert await shop.stock(shop.part) == 12


async def test_admin_product_and_category_changes_update_storefront(shop: Shop):
    client, admin = shop.client, shop.admin
    suffix = uuid4().hex
    created_category = await client.post(
        f"{ADMIN}/categories", headers=admin, json={"name": f"Test category {suffix}"}
    )
    assert created_category.status_code == 201, created_category.text
    extra_category = created_category.json()["id"]
    try:
        duplicate = await client.post(
            f"{ADMIN}/categories", headers=admin, json={"name": f"Test category {suffix}"}
        )
        assert duplicate.status_code == 409
    finally:
        async with shop.engine.begin() as db:
            await db.execute(delete(Category).where(Category.id == extra_category))

    payload = {
        "sku": f"ADMIN-{suffix}",
        "name": "  Demo filter ",
        "brand": "Fixture",
        "category_id": shop.category_id,
        "price": "1245.50",
        "description": "Fixture description",
        "image_url": "/catalog/oil.webp",
    }
    for invalid in (
        {"price": "-0.01"},
        {"price": "19.999"},
        {"stock": 1.5},
        {"stock": -1},
        {"image_url": "https://example.com/img.webp"},
    ):
        response = await client.post(
            f"{ADMIN}/products", headers=admin, json={**payload, **invalid}
        )
        assert response.status_code == 422
    invalid_category = await client.post(
        f"{ADMIN}/products", headers=admin, json={**payload, "category_id": 2147483647}
    )
    assert invalid_category.status_code == 404

    result = await client.post(f"{ADMIN}/products", headers=admin, json={**payload, "stock": 5})
    assert result.status_code == 201, result.text
    product = result.json()
    assert product["name"] == "Demo filter" and product["price"] == "1245.50"
    duplicate = await client.post(f"{ADMIN}/products", headers=admin, json=payload)
    assert duplicate.status_code == 409
    product_id = product["id"]
    path = f"{ADMIN}/products/{product_id}"
    public = f"{BASE}/products/{product_id}"
    assert (await client.get(public)).status_code == 200
    renamed = await client.put(
        path, headers=admin, json={**payload, "name": "Renamed filter", "price": "1300"}
    )
    assert renamed.status_code == 200 and renamed.json()["stock"] == 5
    assert (await client.get(public)).json()["price"] == "1300.00"
    query = await client.get(
        f"{ADMIN}/products", headers=admin, params={"q": "renamed fixture", "page_size": 1}
    )
    assert query.json()["total"] == 1 and query.json()["items"][0]["id"] == product_id

    buyer = shop.buyers[0]
    await shop.add(buyer, product_id)
    category = f"{ADMIN}/categories/{shop.category_id}"
    assert (
        await client.put(category, headers=admin, json={"name": f"Renamed {suffix}"})
    ).status_code == 200
    for endpoint in (f"{category}/availability", f"{path}/availability"):
        assert (
            await client.patch(endpoint, headers=admin, json={"is_active": False})
        ).status_code == 200
        assert (await client.get(public)).status_code == 404
        assert not (await shop.cart(buyer))["can_checkout"]
        detail = await client.get(path, headers=admin)
        assert detail.status_code == 200 and detail.json()["stock"] == 5
        assert (
            await client.patch(endpoint, headers=admin, json={"is_active": True})
        ).status_code == 200
        assert (await client.get(public)).status_code == 200
        assert (await shop.cart(buyer))["can_checkout"]
    categories = (await client.get(f"{ADMIN}/categories", headers=admin)).json()
    assert next(row for row in categories if row["id"] == shop.category_id)["product_count"] == 3


async def test_admin_vehicles_link_to_real_public_fitment_rows(shop: Shop):
    client, admin = shop.client, shop.admin
    name = f"Test car {uuid4().hex}"
    data = {"make": "Fixture", "model": name, "year": 2025, "variant": "1.4 MT"}
    invalid = await client.post(f"{ADMIN}/vehicles", headers=admin, json={**data, "year": "2025"})
    assert invalid.status_code == 422
    created = await client.post(f"{ADMIN}/vehicles", headers=admin, json=data)
    assert created.status_code == 201, created.text
    vehicle_id = created.json()["id"]
    try:
        assert (await client.post(f"{ADMIN}/vehicles", headers=admin, json=data)).status_code == 409
        changed = await client.put(
            f"{ADMIN}/vehicles/{vehicle_id}", headers=admin, json={**data, "year": 2026}
        )
        assert changed.status_code == 200 and changed.json()["year"] == 2026
        found = await client.get(f"{ADMIN}/vehicles", headers=admin, params={"q": f"{name} 2026"})
        assert [vehicle["id"] for vehicle in found.json()["items"]] == [vehicle_id]

        fitments = f"{ADMIN}/products/{shop.part}/fitments"
        missing = await client.post(fitments, headers=admin, json={"vehicle_id": 2147483647})
        assert missing.status_code == 404
        for _ in range(2):
            assert (
                await client.post(fitments, headers=admin, json={"vehicle_id": vehicle_id})
            ).status_code == 204
        assigned = await client.get(f"{ADMIN}/products/{shop.part}", headers=admin)
        assert [vehicle["id"] for vehicle in assigned.json()["fitments"]] == [vehicle_id]
        public = await client.get(f"{BASE}/products", params={"vehicle_id": vehicle_id})
        assert [row["id"] for row in public.json()["items"]] == [shop.part]
        assert (
            await client.delete(f"{ADMIN}/vehicles/{vehicle_id}", headers=admin)
        ).status_code == 409
        assert (await client.delete(f"{fitments}/{vehicle_id}", headers=admin)).status_code == 204
        assert (
            await client.delete(f"{ADMIN}/vehicles/{vehicle_id}", headers=admin)
        ).status_code == 204
        assert (await client.get(f"{BASE}/vehicles/{vehicle_id}")).status_code == 404
    finally:
        async with shop.engine.begin() as db:
            await db.execute(delete(Vehicle).where(Vehicle.id == vehicle_id))


async def test_stock_edits_and_admin_order_updates_preserve_inventory(shop: Shop):
    client, admin = shop.client, shop.admin
    stock_path = f"{ADMIN}/products/{shop.part}/stock"
    updates = await asyncio.gather(
        *(
            client.patch(stock_path, headers=admin, json={"expected_stock": 12, "stock": stock})
            for stock in (17, 20)
        )
    )
    assert sorted(response.status_code for response in updates) == [200, 409]
    stock = await shop.stock(shop.part)
    assert stock in (17, 20)
    assert (
        await client.patch(stock_path, headers=admin, json={"expected_stock": stock, "stock": "4"})
    ).status_code == 422

    buyer = shop.buyers[0]
    cart = await shop.add(buyer, shop.part, 2)
    purchase = await client.post(
        f"{BASE}/checkout",
        headers=buyer,
        json={
            "idempotency_key": str(uuid4()),
            "quote_version": cart["quote_version"],
            "recipient_name": "Test Recipient",
            "address": "21 Test Street",
            "city": "Karachi",
            "phone": "03000123456",
        },
    )
    assert purchase.status_code == 201, purchase.text
    order_id = purchase.json()["id"]
    assert (
        await client.patch(stock_path, headers=admin, json={"expected_stock": stock, "stock": 3})
    ).status_code == 409
    assert (
        await client.patch(
            stock_path, headers=admin, json={"expected_stock": stock - 2, "stock": 2147483647}
        )
    ).status_code == 409
    assert (
        await client.patch(
            stock_path, headers=admin, json={"expected_stock": stock - 2, "stock": 3}
        )
    ).status_code == 200

    orders = f"{ADMIN}/orders"
    pending = await client.get(
        orders, headers=admin, params={"order_id": order_id, "status": "pending"}
    )
    assert pending.json()["items"][0]["customer_name"] == "Checkout Tester"
    assert pending.json()["total"] == 1
    detail = await client.get(f"{orders}/{order_id}", headers=admin)
    assert detail.json()["allowed_statuses"] == ["confirmed", "cancelled"]
    assert detail.json()["address"] == "21 Test Street"
    assert detail.json()["items"][0]["unit_price"] == "119.25"
    path = f"{orders}/{order_id}/status"
    assert (
        await client.patch(path, headers=admin, json={"status": "confirmed"})
    ).status_code == 200
    for _ in range(2):
        assert (
            await client.patch(path, headers=admin, json={"status": "cancelled"})
        ).status_code == 200
    assert await shop.stock(shop.part) == 5
    assert (await client.get(f"{orders}/{order_id}", headers=admin)).json()[
        "allowed_statuses"
    ] == []
    assert (
        await client.get(orders, headers=admin, params={"order_id": order_id, "status": "pending"})
    ).json()["items"] == []
