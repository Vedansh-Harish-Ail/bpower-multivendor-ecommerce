"""
Idempotent database seed script for development and assessment demonstration.
Run from backend/:
    .\\venv\\Scripts\\python.exe -m app.utils.seed
"""

from datetime import datetime, timezone
from decimal import Decimal

from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.database.session import SessionLocal
from app.models.category import Category
from app.models.inventory import Inventory
from app.models.platform import Platform
from app.models.product import Product, ProductPrice
from app.models.user import User, UserRole
from app.models.vendor import Vendor, VendorStatus


def seed_database(db: Session) -> None:
    # 1. Platform settings
    platform = db.query(Platform).filter(Platform.name == "B-Power Marketplace").first()
    if not platform:
        platform = Platform(
            name="B-Power Marketplace",
            default_commission_rate=Decimal("0.1000"),
            currency="INR",
        )
        db.add(platform)
        db.flush()

    # 2. Admin user (development-only demo credentials)
    admin = db.query(User).filter(User.email == "admin@bpower.dev").first()
    if not admin:
        admin = User(
            email="admin@bpower.dev",
            password_hash=hash_password("Admin@123"),
            full_name="Platform Administrator",
            role=UserRole.ADMIN.value,
            is_active=True,
        )
        db.add(admin)
        db.flush()

    # 3. Demo Customer
    customer = db.query(User).filter(User.email == "customer@bpower.dev").first()
    if not customer:
        customer = User(
            email="customer@bpower.dev",
            password_hash=hash_password("Customer@123"),
            full_name="Aarav Sharma",
            role=UserRole.CUSTOMER.value,
            is_active=True,
        )
        db.add(customer)
        db.flush()

    # 4. Two Approved Vendors
    vendors_spec = [
        {
            "email": "freshmart@bpower.dev",
            "full_name": "Rohan Verma",
            "store_name": "FreshMart",
            "description": "Quality daily groceries, grains, and dairy essentials.",
        },
        {
            "email": "dailyneeds@bpower.dev",
            "full_name": "Meera Nair",
            "store_name": "DailyNeeds Store",
            "description": "Household care, snacks, and everyday convenience items.",
        },
    ]

    vendor_map: dict[str, Vendor] = {}
    for spec in vendors_spec:
        user = db.query(User).filter(User.email == spec["email"]).first()
        if not user:
            user = User(
                email=spec["email"],
                password_hash=hash_password("Vendor@123"),
                full_name=spec["full_name"],
                role=UserRole.SELLER.value,
                is_active=True,
            )
            db.add(user)
            db.flush()

        vendor = db.query(Vendor).filter(Vendor.user_id == user.id).first()
        if not vendor:
            vendor = Vendor(
                user_id=user.id,
                store_name=spec["store_name"],
                description=spec["description"],
                status=VendorStatus.APPROVED.value,
                reviewed_by=admin.id,
                reviewed_at=datetime.now(timezone.utc),
            )
            db.add(vendor)
            db.flush()
        vendor_map[spec["store_name"]] = vendor

    # 5. Three Categories
    categories_spec = [
        ("Staples & Grains", "staples-grains", "Rice, flour, pulses, and pantry staples."),
        ("Cooking & Dairy", "cooking-dairy", "Cooking oils, milk, and dairy essentials."),
        ("Snacks & Household", "snacks-household", "Biscuits, snacks, and home cleaning supplies."),
    ]
    category_map: dict[str, Category] = {}
    for name, slug, desc in categories_spec:
        cat = db.query(Category).filter(Category.slug == slug).first()
        if not cat:
            cat = Category(name=name, slug=slug, description=desc)
            db.add(cat)
            db.flush()
        category_map[name] = cat

    # 6. Five Products across the two vendors
    products_spec = [
        {
            "vendor": "FreshMart",
            "category": "Staples & Grains",
            "name": "Basmati Rice 1kg",
            "description": "Long-grain aged basmati rice, ideal for biryani and daily meals.",
            "price": Decimal("145.00"),
            "stock": 40,
            "image_url": "https://cdn.dummyjson.com/product-images/groceries/rice/thumbnail.webp",
        },
        {
            "vendor": "FreshMart",
            "category": "Cooking & Dairy",
            "name": "Cooking Oil 1L",
            "description": "Refined sunflower cooking oil, 1 litre pouch.",
            "price": Decimal("185.00"),
            "stock": 30,
            "image_url": "https://cdn.dummyjson.com/product-images/groceries/cooking-oil/thumbnail.webp",
        },
        {
            "vendor": "FreshMart",
            "category": "Cooking & Dairy",
            "name": "Milk 500ml",
            "description": "Fresh toned pasteurized milk, 500ml pack.",
            "price": Decimal("32.00"),
            "stock": 50,
            "image_url": "https://cdn.dummyjson.com/product-images/groceries/milk/thumbnail.webp",
        },
        {
            "vendor": "DailyNeeds Store",
            "category": "Snacks & Household",
            "name": "Butter Biscuits Pack",
            "description": "Crispy butter-flavored tea-time biscuits (200g).",
            "price": Decimal("45.00"),
            "stock": 60,
            "image_url": "https://cdn.dummyjson.com/product-images/groceries/nescafe-coffee/thumbnail.webp",
        },
        {
            "vendor": "DailyNeeds Store",
            "category": "Snacks & Household",
            "name": "Laundry Detergent 1kg",
            "description": "Deep-clean washing powder for machine and hand wash.",
            "price": Decimal("210.00"),
            "stock": 25,
            "image_url": "https://cdn.dummyjson.com/product-images/groceries/tissue-paper-box/thumbnail.webp",
        },
    ]

    for p_spec in products_spec:
        vendor = vendor_map[p_spec["vendor"]]
        category = category_map[p_spec["category"]]
        existing = (
            db.query(Product)
            .filter(Product.vendor_id == vendor.id, Product.name == p_spec["name"])
            .first()
        )
        if not existing:
            product = Product(
                vendor_id=vendor.id,
                category_id=category.id,
                name=p_spec["name"],
                description=p_spec["description"],
                price=p_spec["price"],
                image_url=p_spec["image_url"],
                is_active=True,
            )
            db.add(product)
            db.flush()

            db.add(Inventory(product_id=product.id, stock_quantity=p_spec["stock"]))
            db.add(
                ProductPrice(
                    product_id=product.id,
                    price=p_spec["price"],
                    currency="INR",
                    is_current=True,
                    effective_from=datetime.now(timezone.utc),
                )
            )
        elif not existing.image_url:
            existing.image_url = p_spec["image_url"]

    db.commit()


if __name__ == "__main__":
    session = SessionLocal()
    try:
        seed_database(session)
        print("Seed completed successfully.")
    finally:
        session.close()
