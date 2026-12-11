from typing import List, Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.schemas.catalog import CategoryResponse, PaginatedProductsResponse, ProductResponse
from app.services import catalog_service

router = APIRouter(tags=["Catalog"])


@router.get("/categories", response_model=List[CategoryResponse])
def list_categories(db: Session = Depends(get_db)):
    """List all product categories."""
    return catalog_service.list_categories(db)


@router.get("/products", response_model=PaginatedProductsResponse)
def list_products(
    search: Optional[str] = Query(default=None, max_length=100),
    category_id: Optional[int] = Query(default=None, gt=0),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=12, ge=1, le=50),
    db: Session = Depends(get_db),
):
    """Browse active products from approved vendors with optional search and category filtering."""
    return catalog_service.list_public_products(
        db=db,
        search=search,
        category_id=category_id,
        page=page,
        page_size=page_size,
    )


@router.get("/products/{product_id}", response_model=ProductResponse)
def get_product(product_id: int, db: Session = Depends(get_db)):
    """View details for a single active product."""
    return catalog_service.get_public_product(db, product_id)
