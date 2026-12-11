from datetime import datetime
from decimal import Decimal
from typing import List, Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field

from app.models.order import OrderItemStatus


class VendorRegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)
    full_name: str = Field(min_length=2, max_length=150)
    store_name: str = Field(min_length=2, max_length=150)
    description: Optional[str] = Field(default=None, max_length=1000)


class VendorResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    store_name: str
    description: Optional[str]
    status: str
    reviewed_by: Optional[int]
    reviewed_at: Optional[datetime]
    created_at: datetime


class VendorOrderItemResponse(BaseModel):
    id: int
    order_id: int
    product_id: Optional[int]
    product_name_snapshot: str
    unit_price_snapshot: Decimal
    quantity: int
    subtotal: Decimal
    status: str
    order_created_at: datetime
    shipping_address: str
    commission_amount: Optional[Decimal] = None
    vendor_payable: Optional[Decimal] = None
    settlement_status: Optional[str] = None


class VendorOrderItemStatusUpdate(BaseModel):
    status: OrderItemStatus


class VendorEarningsResponse(BaseModel):
    vendor_id: int
    store_name: str
    total_items_sold: int
    gross_sales: Decimal
    total_commission: Decimal
    total_payable: Decimal
    pending_settlement: Decimal
    settled_amount: Decimal
    commissions: List[dict]
