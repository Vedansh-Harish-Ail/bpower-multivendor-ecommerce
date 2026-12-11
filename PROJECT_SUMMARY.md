# B-Power Multi-Vendor E-Commerce Platform — Complete Implementation & Architecture Guide

This document summarizes everything built in **Project 2: Multi-Vendor E-Commerce Platform**, what features exist, how each part works under the hood, and how to explain it during your technical assessment.

---

## 1. Tech Stack & Project Structure

- **Backend:** Python 3.12, FastAPI, SQLAlchemy 2.0, Pydantic v2, Alembic, PyJWT, bcrypt
- **Database:** PostgreSQL 18 (`multivendor_db` for development, `multivendor_test_db` for automated tests)
- **Frontend:** React 18, Vite, JavaScript, Tailwind CSS v4, React Router, Axios, `lucide-react` (with UI components adapted from **21st.dev MCP**)
- **Testing:** Pytest + FastAPI `TestClient`

```text
B-Power E-Commerce Platform/
├── backend/
│   ├── alembic/versions/87267c6cc4b4_initial_schema.py
│   ├── app/
│   │   ├── main.py                 # FastAPI app, CORS, /health, /api/v1 mount
│   │   ├── core/
│   │   │   ├── config.py           # Settings loaded from .env
│   │   │   ├── security.py         # bcrypt hashing + JWT create/decode
│   │   │   └── dependencies.py     # get_current_user, require_role, require_approved_vendor
│   │   ├── database/
│   │   │   ├── base.py             # SQLAlchemy DeclarativeBase
│   │   │   └── session.py          # Engine, SessionLocal, get_db dependency
│   │   ├── models/                 # 13 ORM tables
│   │   ├── schemas/                # Pydantic request/response validation
│   │   ├── services/               # Business logic (auth, catalog, cart, order, vendor)
│   │   ├── api/v1/                 # Routers: auth, products, cart, orders, seller, admin
│   │   └── utils/seed.py           # Idempotent demo data seeder
│   ├── tests/                      # 9 automated pytest tests
│   ├── pytest.ini
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── api/                    # Axios client + domain API wrappers
│   │   ├── context/                # AuthContext & CartContext
│   │   ├── components/             # Navbar, ProtectedRoute, ui/ProductCard, ui/StatsCard
│   │   ├── pages/                  # Catalog, ProductDetail, Cart, Orders, Seller, Admin, Login, Register
│   │   └── utils/format.js         # INR currency & status badge helpers
│   ├── package.json
│   └── .env.example
├── README.md
└── PROJECT_SUMMARY.md
```

---

## 2. Database Architecture (13 Tables)

All monetary columns use **`NUMERIC(10, 2)`** (never `FLOAT`) to prevent rounding errors.

1. **`platforms`** — Platform configuration (`name`, `default_commission_rate` = `0.1000`, `currency` = `INR`).
2. **`users`** — All accounts (`email`, `password_hash`, `full_name`, `role`: `customer` | `seller` | `admin`, `is_active`).
3. **`vendors`** — 1-to-1 store profile for sellers (`user_id`, `store_name`, `description`, `status`: `pending` | `approved` | `rejected`, `reviewed_by`, `reviewed_at`).
4. **`categories`** — Admin-managed product categories (`name`, `slug`, `description`).
5. **`products`** — Vendor-owned products (`vendor_id`, `category_id`, `name`, `description`, `price`, `image_url`, `is_active`).
6. **`product_prices`** — Price history audit log (`product_id`, `price`, `currency`, `is_current`, `effective_from`).
7. **`inventory`** — 1-to-1 stock table per product (`product_id`, `stock_quantity >= 0`). Isolated so checkout can lock only stock rows.
8. **`carts`** — 1-to-1 shopping cart per customer (`customer_id`).
9. **`cart_items`** — Line items inside a cart (`cart_id`, `product_id`, `quantity > 0`, unique `(cart_id, product_id)`).
10. **`orders`** — Parent order (`customer_id`, `total_amount`, `status`, `shipping_address`).
11. **`order_items`** — Vendor-specific line items (`order_id`, `product_id`, `vendor_id`, `product_name_snapshot`, `vendor_name_snapshot`, `unit_price_snapshot`, `quantity`, `subtotal`, `status`). Snapshots preserve historical order accuracy even if a product changes later.
12. **`payments`** — 1-to-1 simulated payment record per order (`order_id`, `amount`, `payment_method`, `status`, `transaction_ref`, `is_simulated=True`).
13. **`commissions`** — 1-to-1 commission & payout record per order item (`order_item_id`, `vendor_id`, `gross_amount`, `commission_rate`, `commission_amount`, `vendor_payable`, `settlement_status`: `pending` | `settled`, `settled_at`).

---

## 3. Implemented Features & How They Work

### A. Authentication & Role-Based Access Control (RBAC)
- **Password Hashing (`app/core/security.py`):** Uses `bcrypt.hashpw` with a random salt; plain-text passwords are never stored.
- **JWT Tokens (`app/core/security.py`):** Signed with `HS256` using `SECRET_KEY` from `.env`, storing `sub` (user ID) and `role`.
- **Backend Enforcement (`app/core/dependencies.py`):**
  - `get_current_user` decodes the Bearer JWT and loads the active `User` from PostgreSQL.
  - `require_role(...)` checks `current_user.role` from the DB (`403 Forbidden` otherwise).
  - `require_approved_vendor` checks `vendor.status == "approved"` before allowing product creation/editing.
  - Customer registration (`POST /api/v1/auth/register`) always forces `role = "customer"`; vendor registration (`POST /api/v1/vendors/register`) forces `role = "seller"` and `status = "pending"`.

