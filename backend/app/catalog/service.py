from sqlalchemy import Select, func, or_, select, true
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import contains_eager
from sqlalchemy.sql.selectable import Exists

from app.catalog.schemas import (
    CategoryResponse,
    ProductDetail,
    ProductPage,
    ProductQuery,
    ProductResponse,
    VehicleQuery,
)
from app.models import Category, Fitment, Product, Vehicle


def active_products() -> Select[tuple[Product]]:
    return select(Product).join(Category).where(Product.is_active, Category.is_active)


def has_fitment(vehicle_id: int) -> Exists:
    return (
        select(Fitment.product_id)
        .where(Fitment.product_id == Product.id, Fitment.vehicle_id == vehicle_id)
        .exists()
    )


async def find_products(db: AsyncSession, filters: ProductQuery) -> ProductPage:
    query = active_products()

    if filters.q:
        for term in filters.q.split():
            query = query.where(
                or_(
                    Product.name.icontains(term, autoescape=True),
                    Product.sku.icontains(term, autoescape=True),
                    Product.brand.icontains(term, autoescape=True),
                    Product.description.icontains(term, autoescape=True),
                )
            )
    if filters.category_id is not None:
        query = query.where(Product.category_id == filters.category_id)
    if filters.brand is not None:
        query = query.where(func.lower(Product.brand) == filters.brand.lower())
    if filters.min_price is not None:
        query = query.where(Product.price >= filters.min_price)
    if filters.max_price is not None:
        query = query.where(Product.price <= filters.max_price)
    if filters.availability == "in_stock":
        query = query.where(Product.stock > 0)
    if filters.availability == "out_of_stock":
        query = query.where(Product.stock == 0)
    if filters.vehicle_id is not None:
        query = query.where(has_fitment(filters.vehicle_id))

    # One statement keeps the count and page on the same PostgreSQL snapshot.
    filtered = query.with_only_columns(
        Product.id, Product.name, Product.price, Product.category_id, Product.stock
    ).cte()
    ranked = {
        "featured": func.row_number().over(
            partition_by=filtered.c.category_id, order_by=(filtered.c.stock.desc(), filtered.c.id)
        ),
        "name_asc": func.lower(filtered.c.name),
        "price_asc": filtered.c.price,
        "price_desc": filtered.c.price,
    }[filters.sort]
    order_by = ranked.desc() if filters.sort == "price_desc" else ranked
    window = (
        select(filtered.c.id, ranked.label("position"))
        .order_by(order_by, filtered.c.id)
        .offset((filters.page - 1) * filters.page_size)
        .limit(filters.page_size)
        .subquery()
    )
    count = select(func.count().label("total")).select_from(filtered).subquery()
    page = (
        select(Product, count.c.total)
        .select_from(count)
        .outerjoin(window, true())
        .outerjoin(Product, Product.id == window.c.id)
        .outerjoin(Category, Category.id == Product.category_id)
        .options(contains_eager(Product.category))
        .order_by(
            window.c.position.desc() if filters.sort == "price_desc" else window.c.position,
            Product.id,
        )
    )
    rows = (await db.execute(page)).all()
    total = rows[0].total
    items = [
        ProductResponse.model_validate(product).model_copy(
            update={"matches_vehicle": True if filters.vehicle_id is not None else None}
        )
        for product, _ in rows
        if product is not None
    ]
    return ProductPage(
        items=items,
        page=filters.page,
        page_size=filters.page_size,
        total=total,
        total_pages=(total + filters.page_size - 1) // filters.page_size,
    )


async def find_product(
    db: AsyncSession, product_id: int, vehicle_id: int | None
) -> ProductDetail | None:
    query = (
        active_products().where(Product.id == product_id).options(contains_eager(Product.category))
    )
    if vehicle_id is None:
        product = await db.scalar(query)
        return ProductDetail.model_validate(product) if product else None

    row = (await db.execute(query.add_columns(has_fitment(vehicle_id)))).one_or_none()
    if row is None:
        return None
    product, matches_vehicle = row
    return ProductDetail.model_validate(product).model_copy(
        update={"matches_vehicle": matches_vehicle}
    )


async def find_categories(
    db: AsyncSession, category_id: int | None = None
) -> list[CategoryResponse]:
    query = (
        select(Category.id, Category.name, func.count(Product.id).label("product_count"))
        .outerjoin(Product, (Product.category_id == Category.id) & Product.is_active)
        .where(Category.is_active)
        .group_by(Category.id)
        .order_by(Category.name, Category.id)
    )
    if category_id is not None:
        query = query.where(Category.id == category_id)
    rows = (await db.execute(query)).mappings()
    return [CategoryResponse.model_validate(row) for row in rows]


async def find_brands(db: AsyncSession) -> list[str]:
    query = active_products().with_only_columns(Product.brand).distinct().order_by(Product.brand)
    return list(await db.scalars(query))


async def find_vehicles(db: AsyncSession, filters: VehicleQuery) -> list[Vehicle]:
    query = select(Vehicle).order_by(
        Vehicle.make, Vehicle.model, Vehicle.year.desc(), Vehicle.variant
    )
    for field, column in (
        (filters.make, Vehicle.make),
        (filters.model, Vehicle.model),
        (filters.variant, Vehicle.variant),
    ):
        if field is not None:
            query = query.where(func.lower(column) == field.lower())
    if filters.year is not None:
        query = query.where(Vehicle.year == filters.year)
    return list(await db.scalars(query))
