import asyncio
from decimal import Decimal

import pytest
from sqlalchemy import delete, func, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.config import Settings
from app.database import create_engine
from app.models import Cart, CartItem, Category, Fitment, Order, OrderItem, Product, User, Vehicle
from app.seed import SeedCounts, seed_database


@pytest.mark.integration
def test_postgres_relationships_and_constraints(database_url: str):
    async def run() -> None:
        engine = create_engine(Settings(database_url=database_url, _env_file=None))
        try:
            async with AsyncSession(engine) as db:
                category = Category(name="Integration checks")
                product = Product(
                    category=category,
                    sku="INTEGRATION-001",
                    brand="Test Brand",
                    name="Test Part",
                    description="A transaction-local product fixture.",
                    price=Decimal("1250.50"),
                    stock=0,
                )
                vehicle = Vehicle(make="Toyota", model="Yaris", year=2021, variant="Test Variant")
                user = User(
                    email="data-constraints@example.com",
                    display_name="Test",
                    password_hash="fixture",
                )
                cart = Cart(user=user)
                order = Order(user=user, address="Test address", total=Decimal("1250.50"))
                db.add_all(
                    [
                        CartItem(cart=cart, product=product, quantity=1),
                        OrderItem(
                            order=order, product=product, quantity=1, unit_price=product.price
                        ),
                        Fitment(product=product, vehicle=vehicle),
                    ]
                )
                await db.flush()
                product_id, vehicle_id, cart_id = product.id, vehicle.id, cart.id
                user_id, category_id, order_id = user.id, category.id, order.id

                fitment = await db.scalar(
                    select(Fitment)
                    .options(selectinload(Fitment.vehicle))
                    .where(Fitment.product_id == product_id)
                )
                assert fitment is not None and fitment.vehicle is vehicle

                # Savepoints isolate each rejected mutation inside one transaction.
                invalid_rows = (
                    User(email=user.email, display_name="Duplicate", password_hash="fixture"),
                    User(
                        email="uppercase@EXAMPLE.COM", display_name="Test", password_hash="fixture"
                    ),
                    User(
                        email="other@example.com",
                        display_name="Test",
                        password_hash="fixture",
                        role="owner",
                    ),
                    Product(
                        category_id=category_id,
                        sku=product.sku,
                        name="Test",
                        brand="Test",
                        price=Decimal("1"),
                        description="Duplicate SKU",
                    ),
                    Product(
                        category_id=-1,
                        sku="MISSING-CATEGORY",
                        name="Test",
                        brand="Test",
                        price=Decimal("1"),
                        description="Orphan product",
                    ),
                    Vehicle(make="Toyota", model="Yaris", year=2021, variant="Test Variant"),
                    Fitment(product_id=product_id, vehicle_id=vehicle_id),
                    Fitment(product_id=product_id, vehicle_id=-1),
                    Cart(user_id=user_id),
                    CartItem(cart_id=cart_id, product_id=product_id, quantity=2),
                    CartItem(cart_id=cart_id, product_id=product_id, quantity=0),
                    Order(
                        user_id=user_id,
                        address="Test address",
                        status="refunded",
                        total=Decimal("0"),
                    ),
                    OrderItem(
                        order_id=order_id,
                        product_id=product_id,
                        quantity=0,
                        unit_price=Decimal("0"),
                    ),
                    OrderItem(
                        order_id=order_id,
                        product_id=product_id,
                        quantity=1,
                        unit_price=Decimal("-1"),
                    ),
                )
                # Core inserts avoid reusing the identities of already loaded ORM objects.
                for row in invalid_rows:
                    values = {key: val for key, val in vars(row).items() if not key.startswith("_")}
                    with pytest.raises(IntegrityError):
                        async with db.begin_nested():
                            await db.execute(row.__table__.insert().values(values))

                for values in (
                    {"price": Decimal("-0.01")},
                    {"price": Decimal("NaN")},
                    {"stock": -1},
                ):
                    with pytest.raises(IntegrityError):
                        async with db.begin_nested():
                            await db.execute(
                                update(Product).where(Product.id == product_id).values(values)
                            )

                await db.execute(
                    update(Product).where(Product.id == product_id).values(price=Decimal("1770.00"))
                )
                snapshot = await db.scalar(
                    select(OrderItem.unit_price).where(OrderItem.order_id == order_id)
                )
                assert snapshot == Decimal("1250.50")
                await db.execute(delete(Cart).where(Cart.id == cart_id))
                assert (
                    await db.scalar(select(CartItem.id).where(CartItem.cart_id == cart_id)) is None
                )
                with pytest.raises(IntegrityError):
                    async with db.begin_nested():
                        await db.execute(delete(Product).where(Product.id == product_id))
        finally:
            await engine.dispose()

    asyncio.run(run())


@pytest.mark.integration
def test_idempotent_dataset(database_url: str):
    async def run() -> None:
        config = Settings(database_url=database_url, environment="development", _env_file=None)
        engine = create_engine(config)
        try:
            expected = SeedCounts(7, 120, 5, 12, 72, 648, 2)
            async with engine.connect() as connection:
                demo_accounts = select(func.count()).select_from(User).where(User.is_demo)
                before = await connection.scalar(demo_accounts)
            production = Settings(
                database_url=database_url, environment="production", _env_file=None
            )
            assert await seed_database(production, catalog_only=True) == SeedCounts(
                7, 120, 5, 12, 72, 648, 0
            )
            async with engine.connect() as connection:
                assert await connection.scalar(demo_accounts) == before

            snapshots = []
            for _ in range(2):
                assert await seed_database(config) == expected
                async with engine.connect() as connection:
                    products = (
                        await connection.execute(
                            select(Product.id, Product.sku, Product.stock)
                            .where(Product.is_demo)
                            .order_by(Product.sku)
                        )
                    ).all()
                    fitments = (
                        await connection.execute(
                            select(Fitment.product_id, func.count(Fitment.vehicle_id))
                            .join(Product)
                            .where(Product.is_demo)
                            .group_by(Fitment.product_id)
                            .order_by(Fitment.product_id)
                        )
                    ).all()
                    accounts = (
                        await connection.execute(
                            select(User.id, User.role).where(User.is_demo).order_by(User.role)
                        )
                    ).all()
                    snapshots.append((products, fitments, accounts))

            assert snapshots[0] == snapshots[1]
            products, fitments, accounts = snapshots[0]
            assert len(products) == len(fitments) == expected.products
            assert any(stock == 0 for _, _, stock in products)
            assert {count for _, count in fitments} == {3, 6}
            assert sum(count for _, count in fitments) == expected.fitments
            assert [role for _, role in accounts] == ["admin", "customer"]
        finally:
            await engine.dispose()

    asyncio.run(run())


def test_seed_requires_development_mode():
    config = Settings(
        database_url="postgresql+asyncpg://autoparts@127.0.0.1/autoparts",
        environment="production",
        _env_file=None,
    )
    with pytest.raises(ValueError, match="require AUTOPARTS_ENVIRONMENT=development"):
        asyncio.run(seed_database(config))
