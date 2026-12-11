# B-Power Multi-Vendor E-Commerce Platform

A full-stack **Multi-Vendor E-Commerce Marketplace** built with **FastAPI**, **SQLAlchemy**, **PostgreSQL**, **Alembic**, and **React (Vite + Tailwind CSS)** for the **B-Power Industries Technical Assessment** (Tasks 2, 3, and 4).

---

## 1. Project Overview

This platform supports three distinct user roles—**Customer**, **Seller / Vendor**, and **Administrator**—with backend-enforced role-based access control (RBAC), vendor approval workflows, atomic multi-vendor checkout, row-level inventory locking, configurable platform commissions, and simulated payments & vendor settlements.

---

## 2. Features

### Customer
- Register, log in, and log out (JWT authentication).
- Browse active products from **approved** vendors only.
- Search products by keyword and filter by category.
- View product details, INR price, stock availability, and vendor name.
- Add to cart, update quantities (validated against live stock), and remove items.
- Atomic checkout with simulated payment (`simulated_card` / `simulated_upi`).
- Order history & individual order details with **vendor-wise order splitting**.

### Seller / Vendor
- Register a vendor store (starts in `pending` status until admin approval).
- View account approval status (`pending`, `approved`, `rejected`).
- Add, edit, and delete **own** products, set prices (tracked in `product_prices`), and manage inventory.
- View customer order items belonging **only** to their store and update item fulfillment status (`pending` → `confirmed` → `shipped` → `delivered`).
- View sales, 10% platform commission deductions, and pending/settled payout totals.

### Administrator
- View registered customers and all vendor registrations.
- Approve or reject vendor applications.
- Manage categories and activate/deactivate products across the platform.
- View all orders and update parent order status.
- View platform metrics (GMV, total commission, pending settlements) and mark vendor commission payouts as `settled` (simulated settlement).

---

## 3. Technology Stack

| Layer | Technology |
|---|---|
| **Frontend** | React 18, Vite, JavaScript, Tailwind CSS v4, React Router, Axios, `lucide-react` (with UI components adapted from 21st.dev MCP) |
| **Backend** | Python 3.12, FastAPI, SQLAlchemy 2.0, Pydantic v2, PyJWT, bcrypt |
| **Database** | PostgreSQL 18 + Alembic migrations |
| **Testing** | Pytest, FastAPI `TestClient` |

---

## 4. Architecture

The backend follows a clean layered separation:
- `app/api/v1/` — HTTP routers, query/body schemas, and RBAC dependencies.
- `app/services/` — Core business logic (auth, vendor isolation, catalog & price history, cart validation, atomic multi-vendor checkout, commission calculation).
- `app/models/` — SQLAlchemy ORM models with `NUMERIC(10, 2)` money columns.
- `app/core/` — Settings (`pydantic-settings`), bcrypt/JWT utilities, and FastAPI security dependencies.

The frontend keeps all API calls in `src/api/`, auth/cart state in `src/context/`, and presentation components in `src/components/` and `src/pages/`.

---

## 5. Database Design & ER Diagram

All 11 assessment entities (`Users`, `Vendors`, `Products`, `Categories`, `Inventory`, `Orders`, `Order_Items`, `Payments`, `Commissions`, `Product_Prices`, `Platforms`) plus `Carts` and `Cart_Items` are modeled in PostgreSQL:

```mermaid
erDiagram
    USERS ||--o| VENDORS : "owns (seller)"
    USERS ||--o| CARTS : "has"
    USERS ||--o{ ORDERS : "places"
    VENDORS ||--o{ PRODUCTS : "lists"
    CATEGORIES ||--o{ PRODUCTS : "groups"
    PRODUCTS ||--|| INVENTORY : "tracks stock"
    PRODUCTS ||--o{ PRODUCT_PRICES : "price history"
    CARTS ||--o{ CART_ITEMS : "contains"
    PRODUCTS ||--o{ CART_ITEMS : "referenced by"
    ORDERS ||--o{ ORDER_ITEMS : "splits into"
    ORDERS ||--|| PAYMENTS : "paid via"
    VENDORS ||--o{ ORDER_ITEMS : "fulfills"
    ORDER_ITEMS ||--|| COMMISSIONS : "calculates"
    VENDORS ||--o{ COMMISSIONS : "receives payout"
```

Key design choices:
- **`NUMERIC(10, 2)`** is used for all prices, subtotals, totals, and commissions (never floating-point).
- **`OrderItem` snapshots** (`product_name_snapshot`, `vendor_name_snapshot`, `unit_price_snapshot`) preserve historical accuracy even if a seller edits or deletes a product later.
- **`Inventory` row-level locking (`SELECT ... FOR UPDATE`)** during checkout prevents overselling under concurrent requests.

