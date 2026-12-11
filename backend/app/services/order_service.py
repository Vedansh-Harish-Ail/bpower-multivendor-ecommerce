import uuid
from collections import defaultdict
from decimal import ROUND_HALF_UP, Decimal
from typing import List

from fastapi import HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.core.config import settings
from app.models.cart import Cart, CartItem
from app.models.commission import Commission, SettlementStatus
from app.models.inventory import Inventory
from app.models.order import Order, OrderItem, OrderItemStatus, OrderStatus
from app.models.payment import Payment, PaymentStatus
from app.models.platform import Platform
from app.models.product import Product
from app.models.vendor import VendorStatus
from app.schemas.order import (
    CheckoutRequest,
    DirectOrderRequest,
    OrderItemResponse,
    OrderResponse,
    PaymentResponse,
    VendorOrderGroupResponse,
)


def _get_commission_rate(db: Session) -> Decimal:
    platform = db.query(Platform).first()
    if platform:
        return platform.default_commission_rate
    return settings.DEFAULT_COMMISSION_RATE


def _to_order_response(order: Order) -> OrderResponse:
    item_responses = [
        OrderItemResponse(
            id=item.id,
            product_id=item.product_id,
            vendor_id=item.vendor_id,
            product_name_snapshot=item.product_name_snapshot,
            vendor_name_snapshot=item.vendor_name_snapshot,
            unit_price_snapshot=item.unit_price_snapshot,
            quantity=item.quantity,
            subtotal=item.subtotal,
            status=item.status,
        )
        for item in order.items
    ]

    grouped: dict[int, list[OrderItemResponse]] = defaultdict(list)
    vendor_names: dict[int, str] = {}
    for item in item_responses:
        grouped[item.vendor_id].append(item)
        vendor_names[item.vendor_id] = item.vendor_name_snapshot

    vendor_groups = [
        VendorOrderGroupResponse(
            vendor_id=vid,
            vendor_name=vendor_names[vid],
            vendor_subtotal=sum((i.subtotal for i in v_items), Decimal("0.00")),
            items=v_items,
        )
        for vid, v_items in grouped.items()
    ]

    return OrderResponse(
        id=order.id,
        customer_id=order.customer_id,
        total_amount=order.total_amount,
        status=order.status,
        shipping_address=order.shipping_address,
        created_at=order.created_at,
        items=item_responses,
        vendor_groups=vendor_groups,
        payment=PaymentResponse.model_validate(order.payment) if order.payment else None,
    )


def checkout_cart(db: Session, customer_id: int, payload: CheckoutRequest) -> OrderResponse:
    """
    Execute an atomic multi-vendor checkout:
    1. Load customer's cart items.
    2. Lock inventory rows (ordered by product_id to prevent deadlocks).
    3. Validate product availability, approved vendor status, and stock.
    4. Compute totals & commissions on the backend.
    5. Create Order, OrderItems (snapshots), Commissions, and simulated Payment.
    6. Decrement inventory and clear cart.
    """
    cart = db.query(Cart).filter(Cart.customer_id == customer_id).first()
    if not cart:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Your cart is empty.")

    cart_items = (
        db.query(CartItem)
        .filter(CartItem.cart_id == cart.id)
        .order_by(CartItem.product_id.asc())
        .all()
    )
    if not cart_items:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Your cart is empty.")

    commission_rate = _get_commission_rate(db)

    try:
        product_ids = [ci.product_id for ci in cart_items]
        # Lock inventory rows in deterministic order to avoid deadlocks
        inventories = (
            db.query(Inventory)
            .filter(Inventory.product_id.in_(product_ids))
            .order_by(Inventory.product_id.asc())
            .with_for_update()
            .all()
        )
        inventory_by_product = {inv.product_id: inv for inv in inventories}

        products = (
            db.query(Product)
            .options(joinedload(Product.vendor))
            .filter(Product.id.in_(product_ids))
            .all()
        )
        product_by_id = {p.id: p for p in products}

        total_amount = Decimal("0.00")
        prepared_items: list[tuple[CartItem, Product, Inventory, Decimal]] = []

        for ci in cart_items:
            product = product_by_id.get(ci.product_id)
            if not product or not product.is_active or product.vendor.status != VendorStatus.APPROVED.value:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Product ID {ci.product_id} is no longer available for purchase.",
                )

            inv = inventory_by_product.get(ci.product_id)
            if not inv or inv.stock_quantity < ci.quantity:
                available = inv.stock_quantity if inv else 0
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Insufficient stock for '{product.name}'. Available: {available}, requested: {ci.quantity}.",
                )

            subtotal = (product.price * ci.quantity).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
            total_amount += subtotal
            prepared_items.append((ci, product, inv, subtotal))

        order = Order(
            customer_id=customer_id,
            total_amount=total_amount,
            status=OrderStatus.PROCESSING.value,
            shipping_address=payload.shipping_address.strip(),
        )
        db.add(order)
        db.flush()

        for ci, product, inv, subtotal in prepared_items:
            order_item = OrderItem(
                order_id=order.id,
                product_id=product.id,
                vendor_id=product.vendor_id,
                product_name_snapshot=product.name,
                vendor_name_snapshot=product.vendor.store_name,
                unit_price_snapshot=product.price,
                quantity=ci.quantity,
                subtotal=subtotal,
                status=OrderItemStatus.PENDING.value,
            )
            db.add(order_item)
            db.flush()

            inv.stock_quantity -= ci.quantity

            commission_amount = (subtotal * commission_rate).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
            vendor_payable = (subtotal - commission_amount).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

            db.add(
                Commission(
                    order_item_id=order_item.id,
                    vendor_id=product.vendor_id,
                    gross_amount=subtotal,
                    commission_rate=commission_rate,
                    commission_amount=commission_amount,
                    vendor_payable=vendor_payable,
                    settlement_status=SettlementStatus.PENDING.value,
                )
            )

        db.add(
            Payment(
                order_id=order.id,
                amount=total_amount,
                payment_method=payload.payment_method.strip() or "simulated_card",
                status=PaymentStatus.SUCCESS.value,
                transaction_ref=f"SIM-{uuid.uuid4().hex[:12].upper()}",
                is_simulated=True,
            )
        )

        db.query(CartItem).filter(CartItem.cart_id == cart.id).delete()
        db.commit()
    except HTTPException:
        db.rollback()
        raise
    except Exception:
        db.rollback()
        raise

    created = (
        db.query(Order)
        .options(joinedload(Order.items), joinedload(Order.payment))
        .filter(Order.id == order.id)
        .first()
    )
    return _to_order_response(created)


