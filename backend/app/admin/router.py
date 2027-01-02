from typing import Annotated

from fastapi import APIRouter, Depends, Query

from app.admin import catalog
from app.admin.orders import list_orders
from app.admin.schemas import (
    AdminCategory,
    AdminOrderDetail,
    AdminOrderRow,
    AdminProduct,
    AdminProductDetail,
    AvailabilityChange,
    CatalogQuery,
    CategoryInput,
    CategoryRow,
    CreateProduct,
    FitmentInput,
    OrderQuery,
    Page,
    ProductInput,
    StockChange,
    VehicleInput,
)
from app.auth.router import Database, require_admin
from app.auth.schemas import AuthError
from app.catalog.schemas import RecordID, VehicleResponse
from app.commerce import orders
from app.commerce.schemas import ChangeOrderStatus, OrderDetail

router = APIRouter(
    prefix="/admin",
    tags=["admin"],
    dependencies=[Depends(require_admin)],
    responses={code: {"model": AuthError} for code in (401, 403, 404, 409)},
)


@router.get("/products")
async def get_products(
    filters: Annotated[CatalogQuery, Query()], db: Database
) -> Page[AdminProduct]:
    return await catalog.list_products(db, filters)


@router.post("/products", status_code=201)
async def create_product(data: CreateProduct, db: Database) -> AdminProductDetail:
    return await catalog.save_product(db, data)


@router.get("/products/{product_id}")
async def get_product(product_id: RecordID, db: Database) -> AdminProductDetail:
    return await catalog.product_detail(db, product_id)


@router.put("/products/{product_id}")
async def update_product(
    product_id: RecordID, data: ProductInput, db: Database
) -> AdminProductDetail:
    return await catalog.save_product(db, data, product_id)


@router.patch("/products/{product_id}/availability")
async def product_availability(
    product_id: RecordID, data: AvailabilityChange, db: Database
) -> AdminProductDetail:
    return await catalog.set_product_availability(db, product_id, data.is_active)


@router.patch("/products/{product_id}/stock")
async def change_stock(product_id: RecordID, data: StockChange, db: Database) -> AdminProductDetail:
    return await catalog.update_stock(db, product_id, data)


@router.post("/products/{product_id}/fitments", status_code=204)
async def create_fitment(product_id: RecordID, data: FitmentInput, db: Database) -> None:
    await catalog.add_fitment(db, product_id, data.vehicle_id)


@router.delete("/products/{product_id}/fitments/{vehicle_id}", status_code=204)
async def delete_fitment(product_id: RecordID, vehicle_id: RecordID, db: Database) -> None:
    await catalog.remove_fitment(db, product_id, vehicle_id)


@router.get("/categories")
async def get_categories(db: Database) -> list[CategoryRow]:
    return await catalog.list_categories(db)


@router.post("/categories", status_code=201)
async def create_category(data: CategoryInput, db: Database) -> AdminCategory:
    return await catalog.save_category(db, data)


@router.get("/categories/{category_id}")
async def get_category(category_id: RecordID, db: Database) -> AdminCategory:
    return AdminCategory.model_validate(await catalog.get_category(db, category_id))


@router.put("/categories/{category_id}")
async def update_category(
    category_id: RecordID, data: CategoryInput, db: Database
) -> AdminCategory:
    return await catalog.save_category(db, data, category_id)


@router.patch("/categories/{category_id}/availability")
async def category_availability(
    category_id: RecordID, data: AvailabilityChange, db: Database
) -> AdminCategory:
    return await catalog.set_category_availability(db, category_id, data.is_active)


@router.get("/vehicles")
async def get_vehicles(
    filters: Annotated[CatalogQuery, Query()], db: Database
) -> Page[VehicleResponse]:
    return await catalog.list_vehicles(db, filters)


@router.post("/vehicles", status_code=201)
async def create_vehicle(data: VehicleInput, db: Database) -> VehicleResponse:
    return await catalog.save_vehicle(db, data)


@router.get("/vehicles/{vehicle_id}")
async def get_vehicle(vehicle_id: RecordID, db: Database) -> VehicleResponse:
    return VehicleResponse.model_validate(await catalog.get_vehicle(db, vehicle_id))


@router.put("/vehicles/{vehicle_id}")
async def update_vehicle(vehicle_id: RecordID, data: VehicleInput, db: Database) -> VehicleResponse:
    return await catalog.save_vehicle(db, data, vehicle_id)


@router.delete("/vehicles/{vehicle_id}", status_code=204)
async def delete_vehicle(vehicle_id: RecordID, db: Database) -> None:
    await catalog.remove_vehicle(db, vehicle_id)


@router.get("/orders")
async def get_orders(filters: Annotated[OrderQuery, Query()], db: Database) -> Page[AdminOrderRow]:
    return await list_orders(db, filters)


@router.get("/orders/{order_id}")
async def get_order(order_id: RecordID, db: Database) -> AdminOrderDetail:
    order = orders.order_detail(await orders.find_order(db, order_id, None))
    return AdminOrderDetail(
        **order.model_dump(), allowed_statuses=orders.admin_transitions(order.status)
    )


@router.patch("/orders/{order_id}/status")
async def update_order_status(
    order_id: RecordID, data: ChangeOrderStatus, db: Database
) -> OrderDetail:
    return await orders.change_status(db, order_id, data.status)
