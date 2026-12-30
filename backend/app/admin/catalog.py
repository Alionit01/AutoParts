from fastapi import HTTPException
from sqlalchemy import ColumnElement, SQLColumnExpression, String, cast, delete, func, or_, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload

from app.admin.schemas import (
    MAX_STOCK,
    AdminCategory,
    AdminProduct,
    AdminProductDetail,
    CatalogQuery,
    CategoryInput,
    CategoryRow,
    Page,
    Pagination,
    ProductInput,
    StockChange,
    VehicleInput,
)
from app.catalog.schemas import VehicleResponse
from app.commerce.cart import lock_products
from app.models import Category, Fitment, Order, OrderItem, Product, Vehicle


def page_result[T](data: Pagination, total: int, items: list[T]) -> Page[T]:
    return Page(
        items=items,
        page=data.page,
        page_size=data.page_size,
        total=total,
        total_pages=(total + data.page_size - 1) // data.page_size,
    )


async def save_unique(db: AsyncSession, conflict: str) -> None:
    try:
        await db.commit()
    except IntegrityError as error:
        await db.rollback()
        if getattr(error.orig, "sqlstate", None) == "23505":
            raise HTTPException(409, conflict) from error
        raise


def matches(value: str, *columns: SQLColumnExpression[str]) -> list[ColumnElement[bool]]:
    return [
        or_(*(column.icontains(term, autoescape=True) for column in columns))
        for term in value.split()
    ]


async def list_products(db: AsyncSession, data: CatalogQuery) -> Page[AdminProduct]:
    filters = matches(data.q, Product.name, Product.sku, Product.brand) if data.q else []
    total = await db.scalar(select(func.count()).select_from(Product).where(*filters)) or 0
    rows = await db.scalars(
        select(Product)
        .options(joinedload(Product.category))
        .where(*filters)
        .order_by(func.lower(Product.name), Product.id)
        .offset((data.page - 1) * data.page_size)
        .limit(data.page_size)
    )
    return page_result(data, total, [AdminProduct.model_validate(product) for product in rows])


async def product_detail(db: AsyncSession, product_id: int) -> AdminProductDetail:
    product = await db.scalar(
        select(Product).options(joinedload(Product.category)).where(Product.id == product_id)
    )
    if product is None:
        raise HTTPException(404, "Product could not be found.")
    vehicles = await db.scalars(
        select(Vehicle)
        .join(Fitment)
        .where(Fitment.product_id == product_id)
        .order_by(Vehicle.make, Vehicle.model, Vehicle.year, Vehicle.variant, Vehicle.id)
    )
    return AdminProductDetail(
        **AdminProduct.model_validate(product).model_dump(),
        description=product.description,
        fitments=[VehicleResponse.model_validate(vehicle) for vehicle in vehicles],
    )


async def lock_product(db: AsyncSession, product_id: int) -> Product:
    products = await lock_products(db, [product_id])
    if not products:
        raise HTTPException(404, "Product could not be found.")
    return products[0]


async def get_category(db: AsyncSession, category_id: int, *, lock: bool = False) -> Category:
    category = await db.get(Category, category_id, with_for_update=lock)
    if category is None:
        raise HTTPException(404, "Category could not be found.")
    return category


async def save_product(
    db: AsyncSession, data: ProductInput, product_id: int | None = None
) -> AdminProductDetail:
    if product_id is None:
        product = Product(**data.model_dump())
        await get_category(db, data.category_id)
        db.add(product)
    else:
        product = await lock_product(db, product_id)
        await get_category(db, data.category_id)
        for name, value in data.model_dump().items():
            setattr(product, name, value)
    await save_unique(db, "A product already uses this SKU.")
    return await product_detail(db, product.id)


async def set_product_availability(
    db: AsyncSession, product_id: int, is_active: bool
) -> AdminProductDetail:
    product = await lock_product(db, product_id)
    product.is_active = is_active
    await db.commit()
    return await product_detail(db, product.id)


