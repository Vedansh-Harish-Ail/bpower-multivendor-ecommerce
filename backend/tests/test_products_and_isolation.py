from app.models.product import ProductPrice
from tests.conftest import (
    create_admin_and_token,
    create_category,
    register_vendor_and_login,
)


def test_product_crud_price_history_and_validation(client, db_session):
    admin_headers = create_admin_and_token(client, db_session)
    cat = create_category(db_session, "Staples", "staples")
    _, seller_headers = register_vendor_and_login(
        client, email="v1@test.dev", store_name="FreshMart", admin_headers=admin_headers
    )

    # Validation: negative price or negative stock rejected
    bad_price = client.post(
        "/api/v1/seller/products",
        headers=seller_headers,
        json={"category_id": cat.id, "name": "Bad", "price": "-5.00", "stock_quantity": 5},
    )
    assert bad_price.status_code == 422

    bad_stock = client.post(
        "/api/v1/seller/products",
        headers=seller_headers,
        json={"category_id": cat.id, "name": "Bad2", "price": "10.00", "stock_quantity": -1},
    )
    assert bad_stock.status_code == 422

    # Create product
    created = client.post(
        "/api/v1/seller/products",
        headers=seller_headers,
        json={
            "category_id": cat.id,
            "name": "Basmati Rice 1kg",
            "description": "Aged rice",
            "price": "145.00",
            "stock_quantity": 20,
        },
    )
    assert created.status_code == 201
    product_id = created.json()["id"]

    # Update price -> creates new ProductPrice record and marks old one not current
    updated = client.patch(
        f"/api/v1/seller/products/{product_id}",
        headers=seller_headers,
        json={"price": "155.00", "stock_quantity": 25},
    )
    assert updated.status_code == 200
    assert updated.json()["price"] == "155.00"
    assert updated.json()["stock_quantity"] == 25

    prices = db_session.query(ProductPrice).filter(ProductPrice.product_id == product_id).all()
    assert len(prices) == 2
    assert sum(1 for p in prices if p.is_current) == 1

    # Delete product
    deleted = client.delete(f"/api/v1/seller/products/{product_id}", headers=seller_headers)
    assert deleted.status_code == 204
    assert client.get(f"/api/v1/products/{product_id}").status_code == 404


def test_seller_isolation_and_public_catalog_filtering(client, db_session):
    admin_headers = create_admin_and_token(client, db_session)
    cat1 = create_category(db_session, "Grains", "grains")
    cat2 = create_category(db_session, "Dairy", "dairy")

    _, seller1_headers = register_vendor_and_login(
        client, email="s1@test.dev", store_name="VendorOne", admin_headers=admin_headers
    )
    _, seller2_headers = register_vendor_and_login(
        client, email="s2@test.dev", store_name="VendorTwo", admin_headers=admin_headers
    )

    p1 = client.post(
        "/api/v1/seller/products",
        headers=seller1_headers,
        json={"category_id": cat1.id, "name": "Organic Wheat", "price": "90.00", "stock_quantity": 10},
    ).json()
    p2 = client.post(
        "/api/v1/seller/products",
        headers=seller2_headers,
        json={"category_id": cat2.id, "name": "Fresh Milk", "price": "35.00", "stock_quantity": 15},
    ).json()
    # Inactive product should stay hidden from public catalog
    client.post(
        "/api/v1/seller/products",
        headers=seller2_headers,
        json={"category_id": cat2.id, "name": "Hidden Curd", "price": "40.00", "stock_quantity": 5, "is_active": False},
    )

    # Seller 2 cannot edit or delete Seller 1's product
    assert (
        client.patch(f"/api/v1/seller/products/{p1['id']}", headers=seller2_headers, json={"price": "1.00"}).status_code
        == 404
    )
    assert client.delete(f"/api/v1/seller/products/{p1['id']}", headers=seller2_headers).status_code == 404

    # Public listing only shows active products (2 total)
    all_pub = client.get("/api/v1/products").json()
    assert all_pub["total"] == 2

    # Search filter
    search_res = client.get("/api/v1/products?search=Wheat").json()
    assert search_res["total"] == 1
    assert search_res["items"][0]["id"] == p1["id"]

    # Category filter
    cat_res = client.get(f"/api/v1/products?category_id={cat2.id}").json()
    assert cat_res["total"] == 1
    assert cat_res["items"][0]["id"] == p2["id"]
