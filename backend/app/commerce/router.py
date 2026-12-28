from typing import Annotated

from fastapi import APIRouter, Depends, Response

from app.auth.router import CurrentUser, Database, require_admin
from app.auth.schemas import AuthError
from app.catalog.schemas import RecordID
from app.commerce import cart, orders
from app.commerce.schemas import (
    AddCartItem,
    CartResponse,
    ChangeOrderStatus,
    ChangeQuantity,
    CheckoutConflict,
    CheckoutRequest,
    OrderDetail,
    OrderSummary,
)
from app.models import User

router = APIRouter(responses={401: {"model": AuthError}})
cart_router = APIRouter(prefix="/cart", tags=["cart"])
orders_router = APIRouter(prefix="/orders", tags=["orders"])
AdminUser = Annotated[User, Depends(require_admin)]
mutation_errors = {404: {"model": AuthError}, 409: {"model": AuthError}}


@cart_router.get("")
async def get_cart(user: CurrentUser, db: Database) -> CartResponse:
    return await cart.read_cart(db, user.id)


@cart_router.post("/items", responses=mutation_errors)
async def add_item(data: AddCartItem, user: CurrentUser, db: Database) -> CartResponse:
    return await cart.mutate_cart(db, user.id, data.product_id, "add", data.quantity)


@cart_router.patch("/items/{product_id}", responses=mutation_errors)
async def update_item(
    product_id: RecordID, data: ChangeQuantity, user: CurrentUser, db: Database
) -> CartResponse:
    return await cart.mutate_cart(db, user.id, product_id, "update", data.quantity)


@cart_router.delete("/items/{product_id}")
async def remove_item(product_id: RecordID, user: CurrentUser, db: Database) -> CartResponse:
    return await cart.mutate_cart(db, user.id, product_id, "remove")


@router.post(
    "/checkout",
    status_code=201,
    tags=["checkout"],
    responses={200: {"model": OrderDetail}, 409: {"model": CheckoutConflict}},
)
async def place_order(
    data: CheckoutRequest, user: CurrentUser, db: Database, response: Response
) -> OrderDetail:
    order, replayed = await orders.checkout(db, user.id, data)
    if replayed:
        response.status_code = 200
    return order


@orders_router.get("")
async def get_orders(user: CurrentUser, db: Database) -> list[OrderSummary]:
    return await orders.list_orders(db, user.id)


@orders_router.get("/{order_id}", responses={404: {"model": AuthError}})
async def get_order(order_id: RecordID, user: CurrentUser, db: Database) -> OrderDetail:
    return orders.order_detail(await orders.find_order(db, order_id, user.id))


@orders_router.post("/{order_id}/cancel", responses=mutation_errors)
async def cancel_order(order_id: RecordID, user: CurrentUser, db: Database) -> OrderDetail:
    return await orders.change_status(db, order_id, "cancelled", owner_id=user.id)


@router.patch(
    "/admin/orders/{order_id}/status",
    tags=["admin"],
    responses={**mutation_errors, 403: {"model": AuthError}},
)
async def update_order_status(
    order_id: RecordID, data: ChangeOrderStatus, _admin: AdminUser, db: Database
) -> OrderDetail:
    return await orders.change_status(db, order_id, data.status)


router.include_router(cart_router)
router.include_router(orders_router)
