from app.models.user import User
from tests.conftest import (
    create_admin_and_token,
    create_category,
    register_and_login_customer,
    register_vendor_and_login,
)


def test_customer_registration_and_password_hashing(client, db_session):
    res = client.post(
        "/api/v1/auth/register",
        json={"email": "alice@test.dev", "password": "StrongPassword1", "full_name": "Alice"},
    )
    assert res.status_code == 201
    data = res.json()
    assert data["email"] == "alice@test.dev"
    assert data["role"] == "customer"

    user = db_session.query(User).filter(User.email == "alice@test.dev").first()
    assert user is not None
    assert user.password_hash != "StrongPassword1"

    dup = client.post(
        "/api/v1/auth/register",
        json={"email": "alice@test.dev", "password": "StrongPassword1", "full_name": "Alice"},
    )
    assert dup.status_code == 409


def test_login_and_token_validation(client):
    headers = register_and_login_customer(client)
    me = client.get("/api/v1/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["email"] == "cust@test.dev"

    bad_login = client.post(
        "/api/v1/auth/login",
        json={"email": "cust@test.dev", "password": "WrongPassword"},
    )
    assert bad_login.status_code == 401

    no_token = client.get("/api/v1/auth/me")
    assert no_token.status_code == 401

    bad_token = client.get("/api/v1/auth/me", headers={"Authorization": "Bearer invalid.jwt.token"})
    assert bad_token.status_code == 401


def test_rbac_boundaries_and_vendor_approval(client, db_session):
    admin_headers = create_admin_and_token(client, db_session)
    cust_headers = register_and_login_customer(client)
    category = create_category(db_session)

    # Customer cannot access seller or admin endpoints
    assert client.get("/api/v1/seller/products", headers=cust_headers).status_code == 403
    assert client.get("/api/v1/admin/vendors", headers=cust_headers).status_code == 403

    # Register seller (pending by default)
    vendor_id, seller_headers = register_vendor_and_login(
        client, email="seller1@test.dev", store_name="PendingMart"
    )
    assert client.get("/api/v1/vendors/me", headers=seller_headers).json()["status"] == "pending"

    # Seller cannot access admin endpoints
    assert client.get("/api/v1/admin/vendors", headers=seller_headers).status_code == 403

    # Pending seller cannot create products
    blocked = client.post(
        "/api/v1/seller/products",
        headers=seller_headers,
        json={
            "category_id": category.id,
            "name": "Test Item",
            "price": "50.00",
            "stock_quantity": 10,
        },
    )
    assert blocked.status_code == 403

    # Admin approves vendor -> now seller can create products
    approve = client.patch(f"/api/v1/admin/vendors/{vendor_id}/approve", headers=admin_headers)
    assert approve.status_code == 200
    assert approve.json()["status"] == "approved"

    allowed = client.post(
        "/api/v1/seller/products",
        headers=seller_headers,
        json={
            "category_id": category.id,
            "name": "Test Item",
            "price": "50.00",
            "stock_quantity": 10,
        },
    )
    assert allowed.status_code == 201
    assert allowed.json()["name"] == "Test Item"

    # Admin rejects another vendor
    v2_id, v2_headers = register_vendor_and_login(
        client, email="seller2@test.dev", store_name="RejectMart"
    )
    rej = client.patch(f"/api/v1/admin/vendors/{v2_id}/reject", headers=admin_headers)
    assert rej.status_code == 200
    assert rej.json()["status"] == "rejected"
    assert (
        client.post(
            "/api/v1/seller/products",
            headers=v2_headers,
            json={"category_id": category.id, "name": "X", "price": "10.00", "stock_quantity": 1},
        ).status_code
        == 403
    )