---

## 6. Database Setup (PostgreSQL)

Create both the development and test databases:

```powershell
& "C:\Program Files\PostgreSQL\18\bin\psql.exe" -U postgres -c "CREATE DATABASE multivendor_db;"
& "C:\Program Files\PostgreSQL\18\bin\psql.exe" -U postgres -c "CREATE DATABASE multivendor_test_db;"
```

---

## 7. Environment Variable Setup

### Backend (`backend/.env`)
Copy `backend/.env.example` to `backend/.env` and update your credentials:

```env
DATABASE_URL=postgresql+psycopg2://postgres:YOUR_PASSWORD@localhost:5432/multivendor_db
TEST_DATABASE_URL=postgresql+psycopg2://postgres:YOUR_PASSWORD@localhost:5432/multivendor_test_db
SECRET_KEY=replace-with-a-long-random-secret
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=60
DEFAULT_COMMISSION_RATE=0.10
DEFAULT_CURRENCY=INR
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
```

### Frontend (`frontend/.env`)
Copy `frontend/.env.example` to `frontend/.env`:

```env
VITE_API_BASE_URL=http://localhost:8000/api/v1
```

---

## 8. Backend Installation & Run

```powershell
cd backend
python -m venv venv
.\venv\Scripts\pip.exe install -r requirements.txt
.\venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```

---

## 9. Frontend Installation & Run

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## 10. Migration Instructions

```powershell
cd backend
.\venv\Scripts\alembic.exe upgrade head
```

---

## 11. Seed Data Instructions

Run the idempotent seed script from `backend/`:

```powershell
.\venv\Scripts\python.exe -m app.utils.seed
```

This seeds 1 Platform config (`10%` commission, `INR`), 1 Admin, 1 Customer, 2 Approved Vendors (`FreshMart` and `DailyNeeds Store`), 3 Categories, and 5 Products.

---

## 12. Demo Login Credentials (Development Only)

> **Security Note:** These credentials are for local development and assessment demonstration only. Change all passwords and `SECRET_KEY` before any production deployment.

| Role | Email | Password |
|---|---|---|
| **Administrator** | `admin@bpower.dev` | `Admin@123` |
| **Customer** | `customer@bpower.dev` | `Customer@123` |
| **Vendor 1 (FreshMart)** | `freshmart@bpower.dev` | `Vendor@123` |
| **Vendor 2 (DailyNeeds Store)** | `dailyneeds@bpower.dev` | `Vendor@123` |

---

## 13. API Documentation

Once the backend is running, interactive Swagger UI documentation is available at:
- `http://localhost:8000/docs`

---

## 14. Testing Instructions

Run the automated backend test suite against `multivendor_test_db`:

```powershell
cd backend
.\venv\Scripts\pytest.exe -v
```

Tests cover customer/seller registration, password hashing, JWT validation, RBAC role boundaries, vendor approval, seller product/order isolation, product validation & price history, cart/stock checks, atomic multi-vendor checkout, commission math, and simulated settlement.

---

## 15. Simulated Payments, Vendor Order Splitting & Commissions

- **Simulated Payments:** Every checkout creates a `payments` row with `is_simulated = True` and a generated `SIM-...` transaction reference. No real payment gateway is called.
- **Vendor-Wise Order Splitting:** A single customer checkout creates one parent `orders` record and separate vendor-tagged `order_items` rows (`vendor_id`). Customers see items grouped by vendor (`vendor_groups`), while each vendor only sees and updates their own items.
- **Commissions & Settlement:** The default platform rate (`10%`, configurable via `platforms.default_commission_rate` / `DEFAULT_COMMISSION_RATE`) is applied per `order_item`:
  - `commission_amount = round(subtotal * rate, 2)`
  - `vendor_payable = subtotal - commission_amount`
  - Admins can settle pending payouts via `PATCH /api/v1/admin/commissions/{id}/settle`.

---

## 16. Known Limitations & Basic Deployment Notes

- **Simulated Payments & Settlements:** No live Stripe/Razorpay integration; suitable for assessment demonstration.
- **Product Images:** Uses optional `image_url` links with a clean placeholder icon when omitted (no S3/cloud file upload).
- **Deployment Basics:** For production, deploy FastAPI with Gunicorn/Uvicorn workers behind HTTPS (e.g., Render/Railway/Fly.io), managed PostgreSQL (e.g., Supabase/RDS), and the Vite build (`npm run build` → `dist/`) on Vercel/Netlify with `CORS_ORIGINS` and `VITE_API_BASE_URL` updated to the production URLs.
