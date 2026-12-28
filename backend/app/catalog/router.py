from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Path, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.catalog import service
from app.catalog.schemas import (
    CategoryResponse,
    DetailQuery,
    ProductDetail,
    ProductPage,
    ProductQuery,
    RecordID,
    VehicleQuery,
    VehicleResponse,
)
from app.database import get_session
from app.models import Vehicle

router = APIRouter(tags=["catalog"])
Database = Annotated[AsyncSession, Depends(get_session)]


async def check_vehicle(db: AsyncSession, vehicle_id: int | None) -> None:
    if vehicle_id is not None and await db.get(Vehicle, vehicle_id) is None:
        raise HTTPException(404, "Vehicle not found")


@router.get(
    "/products",
    summary="Search and filter active products",
    responses={404: {"description": "Selected vehicle not found"}},
)
async def products(filters: Annotated[ProductQuery, Query()], db: Database) -> ProductPage:
    await check_vehicle(db, filters.vehicle_id)
    return await service.find_products(db, filters)


@router.get(
    "/products/{product_id}",
    summary="Read a product and optionally check its fitment",
    responses={404: {"description": "Product or vehicle not found"}},
)
async def product(
    product_id: Annotated[RecordID, Path()],
    filters: Annotated[DetailQuery, Query()],
    db: Database,
) -> ProductDetail:
    await check_vehicle(db, filters.vehicle_id)
    result = await service.find_product(db, product_id, filters.vehicle_id)
    if result is None:
        raise HTTPException(404, "Product not found")
    return result


@router.get("/categories", summary="List active categories and their product counts")
async def categories(db: Database) -> list[CategoryResponse]:
    return await service.find_categories(db)


@router.get(
    "/categories/{category_id}",
    summary="Read an active category",
    responses={404: {"description": "Category not found"}},
)
async def category(category_id: Annotated[RecordID, Path()], db: Database) -> CategoryResponse:
    matches = await service.find_categories(db, category_id)
    if not matches:
        raise HTTPException(404, "Category not found")
    return matches[0]


@router.get("/brands", summary="List brands represented by active products")
async def brands(db: Database) -> list[str]:
    return await service.find_brands(db)


@router.get("/vehicles", response_model=list[VehicleResponse], summary="List vehicle variants")
async def vehicles(filters: Annotated[VehicleQuery, Query()], db: Database) -> list[Vehicle]:
    return await service.find_vehicles(db, filters)


@router.get(
    "/vehicles/{vehicle_id}", response_model=VehicleResponse, summary="Read an exact vehicle"
)
async def vehicle(vehicle_id: Annotated[RecordID, Path()], db: Database) -> Vehicle:
    result = await db.get(Vehicle, vehicle_id)
    if result is None:
        raise HTTPException(404, "Vehicle not found")
    return result