def direct_order(db: Session, customer_id: int, payload: DirectOrderRequest) -> OrderResponse:
    """
    Place an immediate order for a single product without touching the customer's cart.
    Uses the same row-level inventory lock, commission calculation, and simulated payment.
    """
    commission_rate = _get_commission_rate(db)

    try:
        inv = (
            db.query(Inventory)
            .filter(Inventory.product_id == payload.product_id)
            .with_for_update()
            .first()
        )
        product = (
            db.query(Product)
            .options(joinedload(Product.vendor))
            .filter(Product.id == payload.product_id)
            .first()
        )
        if not product or not product.is_active or product.vendor.status != VendorStatus.APPROVED.value:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Product is not available for purchase.",
            )

        if not inv or inv.stock_quantity < payload.quantity:
            available = inv.stock_quantity if inv else 0
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Insufficient stock for '{product.name}'. Available: {available}, requested: {payload.quantity}.",
            )

        subtotal = (product.price * payload.quantity).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

        order = Order(
            customer_id=customer_id,
            total_amount=subtotal,
            status=OrderStatus.PROCESSING.value,
            shipping_address=payload.shipping_address.strip(),
        )
        db.add(order)
        db.flush()

        order_item = OrderItem(
            order_id=order.id,
            product_id=product.id,
            vendor_id=product.vendor_id,
            product_name_snapshot=product.name,
            vendor_name_snapshot=product.vendor.store_name,
            unit_price_snapshot=product.price,
            quantity=payload.quantity,
            subtotal=subtotal,
            status=OrderItemStatus.PENDING.value,
        )
        db.add(order_item)
        db.flush()

        inv.stock_quantity -= payload.quantity

        commission_amount = (subtotal * commission_rate).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        vendor_payable = (subtotal - commission_amount).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

        db.add(
            Commission(
                order_item_id=order_item.id,
                vendor_id=product.vendor_id,
                gross_amount=subtotal,
                commission_rate=commission_rate,
                commission_amount=commission_amount,
                vendor_payable=vendor_payable,
                settlement_status=SettlementStatus.PENDING.value,
            )
        )

        db.add(
            Payment(
                order_id=order.id,
                amount=subtotal,
                payment_method=payload.payment_method.strip() or "simulated_card",
                status=PaymentStatus.SUCCESS.value,
                transaction_ref=f"SIM-{uuid.uuid4().hex[:12].upper()}",
                is_simulated=True,
            )
        )

        db.commit()
    except HTTPException:
        db.rollback()
        raise
    except Exception:
        db.rollback()
        raise

    created = (
        db.query(Order)
        .options(joinedload(Order.items), joinedload(Order.payment))
        .filter(Order.id == order.id)
        .first()
    )
    return _to_order_response(created)


def list_customer_orders(db: Session, customer_id: int) -> List[OrderResponse]:
    orders = (
        db.query(Order)
        .options(joinedload(Order.items), joinedload(Order.payment))
        .filter(Order.customer_id == customer_id)
        .order_by(Order.created_at.desc())
        .all()
    )
    return [_to_order_response(o) for o in orders]


def get_customer_order(db: Session, customer_id: int, order_id: int) -> OrderResponse:
    order = (
        db.query(Order)
        .options(joinedload(Order.items), joinedload(Order.payment))
        .filter(Order.id == order_id, Order.customer_id == customer_id)
        .first()
    )
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found.")
    return _to_order_response(order)
