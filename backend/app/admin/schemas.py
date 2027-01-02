from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator

from app.catalog.schemas import (
    Money,
    ProductResponse,
    RecordID,
    SearchText,
    VehicleResponse,
    VehicleText,
)
from app.commerce.schemas import OrderDetail, OrderSummary
from app.models import OrderStatus

MAX_STOCK = 2147483647
Stock = Annotated[int, Field(strict=True, ge=0, le=MAX_STOCK)]
StrictID = Annotated[RecordID, Field(strict=True)]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Pagination(Input):
    page: int = Field(default=1, ge=1, le=100000)
    page_size: int = Field(default=20, ge=1, le=100)


class CatalogQuery(Pagination):
    q: SearchText | None = None


class OrderQuery(Pagination):
    status: OrderStatus | None = None
    order_id: RecordID | None = None


class Page[T](BaseModel):
    items: list[T]
    page: int
    page_size: int
    total: int
    total_pages: int


class AvailabilityChange(Input):
    is_active: Annotated[bool, Field(strict=True)]


class CategoryInput(Input):
    name: SearchText

    @field_validator("name")
    @classmethod
    def reject_control_characters(cls, value: str) -> str:
        if any(ord(char) < 32 or ord(char) == 127 for char in value):
            raise ValueError("Enter a name without control characters")
        return value


class AdminCategory(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    is_active: bool


class CategoryRow(AdminCategory):
    product_count: int


class ProductInput(Input):
    category_id: StrictID
    sku: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=64)]
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=160)]
    brand: SearchText
    description: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=5000)
    ]
    price: Money
    image_url: (
        Annotated[str, StringConstraints(pattern=r"^/catalog/[a-z0-9-]+\.webp$", max_length=2048)]
        | None
    ) = None

    @field_validator("sku", "name", "brand", "description")
    @classmethod
    def reject_invalid_text(cls, value: str) -> str:
        if "\x00" in value:
            raise ValueError("Enter text without null characters")
        return value


class CreateProduct(ProductInput):
    stock: Stock = 0


class StockChange(Input):
    stock: Stock
    expected_stock: Stock


class AdminProduct(ProductResponse):
    category: AdminCategory
    is_active: bool


class AdminProductDetail(AdminProduct):
    description: str
    fitments: list[VehicleResponse]


class VehicleInput(Input):
    make: VehicleText
    model: VehicleText
    year: Annotated[int, Field(strict=True, ge=1886, le=2100)]
    variant: SearchText

    @field_validator("make", "model", "variant")
    @classmethod
    def reject_invalid_text(cls, value: str) -> str:
        if "\x00" in value:
            raise ValueError("Enter text without null characters")
        return value


class FitmentInput(Input):
    vehicle_id: StrictID


class AdminOrderRow(OrderSummary):
    customer_name: str


class AdminOrderDetail(OrderDetail):
    allowed_statuses: list[OrderStatus]
