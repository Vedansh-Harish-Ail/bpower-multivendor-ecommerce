from decimal import Decimal

from tests.conftest import (
    create_admin_and_token,
    create_category,
    register_and_login_customer,
    register_vendor_and_login,
)


def test_cart_multivendor_checkout_inventory_and_commissions(client, db_session):
    admin_headers = create_admin_and_token(client, db_session)
    cust_headers = register_and_login_customer(client)
    cat = create_category(db_session, "Essentials", "essentials")

    _, v1_headers = register_vendor_and_login(
        client, email="v1@test.dev", store_name="FreshMart", admin_headers=admin_headers
    )
    _, v2_headers = register_vendor_and_login(
        client, email="v2@test.dev", store_name="DailyNeeds", admin_headers=admin_headers
    )

    p1 = client.post(
        "/api/v1/seller/products",
        headers=v1_headers,
        json={"category_id": cat.id, "name": "Rice 1kg", "price": "100.00", "stock_quantity": 5},
    ).json()
    p2 = client.post(
        "/api/v1/seller/products",
        headers=v2_headers,
        json={"category_id": cat.id, "name": "Detergent", "price": "200.00", "stock_quantity": 3},
    ).json()
    p_oos = client.post(
        "/api/v1/seller/products",
        headers=v2_headers,
        json={"category_id": cat.id, "name": "Sold Out Soap", "price": "50.00", "stock_quantity": 0},
    ).json()

    # Out-of-stock product cannot be added to cart
    assert (
        client.post("/api/v1/cart/items", headers=cust_headers, json={"product_id": p_oos["id"], "quantity": 1}).status_code
        == 400
    )

    # Invalid quantity rejected
    assert (
        client.post("/api/v1/cart/items", headers=cust_headers, json={"product_id": p1["id"], "quantity": 0}).status_code
        == 422
    )
    assert (
        client.post("/api/v1/cart/items", headers=cust_headers, json={"product_id": p1["id"], "quantity": 99}).status_code
        == 400
    )

    # Add items from both vendors to cart
    c1 = client.post(
        "/api/v1/cart/items",
        headers=cust_headers,
        json={"product_id": p1["id"], "quantity": 2},
    )
    assert c1.status_code == 200
    c2 = client.post(
        "/api/v1/cart/items",
        headers=cust_headers,
        json={"product_id": p2["id"], "quantity": 1},
    )
    assert c2.status_code == 200
    cart_data = c2.json()
    assert cart_data["total_items"] == 3
    assert Decimal(cart_data["total_amount"]) == Decimal("400.00")

    # Update quantity & test stock guard
    item1_id = cart_data["items"][0]["id"]
    assert (
        client.patch(f"/api/v1/cart/items/{item1_id}", headers=cust_headers, json={"quantity": 10}).status_code == 400
    )
    upd = client.patch(f"/api/v1/cart/items/{item1_id}", headers=cust_headers, json={"quantity": 3})
    assert upd.status_code == 200
    assert Decimal(upd.json()["total_amount"]) == Decimal("500.00")

    # Multi-vendor checkout: 3 * 100 + 1 * 200 = 500.00
    checkout = client.post(
        "/api/v1/orders",
        headers=cust_headers,
        json={"shipping_address": "123 MG Road, Bengaluru", "payment_method": "simulated_card"},
    )
    assert checkout.status_code == 201
    order = checkout.json()
    assert Decimal(order["total_amount"]) == Decimal("500.00")
    assert len(order["vendor_groups"]) == 2
    assert order["payment"]["is_simulated"] is True
    assert order["payment"]["status"] == "success"

    # Cart should now be empty
    assert client.get("/api/v1/cart", headers=cust_headers).json()["total_items"] == 0

    # Inventory reduced accurately (p1: 5 - 3 = 2, p2: 3 - 1 = 2)
    assert client.get(f"/api/v1/products/{p1['id']}").json()["stock_quantity"] == 2
    assert client.get(f"/api/v1/products/{p2['id']}").json()["stock_quantity"] == 2

    # Order history shows the order
    history = client.get("/api/v1/orders", headers=cust_headers).json()
    assert len(history) == 1

    # Vendor 1 sees ONLY Vendor 1's item and 10% commission (300.00 -> 30.00 fee, 270.00 payable)
    v1_orders = client.get("/api/v1/seller/orders", headers=v1_headers).json()
    assert len(v1_orders) == 1
    assert v1_orders[0]["product_name_snapshot"] == "Rice 1kg"
    assert Decimal(v1_orders[0]["commission_amount"]) == Decimal("30.00")
    assert Decimal(v1_orders[0]["vendor_payable"]) == Decimal("270.00")

    # Vendor 2 cannot update Vendor 1's order item
    v1_item_id = v1_orders[0]["id"]
    assert (
        client.patch(
            f"/api/v1/seller/order-items/{v1_item_id}/status",
            headers=v2_headers,
            json={"status": "shipped"},
        ).status_code
        == 404
    )

    # Vendor 1 can update own item status
    status_upd = client.patch(
        f"/api/v1/seller/order-items/{v1_item_id}/status",
        headers=v1_headers,
        json={"status": "shipped"},
    )
    assert status_upd.status_code == 200
    assert status_upd.json()["status"] == "shipped"

    # Vendor earnings & Admin simulated settlement
    earnings = client.get("/api/v1/seller/earnings", headers=v1_headers).json()
    assert Decimal(earnings["pending_settlement"]) == Decimal("270.00")
    comm_id = earnings["commissions"][0]["id"]

    settled = client.patch(f"/api/v1/admin/commissions/{comm_id}/settle", headers=admin_headers)
    assert settled.status_code == 200
    assert settled.json()["settlement_status"] == "settled"

    earnings_after = client.get("/api/v1/seller/earnings", headers=v1_headers).json()
    assert Decimal(earnings_after["settled_amount"]) == Decimal("270.00")
    assert Decimal(earnings_after["pending_settlement"]) == Decimal("0.00")

    # Admin platform stats
    stats = client.get("/api/v1/admin/stats", headers=admin_headers).json()
    assert stats["total_orders"] == 1
    assert Decimal(stats["gross_merchandise_value"]) == Decimal("500.00")
    assert Decimal(stats["total_platform_commission"]) == Decimal("50.00")


