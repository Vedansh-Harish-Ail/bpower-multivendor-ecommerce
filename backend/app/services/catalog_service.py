import re
from datetime import datetime, timezone
from typing import Optional

from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from app.core.config import settings
from app.models.category import Category
from app.models.inventory import Inventory
from app.models.product import Product, ProductPrice
from app.models.vendor import Vendor, VendorStatus
from app.schemas.catalog import (
    CategoryCreate,
    CategoryUpdate,
    PaginatedProductsResponse,
    ProductCreate,
    ProductResponse,
    ProductUpdate,
)


def _slugify(value: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", value.strip().lower()).strip("-")
    return slug or "category"


def _to_product_response(product: Product) -> ProductResponse:
    return ProductResponse(
        id=product.id,
        vendor_id=product.vendor_id,
        vendor_name=product.vendor.store_name,
        category_id=product.category_id,
        category_name=product.category.name,
        name=product.name,
        description=product.description,
        price=product.price,
        stock_quantity=product.inventory.stock_quantity if product.inventory else 0,
        image_url=product.image_url,
        is_active=product.is_active,
        created_at=product.created_at,
        updated_at=product.updated_at,
    )


def list_categories(db: Session) -> list[Category]:
    return db.query(Category).order_by(Category.name.asc()).all()


def create_category(db: Session, payload: CategoryCreate) -> Category:
    clean_name = payload.name.strip()
    slug = _slugify(clean_name)
    if db.query(Category).filter((Category.name == clean_name) | (Category.slug == slug)).first():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A category with this name already exists.",
        )

    category = Category(
        name=clean_name,
        slug=slug,
        description=payload.description.strip() if payload.description else None,
    )
    db.add(category)
    db.commit()
    db.refresh(category)
    return category


def update_category(db: Session, category_id: int, payload: CategoryUpdate) -> Category:
    category = db.query(Category).filter(Category.id == category_id).first()
    if not category:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Category not found.")

    if payload.name is not None:
        clean_name = payload.name.strip()
        slug = _slugify(clean_name)
        conflict = (
            db.query(Category)
            .filter(Category.id != category_id, (Category.name == clean_name) | (Category.slug == slug))
            .first()
        )
        if conflict:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Category name already in use.")
        category.name = clean_name
        category.slug = slug

    if payload.description is not None:
        category.description = payload.description.strip()

    db.commit()
    db.refresh(category)
    return category


def list_public_products(
    db: Session,
    search: Optional[str] = None,
    category_id: Optional[int] = None,
    page: int = 1,
    page_size: int = 12,
) -> PaginatedProductsResponse:
    """List active products belonging to approved vendors with optional search & category filter."""
    query = (
        db.query(Product)
        .join(Vendor, Product.vendor_id == Vendor.id)
        .options(joinedload(Product.vendor), joinedload(Product.category), joinedload(Product.inventory))
        .filter(Product.is_active.is_(True), Vendor.status == VendorStatus.APPROVED.value)
    )

    if search:
        pattern = f"%{search.strip()}%"
        query = query.filter(Product.name.ilike(pattern) | Product.description.ilike(pattern))

    if category_id is not None:
        query = query.filter(Product.category_id == category_id)

    total = query.count()
    products = (
        query.order_by(Product.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )
    return PaginatedProductsResponse(
        items=[_to_product_response(p) for p in products],
        total=total,
        page=page,
        page_size=page_size,
    )


def get_public_product(db: Session, product_id: int) -> ProductResponse:
    product = (
        db.query(Product)
        .join(Vendor, Product.vendor_id == Vendor.id)
        .options(joinedload(Product.vendor), joinedload(Product.category), joinedload(Product.inventory))
        .filter(
            Product.id == product_id,
            Product.is_active.is_(True),
            Vendor.status == VendorStatus.APPROVED.value,
        )
        .first()
    )
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found.")
    return _to_product_response(product)


def list_seller_products(db: Session, vendor_id: int) -> list[ProductResponse]:
    products = (
        db.query(Product)
        .options(joinedload(Product.vendor), joinedload(Product.category), joinedload(Product.inventory))
        .filter(Product.vendor_id == vendor_id)
        .order_by(Product.created_at.desc())
        .all()
    )
    return [_to_product_response(p) for p in products]


def create_seller_product(db: Session, vendor_id: int, payload: ProductCreate) -> ProductResponse:
    category = db.query(Category).filter(Category.id == payload.category_id).first()
    if not category:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Category not found.")

    product = Product(
        vendor_id=vendor_id,
        category_id=payload.category_id,
        name=payload.name.strip(),
        description=payload.description.strip() if payload.description else None,
        price=payload.price,
        image_url=payload.image_url.strip() if payload.image_url else None,
        is_active=payload.is_active,
    )
    db.add(product)
    db.flush()

    inventory = Inventory(product_id=product.id, stock_quantity=payload.stock_quantity)
    price_record = ProductPrice(
        product_id=product.id,
        price=payload.price,
        currency=settings.DEFAULT_CURRENCY,
        is_current=True,
        effective_from=datetime.now(timezone.utc),
    )
    db.add_all([inventory, price_record])
    db.commit()

    created = (
        db.query(Product)
        .options(joinedload(Product.vendor), joinedload(Product.category), joinedload(Product.inventory))
        .filter(Product.id == product.id)
        .first()
    )
    return _to_product_response(created)


def update_seller_product(
    db: Session, vendor_id: int, product_id: int, payload: ProductUpdate
) -> ProductResponse:
    product = (
        db.query(Product)
        .options(joinedload(Product.inventory))
        .filter(Product.id == product_id, Product.vendor_id == vendor_id)
        .first()
    )
    if not product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Product not found for this vendor.",
        )

    if payload.category_id is not None:
        if not db.query(Category).filter(Category.id == payload.category_id).first():
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Category not found.")
        product.category_id = payload.category_id

    if payload.name is not None:
        product.name = payload.name.strip()
    if payload.description is not None:
        product.description = payload.description.strip()
    if payload.image_url is not None:
        product.image_url = payload.image_url.strip() or None
    if payload.is_active is not None:
        product.is_active = payload.is_active

    if payload.price is not None and payload.price != product.price:
        product.price = payload.price
        db.query(ProductPrice).filter(
            ProductPrice.product_id == product.id, ProductPrice.is_current.is_(True)
        ).update({"is_current": False})
        db.add(
            ProductPrice(
                product_id=product.id,
                price=payload.price,
                currency=settings.DEFAULT_CURRENCY,
                is_current=True,
                effective_from=datetime.now(timezone.utc),
            )
        )

    if payload.stock_quantity is not None:
        if product.inventory:
            product.inventory.stock_quantity = payload.stock_quantity
        else:
            db.add(Inventory(product_id=product.id, stock_quantity=payload.stock_quantity))

    db.commit()

    updated = (
        db.query(Product)
        .options(joinedload(Product.vendor), joinedload(Product.category), joinedload(Product.inventory))
        .filter(Product.id == product.id)
        .first()
    )
    return _to_product_response(updated)


def delete_seller_product(db: Session, vendor_id: int, product_id: int) -> None:
    product = (
        db.query(Product)
        .filter(Product.id == product_id, Product.vendor_id == vendor_id)
        .first()
    )
    if not product:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Product not found for this vendor.",
        )

    db.delete(product)
    db.commit()