async def update_stock(db: AsyncSession, product_id: int, data: StockChange) -> AdminProductDetail:
    product = await lock_product(db, product_id)
    if product.stock != data.expected_stock:
        raise HTTPException(409, "Stock changed. Review the current quantity and try again.")
    # Pending and confirmed orders can still add their reserved units back.
    reserved = await db.scalar(
        select(func.coalesce(func.sum(OrderItem.quantity), 0))
        .join(Order)
        .where(OrderItem.product_id == product_id, Order.status.in_(("pending", "confirmed")))
    )
    if data.stock > MAX_STOCK - (reserved or 0):
        raise HTTPException(
            409, "This quantity leaves no room for stock from pending cancellations."
        )
    product.stock = data.stock
    await db.commit()
    return await product_detail(db, product.id)


async def list_categories(db: AsyncSession) -> list[CategoryRow]:
    rows = await db.execute(
        select(Category, func.count(Product.id))
        .outerjoin(Product)
        .group_by(Category.id)
        .order_by(func.lower(Category.name), Category.id)
    )
    return [
        CategoryRow(
            id=category.id, name=category.name, is_active=category.is_active, product_count=count
        )
        for category, count in rows
    ]


async def save_category(
    db: AsyncSession, data: CategoryInput, category_id: int | None = None
) -> AdminCategory:
    if category_id is None:
        category = Category(name=data.name)
        db.add(category)
    else:
        category = await get_category(db, category_id, lock=True)
        category.name = data.name
    await save_unique(db, "A category already uses this name.")
    return AdminCategory.model_validate(category)


async def set_category_availability(
    db: AsyncSession, category_id: int, is_active: bool
) -> AdminCategory:
    category = await get_category(db, category_id, lock=True)
    category.is_active = is_active
    await db.commit()
    return AdminCategory.model_validate(category)


async def list_vehicles(db: AsyncSession, data: CatalogQuery) -> Page[VehicleResponse]:
    filters = (
        matches(data.q, Vehicle.make, Vehicle.model, cast(Vehicle.year, String), Vehicle.variant)
        if data.q
        else []
    )
    total = await db.scalar(select(func.count()).select_from(Vehicle).where(*filters)) or 0
    rows = await db.scalars(
        select(Vehicle)
        .where(*filters)
        .order_by(Vehicle.make, Vehicle.model, Vehicle.year, Vehicle.variant, Vehicle.id)
        .offset((data.page - 1) * data.page_size)
        .limit(data.page_size)
    )
    return page_result(data, total, [VehicleResponse.model_validate(vehicle) for vehicle in rows])


async def get_vehicle(db: AsyncSession, vehicle_id: int, *, lock: bool = False) -> Vehicle:
    vehicle = await db.get(Vehicle, vehicle_id, with_for_update=lock)
    if vehicle is None:
        raise HTTPException(404, "Vehicle could not be found.")
    return vehicle


async def save_vehicle(
    db: AsyncSession, data: VehicleInput, vehicle_id: int | None = None
) -> VehicleResponse:
    if vehicle_id is None:
        vehicle = Vehicle(**data.model_dump())
        db.add(vehicle)
    else:
        vehicle = await get_vehicle(db, vehicle_id, lock=True)
        vehicle.make = data.make
        vehicle.model = data.model
        vehicle.year = data.year
        vehicle.variant = data.variant
    await save_unique(db, "This make, model, year and variant already exist.")
    return VehicleResponse.model_validate(vehicle)


async def remove_vehicle(db: AsyncSession, vehicle_id: int) -> None:
    vehicle = await get_vehicle(db, vehicle_id, lock=True)
    used = await db.scalar(select(select(Fitment).where(Fitment.vehicle_id == vehicle_id).exists()))
    if used:
        raise HTTPException(409, "Remove the vehicle’s product fitments before deleting it.")
    await db.delete(vehicle)
    await db.commit()


async def add_fitment(db: AsyncSession, product_id: int, vehicle_id: int) -> None:
    await lock_product(db, product_id)
    await get_vehicle(db, vehicle_id, lock=True)
    await db.execute(
        insert(Fitment)
        .values(product_id=product_id, vehicle_id=vehicle_id)
        .on_conflict_do_nothing()
    )
    await db.commit()


async def remove_fitment(db: AsyncSession, product_id: int, vehicle_id: int) -> None:
    await lock_product(db, product_id)
    await db.execute(
        delete(Fitment).where(Fitment.product_id == product_id, Fitment.vehicle_id == vehicle_id)
    )
    await db.commit()
