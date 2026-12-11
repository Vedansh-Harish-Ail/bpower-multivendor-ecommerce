from typing import List

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_vendor, require_approved_vendor
from app.database.session import get_db
from app.models.vendor import Vendor
from app.schemas.catalog import ProductCreate, ProductResponse, ProductUpdate
from app.schemas.order import OrderItemResponse
from app.schemas.vendor import (
    VendorEarningsResponse,
    VendorOrderItemResponse,
    VendorOrderItemStatusUpdate,
    VendorRegisterRequest,
    VendorResponse,
)
from app.services import catalog_service, vendor_service

router = APIRouter(tags=["Seller / Vendor"])


@router.post("/vendors/register", response_model=VendorResponse, status_code=status.HTTP_201_CREATED)
def register_vendor(payload: VendorRegisterRequest, db: Session = Depends(get_db)):
    """Register a new seller account and pending vendor store profile."""
    return vendor_service.register_vendor(db, payload)


@router.get("/vendors/me", response_model=VendorResponse)
def get_my_vendor_profile(vendor: Vendor = Depends(get_current_vendor)):
    """View the authenticated seller's vendor profile and approval status."""
    return vendor


@router.get("/seller/products", response_model=List[ProductResponse])
def list_my_products(
    vendor: Vendor = Depends(get_current_vendor),
    db: Session = Depends(get_db),
):
    """List all products owned by the authenticated seller."""
    return catalog_service.list_seller_products(db, vendor.id)


@router.post("/seller/products", response_model=ProductResponse, status_code=status.HTTP_201_CREATED)
def create_product(
    payload: ProductCreate,
    vendor: Vendor = Depends(require_approved_vendor),
    db: Session = Depends(get_db),
):
    """Create a new product (requires approved vendor status)."""
    return catalog_service.create_seller_product(db, vendor.id, payload)


@router.patch("/seller/products/{product_id}", response_model=ProductResponse)
def update_product(
    product_id: int,
    payload: ProductUpdate,
    vendor: Vendor = Depends(require_approved_vendor),
    db: Session = Depends(get_db),
):
    """Update a product owned by the authenticated approved seller."""
    return catalog_service.update_seller_product(db, vendor.id, product_id, payload)


@router.delete("/seller/products/{product_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_product(
    product_id: int,
    vendor: Vendor = Depends(require_approved_vendor),
    db: Session = Depends(get_db),
):
    """Delete a product owned by the authenticated approved seller."""
    catalog_service.delete_seller_product(db, vendor.id, product_id)


@router.get("/seller/orders", response_model=List[VendorOrderItemResponse])
def list_vendor_orders(
    vendor: Vendor = Depends(get_current_vendor),
    db: Session = Depends(get_db),
):
    """List only order items belonging to the authenticated seller."""
    return vendor_service.list_vendor_order_items(db, vendor.id)


@router.patch("/seller/order-items/{item_id}/status", response_model=OrderItemResponse)
def update_vendor_order_item_status(
    item_id: int,
    payload: VendorOrderItemStatusUpdate,
    vendor: Vendor = Depends(get_current_vendor),
    db: Session = Depends(get_db),
):
    """Update fulfillment status of an order item belonging to this vendor."""
    return vendor_service.update_vendor_order_item_status(db, vendor.id, item_id, payload.status)


@router.get("/seller/earnings", response_model=VendorEarningsResponse)
def get_my_earnings(
    vendor: Vendor = Depends(get_current_vendor),
    db: Session = Depends(get_db),
):
    """View sales, platform commissions, and pending/settled payouts for this vendor."""
    return vendor_service.get_vendor_earnings(db, vendor)
