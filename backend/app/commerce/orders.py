from hashlib import sha256
from typing import NoReturn

from fastapi import HTTPException
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.commerce.cart import lock_cart, lock_categories, lock_products, read_cart
from app.commerce.schemas import (
    CartResponse,
    CheckoutIssue,
    CheckoutRequest,
    OrderDetail,
    OrderLine,
    OrderSummary,
)
from app.models import CartItem, Order, OrderItem, OrderStatus

order_lines = selectinload(Order.items).joinedload(OrderItem.product)
next_status: dict[OrderStatus, OrderStatus] = {
    "pending": "confirmed",
    "confirmed": "shipped",
    "shipped": "delivered",
}
admin_cancellable = ("pending", "confirmed")


def admin_transitions(status: OrderStatus) -> list[OrderStatus]:
    transition = next_status.get(status)
    targets = [transition] if transition is not None else []
    if status in admin_cancellable:
        targets.append("cancelled")
    return targets


def order_detail(order: Order) -> OrderDetail:
    return OrderDetail(
        **OrderSummary.model_validate(order).model_dump(),
        recipient_name=order.recipient_name,
        phone=order.phone,
        address=order.address,
        city=order.city,
        items=[
            OrderLine(
                id=item.id,
                product_id=item.product_id,
                name=item.product.name,
                sku=item.product.sku,
                quantity=item.quantity,
                unit_price=item.unit_price,
                subtotal=item.quantity * item.unit_price,
            )
            for item in sorted(order.items, key=lambda item: item.id)
        ],
    )


async def list_orders(db: AsyncSession, user_id: int) -> list[OrderSummary]:
    rows = await db.scalars(
        select(Order)
        .where(Order.user_id == user_id)
        .order_by(Order.created_at.desc(), Order.id.desc())
    )
    return [OrderSummary.model_validate(order) for order in rows]


async def find_order(
    db: AsyncSession, order_id: int, user_id: int | None, *, lock: bool = False
) -> Order:
    query = select(Order).options(order_lines).where(Order.id == order_id)
    if user_id is not None:
        query = query.where(Order.user_id == user_id)
    if lock:
        query = query.with_for_update()
    order = await db.scalar(query)
    if order is None:
        raise HTTPException(404, "Order could not be found.")
    return order


def checkout_conflict(code: str, message: str, cart: CartResponse | None = None) -> NoReturn:
    issue = CheckoutIssue(code=code, message=message, cart=cart)
    raise HTTPException(409, issue.model_dump(mode="json"))


async def checkout(
    db: AsyncSession, user_id: int, data: CheckoutRequest
) -> tuple[OrderDetail, bool]:
    cart = await lock_cart(db, user_id)
    fingerprint = sha256(data.model_dump_json(exclude={"idempotency_key"}).encode()).hexdigest()
    existing = await db.scalar(
        select(Order)
        .options(order_lines)
        .where(Order.user_id == user_id, Order.checkout_key == data.idempotency_key)
    )
    if existing is not None:
        if existing.checkout_fingerprint != fingerprint:
            checkout_conflict(
                "key_reused", "This checkout key already belongs to a different request."
            )
        result = order_detail(existing)
        await db.commit()
        return result, True

    ids = list(await db.scalars(select(CartItem.product_id).where(CartItem.cart_id == cart.id)))
    products = await lock_products(db, ids)
    await lock_categories(db, products)
    quote = await read_cart(db, user_id)
    if quote.quote_version != data.quote_version:
        checkout_conflict(
            "quote_changed", "Your cart changed. Review the updated order summary.", quote
        )
    if not quote.can_checkout:
        checkout_conflict(
            "cart_unavailable", "Review availability in your cart before placing an order.", quote
        )

    order = Order(
        user_id=user_id,
        status="pending",
        total=quote.total,
        address=data.address,
        recipient_name=data.recipient_name,
        phone=data.phone,
        city=data.city,
        checkout_key=data.idempotency_key,
        checkout_fingerprint=fingerprint,
        items=[],
    )
    products_by_id = {product.id: product for product in products}
    for line in quote.items:
        product = products_by_id[line.product_id]
        product.stock -= line.quantity
        order.items.append(
            OrderItem(product=product, quantity=line.quantity, unit_price=line.unit_price)
        )
    db.add(order)
    cart.revision += 1
    await db.execute(delete(CartItem).where(CartItem.cart_id == cart.id))
    await db.flush()
    result = order_detail(order)
    await db.commit()
    return result, False


async def change_status(
    db: AsyncSession, order_id: int, target: OrderStatus, *, owner_id: int | None = None
) -> OrderDetail:
    order = await find_order(db, order_id, owner_id, lock=True)
    if target == "cancelled":
        if order.status == "cancelled":
            result = order_detail(order)
            await db.commit()
            return result
        allowed = ("pending",) if owner_id is not None else admin_cancellable
        if order.status not in allowed:
            raise HTTPException(409, "This order can no longer be cancelled.")
        products = await lock_products(db, [item.product_id for item in order.items])
        products_by_id = {product.id: product for product in products}
        for item in order.items:
            products_by_id[item.product_id].stock += item.quantity
    elif owner_id is not None or target != next_status.get(order.status):
        raise HTTPException(409, "This order status change is not allowed.")

    order.status = target
    result = order_detail(order)
    await db.commit()
    return result
