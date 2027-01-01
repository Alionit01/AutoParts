"""Load synthetic catalog records and, in development, optional demo accounts."""

import asyncio
from argparse import ArgumentParser
from dataclasses import asdict, dataclass, replace
from decimal import Decimal

from sqlalchemy import select, tuple_, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker
from starlette.concurrency import run_in_threadpool

from app.auth.service import DEMO_ADMIN_EMAIL, DEMO_CUSTOMER_EMAIL, password_hasher
from app.config import Settings
from app.database import create_engine
from app.demo_data import PARTS, PLATFORMS
from app.models import Category, Fitment, Product, User, Vehicle


@dataclass(frozen=True)
class SeedCounts:
    categories: int
    products: int
    manufacturers: int
    models: int
    vehicles: int
    fitments: int
    accounts: int


async def seed_catalog(db: AsyncSession) -> SeedCounts:
    names = sorted({part.category for part in PARTS})
    await db.execute(
        insert(Category).values([{"name": name} for name in names]).on_conflict_do_nothing()
    )
    categories = {
        row.name: row.id
        for row in await db.scalars(select(Category).where(Category.name.in_(names)))
    }

    vehicle_keys = [
        (platform.make, platform.model, year, variant)
        for platform in PLATFORMS
        for year in range(platform.first_year, platform.first_year + 3)
        for variant in platform.variants
    ]
    vehicles = [
        dict(zip(("make", "model", "year", "variant"), key, strict=True)) for key in vehicle_keys
    ]
    await db.execute(insert(Vehicle).values(vehicles).on_conflict_do_nothing())
    vehicle_ids = {
        (row.make, row.model, row.year, row.variant): row.id
        for row in await db.scalars(
            select(Vehicle).where(
                tuple_(Vehicle.make, Vehicle.model, Vehicle.year, Vehicle.variant).in_(vehicle_keys)
            )
        )
    }

    products = []
    fitments_by_sku: dict[str, list[int]] = {}
    for platform_index, platform in enumerate(PLATFORMS):
        for part_index, part in enumerate(PARTS):
            sku = f"DEMO-{platform.code}-{part.code}"
            model_name = f"{platform.make} {platform.model}"
            variants = platform.variants
            if part.variant_index is not None:
                variant = platform.variants[part.variant_index]
                variants = (variant,)
                model_name = f"{model_name} {variant}"
            stock = (7 * platform_index + 11 * part_index) % 37
            products.append(
                {
                    "category_id": categories[part.category],
                    "sku": sku,
                    "name": f"{part.name} for {model_name}",
                    "brand": part.brand,
                    "price": Decimal(part.base_pkr * platform.price_factor).scaleb(-2),
                    "stock": stock,
                    "description": f"{part.description} Demo listing for {model_name}.",
                    "is_demo": True,
                    "image_url": f"/catalog/{part.code.lower()}.webp",
                }
            )
            fitments_by_sku[sku] = [
                vehicle_ids[(platform.make, platform.model, year, variant)]
                for year in range(platform.first_year, platform.first_year + 3)
                for variant in variants
            ]

    await db.execute(insert(Product).values(products).on_conflict_do_nothing())
    by_sku = {
        row.sku: row
        for row in await db.scalars(select(Product).where(Product.sku.in_(fitments_by_sku)))
    }
    if any(not row.is_demo for row in by_sku.values()):
        raise ValueError("A demo SKU belongs to an existing non-demo product")
    for part in PARTS:
        skus = [f"DEMO-{platform.code}-{part.code}" for platform in PLATFORMS]
        await db.execute(
            update(Product)
            .where(Product.sku.in_(skus), Product.is_demo, Product.image_url.is_(None))
            .values(image_url=f"/catalog/{part.code.lower()}.webp")
        )

    fitments = [
        {"product_id": by_sku[sku].id, "vehicle_id": vehicle_id}
        for sku, ids in fitments_by_sku.items()
        for vehicle_id in ids
    ]
    await db.execute(insert(Fitment).values(fitments).on_conflict_do_nothing())

    return SeedCounts(
        categories=len(names),
        products=len(by_sku),
        manufacturers=len({platform.make for platform in PLATFORMS}),
        models=len(PLATFORMS),
        vehicles=len(vehicle_ids),
        fitments=len(fitments),
        accounts=0,
    )


async def seed_accounts(db: AsyncSession) -> None:
    accounts = (
        (DEMO_CUSTOMER_EMAIL, "Workshop Customer", "customer", "AutoPartsDemoCustomer!26"),
        (DEMO_ADMIN_EMAIL, "Workshop Admin", "admin", "AutoPartsDemoAdmin!26"),
    )
    for email, name, role, password in accounts:
        password_hash = await run_in_threadpool(password_hasher.hash, password)
        await db.execute(
            insert(User)
            .values(
                email=email, display_name=name, role=role, password_hash=password_hash, is_demo=True
            )
            .on_conflict_do_nothing(index_elements=[User.email])
        )
        user = await db.scalar(select(User).where(User.email == email))
        if user is None or not user.is_demo or user.role != role:
            raise ValueError(f"Demo account {email} conflicts with an existing account")


async def seed_database(settings: Settings, *, catalog_only: bool = False) -> SeedCounts:
    if not catalog_only and settings.environment != "development":
        raise ValueError("Demo fixtures require AUTOPARTS_ENVIRONMENT=development")

    engine = create_engine(settings)
    sessions = async_sessionmaker(engine)
    try:
        async with sessions.begin() as db:
            counts = await seed_catalog(db)
            if catalog_only:
                return counts
            await seed_accounts(db)
            return replace(counts, accounts=2)
    finally:
        await engine.dispose()


def main() -> None:
    parser = ArgumentParser(description=__doc__)
    parser.add_argument(
        "--catalog-only", action="store_true", help="Skip development demo accounts"
    )
    args = parser.parse_args()
    try:
        counts = asyncio.run(seed_database(Settings(), catalog_only=args.catalog_only))
    except ValueError as exc:
        raise SystemExit(str(exc)) from exc
    fixture_kind = "catalog" if args.catalog_only else "development fixtures"
    print(f"Synthetic {fixture_kind} ready.")
    for label, count in asdict(counts).items():
        print(f"  {label.replace('_', ' ').capitalize()}: {count}")


if __name__ == "__main__":
    main()
