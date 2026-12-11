from datetime import datetime
from decimal import Decimal
from typing import List, Optional

from pydantic import BaseModel, ConfigDict, Field

from app.models.order import OrderStatus


class CheckoutRequest(BaseModel):
    shipping_address: str = Field(min_length=5, max_length=500)
    payment_method: str = Field(default="simulated_card", max_length=50)


class DirectOrderRequest(BaseModel):
    product_id: int = Field(gt=0)
    quantity: int = Field(default=1, gt=0, le=100)
    shipping_address: str = Field(min_length=5, max_length=500)
    payment_method: str = Field(default="simulated_card", max_length=50)


class OrderItemResponse(BaseModel):
    id: int
    product_id: Optional[int]
    vendor_id: int
    product_name_snapshot: str
    vendor_name_snapshot: str
    unit_price_snapshot: Decimal
    quantity: int
    subtotal: Decimal
    status: str


class VendorOrderGroupResponse(BaseModel):
    vendor_id: int
    vendor_name: str
    vendor_subtotal: Decimal
    items: List[OrderItemResponse]


class PaymentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    amount: Decimal
    payment_method: str
    status: str
    transaction_ref: str
    is_simulated: bool
    created_at: datetime


class OrderResponse(BaseModel):
    id: int
    customer_id: int
    total_amount: Decimal
    status: str
    shipping_address: str
    created_at: datetime
    items: List[OrderItemResponse]
    vendor_groups: List[VendorOrderGroupResponse]
    payment: Optional[PaymentResponse] = None


class OrderStatusUpdateRequest(BaseModel):
    status: OrderStatus


class CommissionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    order_item_id: int
    vendor_id: int
    gross_amount: Decimal
    commission_rate: Decimal
    commission_amount: Decimal
    vendor_payable: Decimal
    settlement_status: str
    settled_at: Optional[datetime]
    created_at: datetime


class AdminStatsResponse(BaseModel):
    total_customers: int
    total_vendors: int
    pending_vendors: int
    approved_vendors: int
    total_products: int
    total_categories: int
    total_orders: int
    gross_merchandise_value: Decimal
    total_platform_commission: Decimal
    pending_vendor_settlements: Decimal
