from decimal import Decimal
from typing import List

from fastapi import HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.core.security import hash_password
from app.models.commission import Commission, SettlementStatus
from app.models.order import Order, OrderItem, OrderItemStatus, OrderStatus
from app.models.user import User, UserRole
from app.models.vendor import Vendor, VendorStatus
from app.schemas.vendor import (
    VendorEarningsResponse,
    VendorOrderItemResponse,
    VendorRegisterRequest,
)


def register_vendor(db: Session, payload: VendorRegisterRequest) -> Vendor:
    """Create a seller User and a pending Vendor profile in a single transaction."""
    normalized_email = payload.email.strip().lower()
    if db.query(User).filter(User.email == normalized_email).first():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    clean_store_name = payload.store_name.strip()
    if db.query(Vendor).filter(Vendor.store_name == clean_store_name).first():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A vendor with this store name already exists.",
        )

    user = User(
        email=normalized_email,
        password_hash=hash_password(payload.password),
        full_name=payload.full_name.strip(),
        role=UserRole.SELLER.value,
        is_active=True,
    )
    db.add(user)
    db.flush()

    vendor = Vendor(
        user_id=user.id,
        store_name=clean_store_name,
        description=payload.description.strip() if payload.description else None,
        status=VendorStatus.PENDING.value,
    )
    db.add(vendor)
    db.commit()
    db.refresh(vendor)
    return vendor


def list_vendor_order_items(db: Session, vendor_id: int) -> List[VendorOrderItemResponse]:
    """Return only order items belonging to the given vendor."""
    items = (
        db.query(OrderItem)
        .options(joinedload(OrderItem.order), joinedload(OrderItem.commission))
        .filter(OrderItem.vendor_id == vendor_id)
        .order_by(OrderItem.id.desc())
        .all()
    )
    return [
        VendorOrderItemResponse(
            id=item.id,
            order_id=item.order_id,
            product_id=item.product_id,
            product_name_snapshot=item.product_name_snapshot,
            unit_price_snapshot=item.unit_price_snapshot,
            quantity=item.quantity,
            subtotal=item.subtotal,
            status=item.status,
            order_created_at=item.order.created_at,
            shipping_address=item.order.shipping_address,
            commission_amount=item.commission.commission_amount if item.commission else None,
            vendor_payable=item.commission.vendor_payable if item.commission else None,
            settlement_status=item.commission.settlement_status if item.commission else None,
        )
        for item in items
    ]


def update_vendor_order_item_status(
    db: Session, vendor_id: int, item_id: int, new_status: OrderItemStatus
) -> OrderItem:
    """Allow a vendor to update the fulfillment status of their own order item."""
    item = (
        db.query(OrderItem)
        .options(joinedload(OrderItem.order).joinedload(Order.items))
        .filter(OrderItem.id == item_id, OrderItem.vendor_id == vendor_id)
        .first()
    )
    if not item:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Order item not found for this vendor.",
        )

    item.status = new_status.value
    db.flush()

    # Keep parent order status in sync when all items reach a terminal state
    all_statuses = {sibling.status for sibling in item.order.items}
    if all_statuses == {OrderItemStatus.DELIVERED.value}:
        item.order.status = OrderStatus.COMPLETED.value
    elif all_statuses == {OrderItemStatus.CANCELLED.value}:
        item.order.status = OrderStatus.CANCELLED.value

    db.commit()
    db.refresh(item)
    return item


def get_vendor_earnings(db: Session, vendor: Vendor) -> VendorEarningsResponse:
    """Summarize gross sales, platform commissions, and settlement status for a vendor."""
    commissions = (
        db.query(Commission)
        .filter(Commission.vendor_id == vendor.id)
        .order_by(Commission.id.desc())
        .all()
    )

    gross_sales = sum((c.gross_amount for c in commissions), Decimal("0.00"))
    total_commission = sum((c.commission_amount for c in commissions), Decimal("0.00"))
    total_payable = sum((c.vendor_payable for c in commissions), Decimal("0.00"))
    pending_settlement = sum(
        (c.vendor_payable for c in commissions if c.settlement_status == SettlementStatus.PENDING.value),
        Decimal("0.00"),
    )
    settled_amount = sum(
        (c.vendor_payable for c in commissions if c.settlement_status == SettlementStatus.SETTLED.value),
        Decimal("0.00"),
    )

    return VendorEarningsResponse(
        vendor_id=vendor.id,
        store_name=vendor.store_name,
        total_items_sold=len(commissions),
        gross_sales=gross_sales,
        total_commission=total_commission,
        total_payable=total_payable,
        pending_settlement=pending_settlement,
        settled_amount=settled_amount,
        commissions=[
            {
                "id": c.id,
                "order_item_id": c.order_item_id,
                "gross_amount": str(c.gross_amount),
                "commission_rate": str(c.commission_rate),
                "commission_amount": str(c.commission_amount),
                "vendor_payable": str(c.vendor_payable),
                "settlement_status": c.settlement_status,
                "settled_at": c.settled_at.isoformat() if c.settled_at else None,
                "created_at": c.created_at.isoformat(),
            }
            for c in commissions
        ],
    )
