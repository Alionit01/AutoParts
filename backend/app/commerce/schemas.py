import re
from datetime import datetime
from decimal import Decimal
from typing import Annotated
from unicodedata import category
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator

from app.catalog.schemas import RecordID
from app.models import OrderStatus

MAX_QUANTITY = 99
Quantity = Annotated[int, Field(strict=True, ge=1, le=MAX_QUANTITY)]
QuoteVersion = Annotated[str, StringConstraints(pattern=r"^[0-9a-f]{64}$")]


class ChangeQuantity(BaseModel):
    model_config = ConfigDict(extra="forbid")

    quantity: Quantity


class AddCartItem(ChangeQuantity):
    product_id: Annotated[RecordID, Field(strict=True)]


class CartLine(BaseModel):
    product_id: int
    name: str
    sku: str
    image_url: str | None
    quantity: int
    unit_price: Decimal
    subtotal: Decimal
    available: int
    issue: str | None


class CartResponse(BaseModel):
    items: list[CartLine]
    unit_count: int
    total: Decimal
    quote_version: QuoteVersion
    can_checkout: bool


class CheckoutRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    idempotency_key: UUID
    quote_version: QuoteVersion
    recipient_name: Annotated[str, StringConstraints(min_length=1, max_length=100)]
    phone: Annotated[str, StringConstraints(max_length=40)]
    address: Annotated[str, StringConstraints(min_length=5, max_length=300)]
    city: Annotated[str, StringConstraints(min_length=1, max_length=100)]

    @field_validator("recipient_name", "address", "city", mode="before")
    @classmethod
    def normalize_delivery_text(cls, value: object) -> object:
        if isinstance(value, str):
            value = " ".join(value.split())
            if not any(char.isalnum() for char in value) or any(
                category(char) == "Cc" for char in value
            ):
                raise ValueError("Enter delivery information using letters or numbers")
        return value

    @field_validator("phone")
    @classmethod
    def normalize_phone(cls, phone: str) -> str:
        phone = re.sub(r"[\s().-]", "", phone)
        if re.fullmatch(r"0[1-9][0-9]{8,9}", phone):
            phone = "+92" + phone[1:]
        elif phone.startswith("00"):
            phone = "+" + phone[2:]
        if not re.fullmatch(r"\+[1-9][0-9]{7,14}", phone):
            raise ValueError("Enter a Pakistani phone number or include an international code")
        return phone


class CheckoutIssue(BaseModel):
    code: str
    message: str
    cart: CartResponse | None = None


class CheckoutConflict(BaseModel):
    detail: CheckoutIssue


class OrderSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    status: OrderStatus
    total: Decimal
    created_at: datetime


class OrderLine(BaseModel):
    id: int
    product_id: int
    name: str
    sku: str
    quantity: int
    unit_price: Decimal
    subtotal: Decimal


class OrderDetail(OrderSummary):
    recipient_name: str | None
    phone: str | None
    address: str
    city: str | None
    items: list[OrderLine]


class ChangeOrderStatus(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: OrderStatus
