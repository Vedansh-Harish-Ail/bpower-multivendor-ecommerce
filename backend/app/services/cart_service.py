from decimal import Decimal

from fastapi import HTTPException, status
from sqlalchemy.orm import Session, joinedload

from app.models.cart import Cart, CartItem
from app.models.product import Product
from app.models.vendor import VendorStatus
from app.schemas.cart import CartItemResponse, CartResponse


def get_or_create_cart(db: Session, customer_id: int) -> Cart:
    cart = db.query(Cart).filter(Cart.customer_id == customer_id).first()
    if not cart:
        cart = Cart(customer_id=customer_id)
        db.add(cart)
        db.commit()
        db.refresh(cart)
    return cart


def get_cart_response(db: Session, customer_id: int) -> CartResponse:
    cart = get_or_create_cart(db, customer_id)
    items = (
        db.query(CartItem)
        .options(
            joinedload(CartItem.product).joinedload(Product.vendor),
            joinedload(CartItem.product).joinedload(Product.inventory),
        )
        .filter(CartItem.cart_id == cart.id)
        .order_by(CartItem.id.asc())
        .all()
    )

    response_items: list[CartItemResponse] = []
    total_amount = Decimal("0.00")
    total_items = 0

    for item in items:
        product = item.product
        available_stock = product.inventory.stock_quantity if product.inventory else 0
        subtotal = (product.price * item.quantity).quantize(Decimal("0.01"))
        total_amount += subtotal
        total_items += item.quantity
        response_items.append(
            CartItemResponse(
                id=item.id,
                product_id=product.id,
                product_name=product.name,
                vendor_id=product.vendor_id,
                vendor_name=product.vendor.store_name,
                unit_price=product.price,
                quantity=item.quantity,
                subtotal=subtotal,
                available_stock=available_stock,
            )
        )

    return CartResponse(
        id=cart.id,
        items=response_items,
        total_items=total_items,
        total_amount=total_amount,
    )


def add_item_to_cart(db: Session, customer_id: int, product_id: int, quantity: int) -> CartResponse:
    product = (
        db.query(Product)
        .options(joinedload(Product.vendor), joinedload(Product.inventory))
        .filter(Product.id == product_id)
        .first()
    )
    if not product or not product.is_active or product.vendor.status != VendorStatus.APPROVED.value:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Product is not available.",
        )

    available_stock = product.inventory.stock_quantity if product.inventory else 0
    if available_stock <= 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This product is currently out of stock.",
        )

    cart = get_or_create_cart(db, customer_id)
    existing_item = (
        db.query(CartItem)
        .filter(CartItem.cart_id == cart.id, CartItem.product_id == product_id)
        .first()
    )

    new_quantity = quantity + (existing_item.quantity if existing_item else 0)
    if new_quantity > available_stock:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Requested quantity ({new_quantity}) exceeds available stock ({available_stock}).",
        )

    if existing_item:
        existing_item.quantity = new_quantity
    else:
        db.add(CartItem(cart_id=cart.id, product_id=product_id, quantity=quantity))

    db.commit()
    return get_cart_response(db, customer_id)


def update_cart_item_quantity(
    db: Session, customer_id: int, cart_item_id: int, quantity: int
) -> CartResponse:
    cart = get_or_create_cart(db, customer_id)
    item = (
        db.query(CartItem)
        .options(joinedload(CartItem.product).joinedload(Product.inventory))
        .filter(CartItem.id == cart_item_id, CartItem.cart_id == cart.id)
        .first()
    )
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Cart item not found.")

    available_stock = item.product.inventory.stock_quantity if item.product.inventory else 0
    if quantity > available_stock:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Requested quantity ({quantity}) exceeds available stock ({available_stock}).",
        )

    item.quantity = quantity
    db.commit()
    return get_cart_response(db, customer_id)


def remove_cart_item(db: Session, customer_id: int, cart_item_id: int) -> CartResponse:
    cart = get_or_create_cart(db, customer_id)
    item = (
        db.query(CartItem)
        .filter(CartItem.id == cart_item_id, CartItem.cart_id == cart.id)
        .first()
    )
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Cart item not found.")

    db.delete(item)
    db.commit()
    return get_cart_response(db, customer_id)
