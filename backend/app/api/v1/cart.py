from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.dependencies import require_role
from app.database.session import get_db
from app.models.user import User, UserRole
from app.schemas.cart import CartItemAddRequest, CartItemUpdateRequest, CartResponse
from app.services import cart_service

router = APIRouter(prefix="/cart", tags=["Cart"])


@router.get("", response_model=CartResponse)
def get_cart(
    current_user: User = Depends(require_role(UserRole.CUSTOMER)),
    db: Session = Depends(get_db),
):
    """Retrieve the authenticated customer's shopping cart."""
    return cart_service.get_cart_response(db, current_user.id)


@router.post("/items", response_model=CartResponse)
def add_cart_item(
    payload: CartItemAddRequest,
    current_user: User = Depends(require_role(UserRole.CUSTOMER)),
    db: Session = Depends(get_db),
):
    """Add a product to the customer's cart or increment its quantity."""
    return cart_service.add_item_to_cart(db, current_user.id, payload.product_id, payload.quantity)


@router.patch("/items/{item_id}", response_model=CartResponse)
def update_cart_item(
    item_id: int,
    payload: CartItemUpdateRequest,
    current_user: User = Depends(require_role(UserRole.CUSTOMER)),
    db: Session = Depends(get_db),
):
    """Update the quantity of a cart item."""
    return cart_service.update_cart_item_quantity(db, current_user.id, item_id, payload.quantity)


@router.delete("/items/{item_id}", response_model=CartResponse)
def delete_cart_item(
    item_id: int,
    current_user: User = Depends(require_role(UserRole.CUSTOMER)),
    db: Session = Depends(get_db),
):
    """Remove an item from the customer's cart."""
    return cart_service.remove_cart_item(db, current_user.id, item_id)
