from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.admin.catalog import page_result
from app.admin.schemas import AdminOrderRow, OrderQuery, Page
from app.commerce.schemas import OrderSummary
from app.models import Order, User


async def list_orders(db: AsyncSession, data: OrderQuery) -> Page[AdminOrderRow]:
    filters = []
    if data.status is not None:
        filters.append(Order.status == data.status)
    if data.order_id is not None:
        filters.append(Order.id == data.order_id)
    total = await db.scalar(select(func.count()).select_from(Order).where(*filters)) or 0
    rows = await db.execute(
        select(Order, User.display_name)
        .join(User)
        .where(*filters)
        .order_by(Order.created_at.desc(), Order.id.desc())
        .offset((data.page - 1) * data.page_size)
        .limit(data.page_size)
    )
    return page_result(
        data,
        total,
        [
            AdminOrderRow(**OrderSummary.model_validate(order).model_dump(), customer_name=customer)
            for order, customer in rows
        ],
    )
