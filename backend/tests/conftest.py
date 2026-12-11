import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.config import settings
from app.core.security import hash_password
from app.database.base import Base
from app.database.session import get_db
from app.main import app
from app.models.category import Category
from app.models.platform import Platform
from app.models.user import User, UserRole
from decimal import Decimal

test_engine = create_engine(settings.TEST_DATABASE_URL, pool_pre_ping=True)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)


@pytest.fixture(autouse=True)
def reset_test_database():
    """Recreate all tables before each test for full isolation."""
    Base.metadata.drop_all(bind=test_engine)
    Base.metadata.create_all(bind=test_engine)
    db = TestingSessionLocal()
    try:
        db.add(
            Platform(
                name="B-Power Test Marketplace",
                default_commission_rate=Decimal("0.1000"),
                currency="INR",
            )
        )
        db.commit()
    finally:
        db.close()
    yield


@pytest.fixture()
def db_session():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


@pytest.fixture()
def client(db_session):
    def _override_get_db():
        try:
            yield db_session
        finally:
            pass

    app.dependency_overrides[get_db] = _override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


def create_admin_and_token(client: TestClient, db_session) -> dict[str, str]:
    admin = User(
        email="admin@test.dev",
        password_hash=hash_password("Admin@123"),
        full_name="Test Admin",
        role=UserRole.ADMIN.value,
        is_active=True,
    )
    db_session.add(admin)
    db_session.commit()

    res = client.post(
        "/api/v1/auth/login",
        json={"email": "admin@test.dev", "password": "Admin@123"},
    )
    assert res.status_code == 200
    token = res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def create_category(db_session, name: str = "Groceries", slug: str = "groceries") -> Category:
    cat = Category(name=name, slug=slug, description="Test category")
    db_session.add(cat)
    db_session.commit()
    db_session.refresh(cat)
    return cat


def register_and_login_customer(
    client: TestClient, email: str = "cust@test.dev", password: str = "Cust@123", full_name: str = "Test Customer"
) -> dict[str, str]:
    reg = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": password, "full_name": full_name},
    )
    assert reg.status_code == 201
    login = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert login.status_code == 200
    return {"Authorization": f"Bearer {login.json()['access_token']}"}


def register_vendor_and_login(
    client: TestClient,
    email: str,
    store_name: str,
    password: str = "Vendor@123",
    admin_headers: dict[str, str] | None = None,
) -> tuple[int, dict[str, str]]:
    reg = client.post(
        "/api/v1/vendors/register",
        json={
            "email": email,
            "password": password,
            "full_name": f"{store_name} Owner",
            "store_name": store_name,
            "description": f"{store_name} description",
        },
    )
    assert reg.status_code == 201
    vendor_id = reg.json()["id"]

    if admin_headers is not None:
        app_res = client.patch(f"/api/v1/admin/vendors/{vendor_id}/approve", headers=admin_headers)
        assert app_res.status_code == 200

    login = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert login.status_code == 200
    return vendor_id, {"Authorization": f"Bearer {login.json()['access_token']}"}