### B. Customer Features
- **Catalog & Filtering (`GET /api/v1/products`, `GET /api/v1/categories`):** Only returns `is_active == True` products belonging to `approved` vendors. Supports keyword `search`, `category_id`, and pagination.
- **Shopping Cart (`GET/POST/PATCH/DELETE /api/v1/cart*`):** Validates that products are active, vendors are approved, and requested quantities do not exceed `inventory.stock_quantity`.
- **Cart Checkout (`POST /api/v1/orders`) & Direct "Order Now" (`POST /api/v1/orders/direct`):**
  - Runs inside a single atomic database transaction.
  - Locks `inventory` rows with `SELECT ... FOR UPDATE` (ordered by `product_id` to prevent deadlocks) to stop overselling.
  - Computes all prices and totals on the backend (never trusting frontend totals).
  - Creates `Order`, `OrderItem` snapshots, `Commission` records (10% fee + 90% vendor payable), and a simulated `Payment` (`SIM-...`, `is_simulated=True`).
  - Cart checkout clears `cart_items`; Direct "Order Now" leaves the customer's saved cart untouched.
- **Order History & Privacy (`GET /api/v1/orders`, `GET /api/v1/orders/{id}`):**
  - Strictly filtered by `Order.customer_id == current_user.id` (returns `404` if another customer requests the order ID).
  - Returns `vendor_groups` showing the **vendor-wise order split** per order.

### C. Seller / Vendor Features
- **Vendor Registration & Approval Status (`POST /api/v1/vendors/register`, `GET /api/v1/vendors/me`):** New vendors start `pending` and cannot publish products until approved by an admin.
- **Product CRUD (`GET/POST/PATCH/DELETE /api/v1/seller/products*`):**
  - Ownership is enforced on every query (`Product.vendor_id == vendor.id`).
  - Updating price marks the previous `product_prices` row `is_current=False` and inserts a new active price record.
- **Vendor-Only Order Management (`GET /api/v1/seller/orders`, `PATCH /api/v1/seller/order-items/{id}/status`):**
  - Sellers only see `OrderItem` rows where `OrderItem.vendor_id == vendor.id`.
  - Updating an item's status (`pending`, `confirmed`, `shipped`, `delivered`, `cancelled`) syncs the parent `Order.status` when all items reach `delivered` or `cancelled`.
- **Earnings & Commissions (`GET /api/v1/seller/earnings`):** Displays gross sales, platform fee, pending settlement, and settled payouts.

### D. Administrator Features (`/api/v1/admin/*`)
- **Vendor Approvals:** `GET /admin/vendors`, `PATCH /admin/vendors/{id}/approve`, `PATCH /admin/vendors/{id}/reject`.
- **Category & Product Management:** Create/list/update categories, view all products (including hidden/unapproved), and toggle `is_active`.
- **Platform Orders & Stats:** View all orders, update order status, view GMV, total commission, and registered customers (`GET /admin/users?role=customer`).
- **Simulated Payout Settlement (Bonus):** `GET /admin/commissions` and `PATCH /admin/commissions/{id}/settle` to settle pending vendor payouts.

### E. Frontend UI (`frontend/src/`)
- **Amazon-Inspired Two-Tier Navbar (`Navbar.jsx`):** Top bar with integrated category + search bar, account menu, orders, and live cart badge; role-aware secondary bar (category strip for customers/guests, `Dashboard` + `Products` for sellers/admins).
- **Storefront & Product Detail (`CatalogPage.jsx`, `ProductCard.jsx`, `ProductDetailPage.jsx`):** 4-column responsive product grid with real product images, **View Product** + **Add to Cart** on catalog cards (guest clicks redirect to `/login`), and a 3-column Amazon-style detail page with **Add to Cart** + **Order Now** Buy Box.
- **Split-Screen Auth (`LoginPage.jsx`, `RegisterPage.jsx`):** Customer vs. Seller registration toggle, password visibility toggle, and one-click demo account quick-fill buttons.
- **Role Dashboards (`SellerDashboardPage.jsx`, `AdminDashboardPage.jsx`):** KPI cards (`StatsCard.jsx`), product/category forms, order status controls, and commission settlement tables.

---

## 4. Verification Summary

- **Automated Backend Tests (`.\venv\Scripts\pytest.exe -v`):** **9 / 9 passed** against `multivendor_test_db`:
  1. `test_customer_registration_and_password_hashing`
  2. `test_login_and_token_validation`
  3. `test_rbac_boundaries_and_vendor_approval`
  4. `test_cart_multivendor_checkout_inventory_and_commissions`
  5. `test_cart_remove_and_insufficient_stock_checkout`
  6. `test_direct_order_does_not_modify_cart`
  7. `test_customer_cannot_access_another_customers_order`
  8. `test_product_crud_price_history_and_validation`
  9. `test_seller_isolation_and_public_catalog_filtering`
- **Frontend Production Build (`npm run build`):** `vite build` compiles cleanly with 0 errors.
