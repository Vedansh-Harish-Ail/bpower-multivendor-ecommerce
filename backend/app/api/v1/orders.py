from typing import List

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.dependencies import require_role
from app.database.session import get_db
from app.models.user import User, UserRole
from app.schemas.order import CheckoutRequest, DirectOrderRequest, OrderResponse
from app.services import order_service

router = APIRouter(prefix="/orders", tags=["Orders"])


@router.post("", response_model=OrderResponse, status_code=status.HTTP_201_CREATED)
def place_order(
    payload: CheckoutRequest,
    current_user: User = Depends(require_role(UserRole.CUSTOMER)),
    db: Session = Depends(get_db),
):
    """Checkout the customer's cart, decrement inventory, record simulated payment, and compute commissions."""
    return order_service.checkout_cart(db, current_user.id, payload)


@router.post("/direct", response_model=OrderResponse, status_code=status.HTTP_201_CREATED)
def place_direct_order(
    payload: DirectOrderRequest,
    current_user: User = Depends(require_role(UserRole.CUSTOMER)),
    db: Session = Depends(get_db),
):
    """Buy Now / Order Now for a single product without modifying the customer's cart."""
    return order_service.direct_order(db, current_user.id, payload)


@router.get("", response_model=List[OrderResponse])
def list_my_orders(
    current_user: User = Depends(require_role(UserRole.CUSTOMER)),
    db: Session = Depends(get_db),
):
    """List order history for the authenticated customer."""
    return order_service.list_customer_orders(db, current_user.id)


@router.get("/{order_id}", response_model=OrderResponse)
def get_my_order(
    order_id: int,
    current_user: User = Depends(require_role(UserRole.CUSTOMER)),
    db: Session = Depends(get_db),
):
    """View a single order with vendor-wise item grouping and simulated payment details."""
    return order_service.get_customer_order(db, current_user.id, order_id)
