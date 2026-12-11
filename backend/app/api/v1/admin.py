from datetime import datetime, timezone
from decimal import Decimal
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session, joinedload

from app.core.dependencies import require_role
from app.database.session import get_db
from app.models.category import Category
from app.models.commission import Commission, SettlementStatus
from app.models.order import Order
from app.models.product import Product
from app.models.user import User, UserRole
from app.models.vendor import Vendor, VendorStatus
from app.schemas.auth import UserResponse
from app.schemas.catalog import (
    CategoryCreate,
    CategoryResponse,
    CategoryUpdate,
    ProductResponse,
)
from app.schemas.order import (
    AdminStatsResponse,
    CommissionResponse,
    OrderResponse,
    OrderStatusUpdateRequest,
)
from app.schemas.vendor import VendorResponse
from app.services import catalog_service, order_service

router = APIRouter(
    prefix="/admin",
    tags=["Administrator"],
    dependencies=[Depends(require_role(UserRole.ADMIN))],
)


@router.get("/users", response_model=List[UserResponse])
def list_users(
    role: Optional[UserRole] = Query(default=None),
    db: Session = Depends(get_db),
):
    """View registered users (filterable by role, e.g., customer)."""
    query = db.query(User)
    if role is not None:
        query = query.filter(User.role == role.value)
    return query.order_by(User.created_at.desc()).all()


@router.get("/vendors", response_model=List[VendorResponse])
def list_vendors(
    status_filter: Optional[VendorStatus] = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
):
    """View all vendor registrations, optionally filtered by approval status."""
    query = db.query(Vendor)
    if status_filter is not None:
        query = query.filter(Vendor.status == status_filter.value)
    return query.order_by(Vendor.created_at.desc()).all()


@router.patch("/vendors/{vendor_id}/approve", response_model=VendorResponse)
def approve_vendor(
    vendor_id: int,
    admin_user: User = Depends(require_role(UserRole.ADMIN)),
    db: Session = Depends(get_db),
):
    """Approve a vendor registration so their products can appear in the marketplace."""
    vendor = db.query(Vendor).filter(Vendor.id == vendor_id).first()
    if not vendor:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Vendor not found.")

    vendor.status = VendorStatus.APPROVED.value
    vendor.reviewed_by = admin_user.id
    vendor.reviewed_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(vendor)
    return vendor


@router.patch("/vendors/{vendor_id}/reject", response_model=VendorResponse)
def reject_vendor(
    vendor_id: int,
    admin_user: User = Depends(require_role(UserRole.ADMIN)),
    db: Session = Depends(get_db),
):
    """Reject a vendor registration."""
    vendor = db.query(Vendor).filter(Vendor.id == vendor_id).first()
    if not vendor:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Vendor not found.")

    vendor.status = VendorStatus.REJECTED.value
    vendor.reviewed_by = admin_user.id
    vendor.reviewed_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(vendor)
    return vendor


@router.get("/products", response_model=List[ProductResponse])
def list_all_products(db: Session = Depends(get_db)):
    """View all products across all vendors (including inactive or unapproved)."""
    products = (
        db.query(Product)
        .options(joinedload(Product.vendor), joinedload(Product.category), joinedload(Product.inventory))
        .order_by(Product.created_at.desc())
        .all()
    )
    return [catalog_service._to_product_response(p) for p in products]


@router.patch("/products/{product_id}/status", response_model=ProductResponse)
def toggle_product_active(
    product_id: int,
    is_active: bool = Query(...),
    db: Session = Depends(get_db),
):
    """Activate or deactivate any product on the platform."""
    product = (
        db.query(Product)
        .options(joinedload(Product.vendor), joinedload(Product.category), joinedload(Product.inventory))
        .filter(Product.id == product_id)
        .first()
    )
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found.")

    product.is_active = is_active
    db.commit()
    db.refresh(product)
    return catalog_service._to_product_response(product)


@router.get("/categories", response_model=List[CategoryResponse])
def list_admin_categories(db: Session = Depends(get_db)):
    return catalog_service.list_categories(db)


@router.post("/categories", response_model=CategoryResponse, status_code=status.HTTP_201_CREATED)
def create_category(payload: CategoryCreate, db: Session = Depends(get_db)):
    return catalog_service.create_category(db, payload)


@router.patch("/categories/{category_id}", response_model=CategoryResponse)
def update_category(category_id: int, payload: CategoryUpdate, db: Session = Depends(get_db)):
    return catalog_service.update_category(db, category_id, payload)


@router.get("/orders", response_model=List[OrderResponse])
def list_all_orders(db: Session = Depends(get_db)):
    """View all customer orders on the platform."""
    orders = (
        db.query(Order)
        .options(joinedload(Order.items), joinedload(Order.payment))
        .order_by(Order.created_at.desc())
        .all()
    )
    return [order_service._to_order_response(o) for o in orders]


@router.get("/orders/{order_id}", response_model=OrderResponse)
def get_order_detail(order_id: int, db: Session = Depends(get_db)):
    order = (
        db.query(Order)
        .options(joinedload(Order.items), joinedload(Order.payment))
        .filter(Order.id == order_id)
        .first()
    )
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found.")
    return order_service._to_order_response(order)


@router.patch("/orders/{order_id}/status", response_model=OrderResponse)
def update_order_status(
    order_id: int,
    payload: OrderStatusUpdateRequest,
    db: Session = Depends(get_db),
):
    order = (
        db.query(Order)
        .options(joinedload(Order.items), joinedload(Order.payment))
        .filter(Order.id == order_id)
        .first()
    )
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found.")

    order.status = payload.status.value
    db.commit()
    db.refresh(order)
    return order_service._to_order_response(order)


@router.get("/commissions", response_model=List[CommissionResponse])
def list_commissions(db: Session = Depends(get_db)):
    """View all commission records across vendors."""
    return db.query(Commission).order_by(Commission.id.desc()).all()


@router.patch("/commissions/{commission_id}/settle", response_model=CommissionResponse)
def settle_commission(commission_id: int, db: Session = Depends(get_db)):
    """Mark a pending vendor commission payout as settled (simulated settlement)."""
    commission = db.query(Commission).filter(Commission.id == commission_id).first()
    if not commission:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Commission record not found.")

    commission.settlement_status = SettlementStatus.SETTLED.value
    commission.settled_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(commission)
    return commission


@router.get("/stats", response_model=AdminStatsResponse)
def get_platform_stats(db: Session = Depends(get_db)):
    """Return high-level platform metrics for the admin dashboard."""
    commissions = db.query(Commission).all()
    gmv = sum((c.gross_amount for c in commissions), Decimal("0.00"))
    total_commission = sum((c.commission_amount for c in commissions), Decimal("0.00"))
    pending_settlement = sum(
        (c.vendor_payable for c in commissions if c.settlement_status == SettlementStatus.PENDING.value),
        Decimal("0.00"),
    )

    return AdminStatsResponse(
        total_customers=db.query(User).filter(User.role == UserRole.CUSTOMER.value).count(),
        total_vendors=db.query(Vendor).count(),
        pending_vendors=db.query(Vendor).filter(Vendor.status == VendorStatus.PENDING.value).count(),
        approved_vendors=db.query(Vendor).filter(Vendor.status == VendorStatus.APPROVED.value).count(),
        total_products=db.query(Product).count(),
        total_categories=db.query(Category).count(),
        total_orders=db.query(Order).count(),
        gross_merchandise_value=gmv,
        total_platform_commission=total_commission,
        pending_vendor_settlements=pending_settlement,
    )
