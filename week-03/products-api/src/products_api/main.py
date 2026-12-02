from enum import StrEnum

from fastapi import FastAPI, HTTPException, Response, status
from pydantic import BaseModel, Field

app = FastAPI(title="NOOR FOOD API")


# Product categories
class Category(StrEnum):
    RICE = "rice"
    OIL = "oil"
    SPICES = "spices"
    FLOUR = "flour"


# Information received when creating a product
class NewProduct(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    price: int = Field(gt=0)
    category: Category
    in_stock: int = Field(default=0, ge=0)


# Complete product information returned by the API
class Product(BaseModel):
    id: str
    name: str
    price: int
    category: Category
    in_stock: int


# Information received when updating a product
class ProductUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=80)
    price: int | None = Field(default=None, gt=0)
    category: Category | None = None
    in_stock: int | None = Field(default=None, ge=0)


# Summary information returned by the API
class ProductSummary(BaseModel):
    total_products: int
    total_stock_value: int
    products_by_category: dict[str, int]


# Starting products
products = {
    "P101": {
        "name": "Basmati rice 5kg",
        "price": 2400,
        "category": "rice",
        "in_stock": 40,
    },
    "P102": {
        "name": "Cooking oil 1L",
        "price": 650,
        "category": "oil",
        "in_stock": 0,
    },
    "P103": {
        "name": "Red chilli powder 200g",
        "price": 320,
        "category": "spices",
        "in_stock": 120,
    },
    "P104": {
        "name": "Sella rice 10kg",
        "price": 4600,
        "category": "rice",
        "in_stock": 15,
    },
}


# Shared function to find a product
def find_product(product_id: str):
    if product_id not in products:
        raise HTTPException(
            status_code=404,
            detail=f"Product {product_id} not found",
        )

    return products[product_id]


# GET: List products with optional filters
@app.get("/products", response_model=list[Product])
def list_products(
    category: Category | None = None,
    max_price: int | None = None,
    limit: int = 10,
):
    result = []

    for product_id, product in products.items():
        if category is not None and product["category"] != category:
            continue

        if max_price is not None and product["price"] > max_price:
            continue

        result.append({"id": product_id, **product})

    return result[:limit]


# GET: Retrieve one product
@app.get("/products/{product_id}", response_model=Product)
def get_product(product_id: str):
    product = find_product(product_id)

    return {"id": product_id, **product}


# POST: Create a new product
@app.post(
    "/products",
    response_model=Product,
    status_code=status.HTTP_201_CREATED,
)
def create_product(new_product: NewProduct):
    product_id = f"P{max(int(pid[1:]) for pid in products) + 1:03d}"

    products[product_id] = new_product.model_dump()

    return {"id": product_id, **products[product_id]}


# PATCH: Update only the fields provided
@app.patch("/products/{product_id}", response_model=Product)
def update_product(product_id: str, product_update: ProductUpdate):
    product = find_product(product_id)

    updated_data = product_update.model_dump(exclude_unset=True)

    product.update(updated_data)

    return {"id": product_id, **product}


# DELETE: Delete a product only if stock is zero
@app.delete(
    "/products/{product_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_product(product_id: str):
    product = find_product(product_id)

    if product["in_stock"] > 0:
        raise HTTPException(
            status_code=409,
            detail=f"Cannot delete product {product_id}: "
            f"{product['in_stock']} items are still in stock",
        )

    del products[product_id]

    return Response(status_code=status.HTTP_204_NO_CONTENT)


# GET: Product summary
@app.get("/summary", response_model=ProductSummary)
def get_summary():

    total_products = len(products)

    total_stock_value = 0

    products_by_category = {}

    # Initialize all categories with zero
    for category in Category:
        products_by_category[category.value] = 0

    # Calculate stock value and count products by category
    for product in products.values():
        total_stock_value += product["price"] * product["in_stock"]

        products_by_category[product["category"]] += 1

    return {
        "total_products": total_products,
        "total_stock_value": total_stock_value,
        "products_by_category": products_by_category,
    }


# GET: Health check
@app.get("/health")
def health_check():
    return {"status": "ok"}