def test_cart_remove_and_insufficient_stock_checkout(client, db_session):
    admin_headers = create_admin_and_token(client, db_session)
    cust_headers = register_and_login_customer(client, email="c2@test.dev")
    cat = create_category(db_session, "Beverages", "beverages")
    _, v_headers = register_vendor_and_login(
        client, email="v3@test.dev", store_name="TeaShop", admin_headers=admin_headers
    )

    p = client.post(
        "/api/v1/seller/products",
        headers=v_headers,
        json={"category_id": cat.id, "name": "Green Tea", "price": "120.00", "stock_quantity": 4},
    ).json()

    # Add and then remove cart item
    added = client.post(
        "/api/v1/cart/items", headers=cust_headers, json={"product_id": p["id"], "quantity": 3}
    ).json()
    item_id = added["items"][0]["id"]
    removed = client.delete(f"/api/v1/cart/items/{item_id}", headers=cust_headers)
    assert removed.status_code == 200
    assert removed.json()["total_items"] == 0

    # Add 3 units, then seller lowers stock to 2 before checkout -> checkout must fail
    client.post("/api/v1/cart/items", headers=cust_headers, json={"product_id": p["id"], "quantity": 3})
    client.patch(f"/api/v1/seller/products/{p['id']}", headers=v_headers, json={"stock_quantity": 2})

    failed_checkout = client.post(
        "/api/v1/orders",
        headers=cust_headers,
        json={"shipping_address": "45 Park Street, Kolkata"},
    )
    assert failed_checkout.status_code == 400
    assert "Insufficient stock" in failed_checkout.json()["detail"]
    # Stock remains untouched at 2
    assert client.get(f"/api/v1/products/{p['id']}").json()["stock_quantity"] == 2


def test_direct_order_does_not_modify_cart(client, db_session):
    admin_headers = create_admin_and_token(client, db_session)
    cust_headers = register_and_login_customer(client, email="c3@test.dev")
    cat = create_category(db_session, "Snacks", "snacks")
    _, v_headers = register_vendor_and_login(
        client, email="v4@test.dev", store_name="SnackHub", admin_headers=admin_headers
    )

    p_cart = client.post(
        "/api/v1/seller/products",
        headers=v_headers,
        json={"category_id": cat.id, "name": "Chips", "price": "40.00", "stock_quantity": 10},
    ).json()
    p_direct = client.post(
        "/api/v1/seller/products",
        headers=v_headers,
        json={"category_id": cat.id, "name": "Biscuits", "price": "50.00", "stock_quantity": 8},
    ).json()

    # Customer has 1 item in cart
    client.post("/api/v1/cart/items", headers=cust_headers, json={"product_id": p_cart["id"], "quantity": 1})

    # Place direct order ("Order Now") for a different product
    direct_res = client.post(
        "/api/v1/orders/direct",
        headers=cust_headers,
        json={"product_id": p_direct["id"], "quantity": 2, "shipping_address": "10 MG Road, Kochi"},
    )
    assert direct_res.status_code == 201
    assert Decimal(direct_res.json()["total_amount"]) == Decimal("100.00")

    # Cart still has the original 1 item untouched
    cart = client.get("/api/v1/cart", headers=cust_headers).json()
    assert cart["total_items"] == 1
    assert cart["items"][0]["product_id"] == p_cart["id"]
    assert client.get(f"/api/v1/products/{p_direct['id']}").json()["stock_quantity"] == 6


def test_customer_cannot_access_another_customers_order(client, db_session):
    admin_headers = create_admin_and_token(client, db_session)
    cust_a_headers = register_and_login_customer(client, email="c_a@test.dev", full_name="Customer A")
    cust_b_headers = register_and_login_customer(client, email="c_b@test.dev", full_name="Customer B")
    cat = create_category(db_session, "Dairy", "dairy")
    _, v_headers = register_vendor_and_login(
        client, email="v5@test.dev", store_name="MilkCo", admin_headers=admin_headers
    )
    p = client.post(
        "/api/v1/seller/products",
        headers=v_headers,
        json={"category_id": cat.id, "name": "Milk", "price": "30.00", "stock_quantity": 10},
    ).json()

    order_a = client.post(
        "/api/v1/orders/direct",
        headers=cust_a_headers,
        json={"product_id": p["id"], "quantity": 1, "shipping_address": "Address A"},
    )
    assert order_a.status_code == 201
    order_a_id = order_a.json()["id"]

    # Customer B sees 0 orders in their history and gets 404 on Customer A's order ID
    assert client.get("/api/v1/orders", headers=cust_b_headers).json() == []
    assert client.get(f"/api/v1/orders/{order_a_id}", headers=cust_b_headers).status_code == 404


