from decimal import Decimal
from typing import List

from pydantic import BaseModel, Field


class CartItemAddRequest(BaseModel):
    product_id: int = Field(gt=0)
    quantity: int = Field(gt=0, le=100)


class CartItemUpdateRequest(BaseModel):
    quantity: int = Field(gt=0, le=100)


class CartItemResponse(BaseModel):
    id: int
    product_id: int
    product_name: str
    vendor_id: int
    vendor_name: str
    unit_price: Decimal
    quantity: int
    subtotal: Decimal
    available_stock: int


class CartResponse(BaseModel):
    id: int
    items: List[CartItemResponse]
    total_items: int
    total_amount: Decimal
