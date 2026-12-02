# Noor Foods API & Storefront

A full-stack grocery store management application for **Noor Foods**, built with **FastAPI**, **SQLModel**, **PostgreSQL**, and **Alembic** on the backend, paired with a **Tailwind CSS + DaisyUI** frontend.

---

## Tech Stack

- **Backend:** Python `>=3.14`, FastAPI, SQLModel, SQLAlchemy, Pydantic Settings
- **Database & Migrations:** PostgreSQL (`psycopg`), Alembic
- **Frontend:** HTML5, CSS (`style.css`), Tailwind CSS + DaisyUI (CDN), Vanilla JavaScript (`index.js`)
- **Static Media:** Category & product images served from `assets/` via FastAPI `StaticFiles`

---

## Project Structure

```text
noor-foods-api/
├── alembic/
│   ├── env.py                                         # Alembic environment wired to SQLModel metadata
│   └── versions/                                      # Schema migration history (rider_shifts, images, is_deleted)
├── assets/                                            # Category PNG images served at /assets/...
│   ├── beverages.png
│   ├── cooking-oil.png
│   ├── dairy.png
│   ├── flour.png
│   ├── frozen-food.png
│   ├── household.png
│   ├── lentils.png
│   ├── rice.png
│   ├── snacks.png
│   ├── spices.png
│   └── tea.png
├── noor-foods-frontend/
│   ├── index.html                                     # Home landing page
│   ├── categories.html                                # Categories grid + navbar search & add modal
│   ├── products.html                                  # Products grid + navbar search/filter & add/edit modal
│   ├── orders.html                                    # Orders stats & table + navbar filter & create/edit modal
│   ├── index.js                                       # Shared fetch API client, CRUD handlers, modals & toasts
│   └── style.css                                      # Theme palette (#161b22 dark slate, white, #ea580c orange)
├── src/
│   └── noor_foods_api/
│       ├── __init__.py
│       ├── config.py                                  # Settings (.env support, database_url, debug, logging)
│       ├── database.py                                # SQLAlchemy engine and get_session() dependency
│       ├── dependencies.py                            # SessionDep, CategoryDep, ProductDep, OrderDep (404 checks)
│       ├── models.py                                  # SQLModel table models & request/response schemas
│       ├── crud.py                                    # Database queries, soft delete logic, order item batching
│       ├── main.py                                    # FastAPI app, CORS, /assets mount, middleware & error handlers
│       └── routers/
│           ├── categories.py                          # /categories CRUD + search
│           ├── products.py                            # /products CRUD + filtering & pagination
│           ├── orders.py                              # /orders CRUD + status filtering
│           └── lookups.py                             # /suppliers, /riders, /customers dropdown lookups
├── alembic.ini
├── pyproject.toml
└── ruff.toml
```

---

## How Everything Connects (Request Flow)

```mermaid
flowchart LR
    UI["Frontend Pages\n(HTML + DaisyUI + index.js)"] -->|"fetch() HTTP + JSON"| API["FastAPI App\n(main.py + CORS)"]
    API -->|"/assets/*"| Static["StaticFiles\n(assets/*.png)"]
    API --> Routers["Routers\n(categories, products, orders, lookups)"]
    Routers --> Deps["Dependencies\n(SessionDep, 404 Checks)"]
    Deps --> CRUD["CRUD Layer\n(crud.py)"]
    CRUD --> Models["SQLModel Schemas\n(models.py)"]
    Models --> DB[("PostgreSQL\nnoor_foods")]
```

### Step-by-Step Flow

1. **Frontend (`noor-foods-frontend/`)**:
   - When any page loads, `index.js` runs on `DOMContentLoaded`, reads `document.body.dataset.page` (`home`, `categories`, `products`, or `orders`), and calls the backend API at `http://127.0.0.1:8000`.
   - `updateNavOrderBadge()` fetches pending orders and updates the shopping bag badge across pages.
2. **API Entrypoint (`main.py`)**:
   - Enables `CORSMiddleware` so the static HTML frontend can make browser `fetch()` requests.
   - Mounts `/assets` so image paths stored in PostgreSQL (e.g. `["assets/rice.png"]`) load at `http://127.0.0.1:8000/assets/rice.png`.
   - Logs request timings and converts SQLAlchemy `IntegrityError` (e.g. duplicate SKU or category name) into HTTP `409 Conflict`.
