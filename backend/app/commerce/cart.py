import json
from decimal import Decimal
from hashlib import sha256
from typing import Literal

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.commerce.schemas import MAX_QUANTITY, CartLine, CartResponse
from app.models import Cart, CartItem, Category, Product


async def lock_cart(db: AsyncSession, user_id: int) -> Cart:
    # The unique owner key serializes first writes even before a cart exists.
    await db.execute(
        insert(Cart).values(user_id=user_id).on_conflict_do_nothing(index_elements=["user_id"])
    )
    return (await db.scalars(select(Cart).where(Cart.user_id == user_id).with_for_update())).one()


async def lock_products(db: AsyncSession, ids: list[int]) -> list[Product]:
    return list(
        await db.scalars(
            select(Product)
            .where(Product.id.in_(ids))
            .order_by(Product.id)
            .with_for_update()
            .execution_options(populate_existing=True)
        )
    )


async def lock_categories(db: AsyncSession, products: list[Product]) -> dict[int, bool]:
    rows = await db.execute(
        select(Category.id, Category.is_active)
        .where(Category.id.in_({product.category_id for product in products}))
        .order_by(Category.id)
        .with_for_update(read=True)
    )
    return dict(rows.tuples().all())


def line_issue(quantity: int, available: int, active: bool) -> str | None:
    if not active:
        return "This part is no longer available."
    if available == 0:
        return "This part is out of stock."
    if quantity > MAX_QUANTITY:
        return f"Reduce the quantity to {MAX_QUANTITY} or fewer."
    if quantity > available:
        return f"Only {available} available. Reduce the quantity to continue."
    return None


async def read_cart(db: AsyncSession, user_id: int) -> CartResponse:
    # A single statement keeps revision, quantity, price and availability on one snapshot.
    rows = (
        await db.execute(
            select(Cart.revision, CartItem.quantity, Product, Category.is_active)
            .select_from(Cart)
            .join(CartItem, CartItem.cart_id == Cart.id, isouter=True)
            .join(Product, Product.id == CartItem.product_id, isouter=True)
            .join(Category, Category.id == Product.category_id, isouter=True)
            .where(Cart.user_id == user_id)
            .order_by(Product.id)
        )
    ).all()
    revision = rows[0][0] if rows else 0
    lines = []
    for _, quantity, product, category_active in rows:
        if product is None:
            continue
        active = product.is_active and category_active
        lines.append(
            CartLine(
                product_id=product.id,
                name=product.name,
                sku=product.sku,
                image_url=product.image_url,
                quantity=quantity,
                unit_price=product.price,
                subtotal=product.price * quantity,
                available=product.stock if active else 0,
                issue=line_issue(quantity, product.stock, active),
            )
        )
    quote = json.dumps(
        [
            user_id,
            revision,
            [(line.product_id, line.quantity, format(line.unit_price, ".2f")) for line in lines],
        ],
        separators=(",", ":"),
    )
    return CartResponse(
        items=lines,
        unit_count=sum(line.quantity for line in lines),
        total=sum((line.subtotal for line in lines), Decimal("0.00")),
        quote_version=sha256(quote.encode()).hexdigest(),
        can_checkout=bool(lines) and all(line.issue is None for line in lines),
    )


async def mutate_cart(
    db: AsyncSession,
    user_id: int,
    product_id: int,
    operation: Literal["add", "update", "remove"],
    amount: int = 0,
) -> CartResponse:
    cart = await lock_cart(db, user_id)
    item = await db.scalar(
        select(CartItem).where(CartItem.cart_id == cart.id, CartItem.product_id == product_id)
    )
    if operation == "remove":
        if item is not None:
            await db.delete(item)
            cart.revision += 1
    else:
        if operation == "update" and item is None:
            raise HTTPException(404, "This part is not in your cart.")
        products = await lock_products(db, [product_id])
        if not products:
            raise HTTPException(404, "This part could not be found.")
        product = products[0]
        categories = await lock_categories(db, products)
        existing = item.quantity if item else 0
        quantity = existing + amount if operation == "add" else amount
        issue = line_issue(
            quantity, product.stock, product.is_active and categories[product.category_id]
        )
        if issue:
            raise HTTPException(409, issue)
        if item is None:
            db.add(CartItem(cart_id=cart.id, product_id=product_id, quantity=quantity))
        else:
            item.quantity = quantity
        if quantity != existing:
            cart.revision += 1
    await db.flush()
    response = await read_cart(db, user_id)
    await db.commit()
    return response
