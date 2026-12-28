from decimal import Decimal
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

RecordID = Annotated[int, Field(gt=0, le=2147483647)]
Money = Annotated[Decimal, Field(ge=0, max_digits=12, decimal_places=2, allow_inf_nan=False)]
SearchText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
VehicleText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=60)]
Availability = Literal["in_stock", "out_of_stock"]
Sort = Literal["featured", "name_asc", "price_asc", "price_desc"]


class ProductQuery(BaseModel):
    model_config = ConfigDict(extra="forbid")

    q: SearchText | None = Field(
        default=None, description="Search by name, SKU, brand or description."
    )
    category_id: RecordID | None = None
    brand: SearchText | None = None
    min_price: Money | None = None
    max_price: Money | None = None
    availability: Availability | None = None
    vehicle_id: RecordID | None = Field(
        default=None, description="Exact make, model, year and variant."
    )
    sort: Sort = "featured"
    page: int = Field(default=1, ge=1, le=100000)
    page_size: int = Field(default=12, ge=1, le=48)

    @model_validator(mode="after")
    def validate_price_range(self) -> "ProductQuery":
        if self.min_price is not None and self.max_price is not None:
            if self.min_price > self.max_price:
                raise ValueError("Minimum price must be less than or equal to maximum price")
        return self


class DetailQuery(BaseModel):
    model_config = ConfigDict(extra="forbid")

    vehicle_id: RecordID | None = None


class VehicleQuery(BaseModel):
    model_config = ConfigDict(extra="forbid")

    make: VehicleText | None = None
    model: VehicleText | None = None
    year: int | None = Field(default=None, ge=1886, le=2100)
    variant: SearchText | None = None

    @model_validator(mode="after")
    def validate_order(self) -> "VehicleQuery":
        if self.model is not None and self.make is None:
            raise ValueError("Select a make before filtering by model")
        if self.year is not None and self.model is None:
            raise ValueError("Select a model before filtering by year")
        if self.variant is not None and self.year is None:
            raise ValueError("Select a year before filtering by variant")
        return self


class VehicleResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    make: str
    model: str
    year: int
    variant: str


class CategorySummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str


class CategoryResponse(CategorySummary):
    product_count: int


class ProductResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    sku: str
    name: str
    brand: str
    price: Decimal
    stock: int
    image_url: str | None
    category: CategorySummary
    is_demo: bool
    matches_vehicle: bool | None = None


class ProductDetail(ProductResponse):
    description: str


class ProductPage(BaseModel):
    items: list[ProductResponse]
    page: int
    page_size: int
    total: int
    total_pages: int