3. **Routers & Dependencies (`routers/`, `dependencies.py`)**:
   - Validate request payloads using `CategoryCreate` / `ProductCreate` / `OrderCreate` (and `*Update` schemas).
   - Resolve path IDs (`CategoryDep`, `ProductDep`, `OrderDep`), returning `404 Not Found` if missing or soft-deleted.
4. **CRUD & Database (`crud.py`, `models.py`, PostgreSQL)**:
   - Executes SQLModel queries against PostgreSQL and returns serialized `*Read` responses (`CategoryRead`, `ProductRead`, `OrderRead`).

---

## Database Setup & Running Locally

### 1. Configure Database Connection

By default, `src/noor_foods_api/config.py` connects to:

```text
postgresql+psycopg://postgres:postgres@localhost:5433/noor_foods
```

To override it, create a `.env` file in the `noor-foods-api/` root:

```env
DATABASE_URL=postgresql+psycopg://postgres:postgres@localhost:5433/noor_foods
DEBUG=false
```

### 2. Apply Database Migrations

```powershell
.\.venv\Scripts\alembic.exe upgrade head
```

To verify your database matches the SQLModel definitions:

```powershell
.\.venv\Scripts\alembic.exe check
```

### 3. Start the FastAPI Server

```powershell
.\.venv\Scripts\uvicorn.exe noor_foods_api.main:app --reload
```

- **API Root:** `http://127.0.0.1:8000/`
- **Interactive Swagger Docs:** `http://127.0.0.1:8000/docs`
- **Static Assets:** `http://127.0.0.1:8000/assets/rice.png`

### 4. Open the Frontend

Open `noor-foods-frontend/index.html` in your browser (or serve it with VS Code Live Server) while the FastAPI server is running.

---

## API Endpoints

### Categories (`/categories`)

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/categories` | List active categories (optional `?search=` filter) |
| `GET` | `/categories/{category_id}` | Get a single active category |
| `POST` | `/categories` | Create a new category |
| `PATCH` | `/categories/{category_id}` | Rename an existing category |
| `DELETE` | `/categories/{category_id}` | Soft delete a category (`is_deleted = true`) |

### Products (`/products`)

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/products` | List active products (`category_id`, `search`, `in_stock`, `max_price`, `limit`, `offset`) |
| `GET` | `/products/{product_id}` | Get a single active product (includes `images`) |
| `POST` | `/products` | Create a new product |
| `PATCH` | `/products/{product_id}` | Update product details, stock, price, or `images` |
| `DELETE` | `/products/{product_id}` | Soft delete a product (`is_deleted = true`) |

### Orders (`/orders`)

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/orders` | List latest active orders (`status`, `customer_id`, `limit`, `offset`) |
| `GET` | `/orders/{order_id}` | Get a single order with its `items` and calculated `total_amount` |
| `POST` | `/orders` | Create an order with line items (auto-resolves product `unit_price` if omitted) |
| `PATCH` | `/orders/{order_id}` | Update order status, customer, rider, or delivery fee |
| `DELETE` | `/orders/{order_id}` | Soft delete an order (`is_deleted = true`) |

### Lookups

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/suppliers` | List all suppliers |
| `GET` | `/riders` | List riders (`limit`) |
| `GET` | `/customers` | List customers (`search`, `limit`) |

---

## Key Features & Design Notes

- **Soft Delete (`is_deleted`)**: Deleting a category, product, or order sets `is_deleted = true` in PostgreSQL rather than running a permanent `DELETE`. All `GET` endpoints filter out `is_deleted = true` rows so deleted items disappear from the UI while preserving historical data.
- **Category & Product Images**: Products store an array of relative asset paths in the `images` (`JSONB`) column (e.g. `["assets/spices.png"]`), served statically from `/assets`.
- **Order Status & `delivered_at` Consistency**: Updating an order to `delivered` automatically sets `delivered_at` (`> ordered_at`), and switching away from `delivered` clears `delivered_at` to satisfy PostgreSQL `CHECK` constraints.
- **Navbar-Driven UI Controls**: On `categories.html`, `products.html`, and `orders.html`, search/filter inputs expand inline in the navbar via the Search icon, `+` opens the DaisyUI Create modal, and deletions use a DaisyUI confirmation modal + popup toast notification.
