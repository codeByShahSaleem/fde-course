# Noor Foods Products API

## Overview

Noor Foods Products API is a REST API built with Python and FastAPI. It helps manage product information, including product names, prices, categories, and available stock.

The API supports creating, viewing, updating, and deleting products. It also provides product filtering, stock summaries, and a health check endpoint.

Product information is currently stored in an in-memory Python dictionary.

## Technologies Used

- Python
- FastAPI
- Pydantic
- Uvicorn
- uv

## How to Run the Project

### 1. Clone the repository

```bash
git clone YOUR_REPOSITORY_URL
cd products-api
```

Replace `YOUR_REPOSITORY_URL` with your actual GitHub repository URL.

### 2. Install dependencies

```bash
uv sync
```

### 3. Start the development server

```bash
uv run fastapi dev
```

The API will be available at:

`http://127.0.0.1:8000`

### 4. Open API documentation

Visit:

`http://127.0.0.1:8000/docs`

## How to Run Tests

Run the following command from the project root:

```bash
uv run pytest
```

## API Routes

| Method | Endpoint | Description |
|---|---|---|
| GET | `/products` | List products with optional category, maximum price, and limit filters |
| GET | `/products/{product_id}` | Retrieve a product by ID |
| POST | `/products` | Create a new product |
| PATCH | `/products/{product_id}` | Update selected product fields |
| DELETE | `/products/{product_id}` | Delete a product if its stock is zero |
| GET | `/summary` | Get product count, total stock value, and category counts |
| GET | `/health` | Check whether the API is running |

## Notes

- Product IDs begin with `P101`.
- Product categories include rice, oil, spices, and flour.
- Products with remaining stock cannot be deleted.
- Product data is stored in memory and resets when the server restarts.
