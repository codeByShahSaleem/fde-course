from datetime import timedelta
from decimal import Decimal

from fastapi import HTTPException, status
from sqlmodel import Session, col, select

from .models import (
    Category,
    CategoryCreate,
    CategoryUpdate,
    Customer,
    Order,
    OrderCreate,
    OrderItem,
    OrderItemRead,
    OrderRead,
    OrderStatus,
    OrderUpdate,
    Product,
    ProductCreate,
    ProductUpdate,
    Rider,
    Supplier,
    utc_now,
)


def list_categories(
    session: Session, *, search: str | None = None
) -> list[Category]:
    statement = select(Category).where(col(Category.is_deleted).is_(False))
    if search is not None and search.strip():
        statement = statement.where(
            col(Category.name).ilike(f"%{search.strip()}%")
        )
    statement = statement.order_by(col(Category.category_id))
    return list(session.exec(statement).all())


def get_category(session: Session, category_id: int) -> Category | None:
    category = session.get(Category, category_id)
    if category is None or category.is_deleted:
        return None
    return category


def create_category(session: Session, payload: CategoryCreate) -> Category:
    category = Category.model_validate(payload)
    session.add(category)
    session.commit()
    session.refresh(category)
    return category


def update_category(
    session: Session, category: Category, payload: CategoryUpdate
) -> Category:
    category.sqlmodel_update(payload.model_dump(exclude_unset=True))
    session.add(category)
    session.commit()
    session.refresh(category)
    return category


def delete_category(session: Session, category: Category) -> None:
    category.is_deleted = True
    session.add(category)
    session.commit()


def list_products(
    session: Session,
    *,
    category_id: int | None = None,
    search: str | None = None,
    in_stock: bool | None = None,
    max_price: Decimal | None = None,
    limit: int = 20,
    offset: int = 0,
) -> list[Product]:
    statement = select(Product).where(col(Product.is_deleted).is_(False))

    if category_id is not None:
        statement = statement.where(Product.category_id == category_id)

    if search is not None:
        statement = statement.where(col(Product.name).ilike(f"%{search}%"))

    if in_stock is True:
        statement = statement.where(Product.stock_quantity > 0)

    if in_stock is False:
        statement = statement.where(Product.stock_quantity == 0)

    if max_price is not None:
        statement = statement.where(Product.unit_price <= max_price)

    statement = (
        statement.order_by(col(Product.product_id)).offset(offset).limit(limit)
    )

    return list(session.exec(statement).all())


def get_product(session: Session, product_id: int) -> Product | None:
    product = session.get(Product, product_id)
    if product is None or product.is_deleted:
        return None
    return product


def create_product(session: Session, payload: ProductCreate) -> Product:
    product = Product.model_validate(payload)
    session.add(product)
    session.commit()
    session.refresh(product)
    return product


def update_product(
    session: Session, product: Product, payload: ProductUpdate
) -> Product:
    product.sqlmodel_update(payload.model_dump(exclude_unset=True))
    session.add(product)
    session.commit()
    session.refresh(product)
    return product


def delete_product(session: Session, product: Product) -> None:
    product.is_deleted = True
    session.add(product)
    session.commit()


def _build_order_reads(
    session: Session, orders: list[Order]
) -> list[OrderRead]:
    if not orders:
        return []

    order_ids = [o.order_id for o in orders if o.order_id is not None]
    customer_ids = {o.customer_id for o in orders}

    customers = session.exec(
        select(Customer).where(col(Customer.customer_id).in_(customer_ids))
    ).all()
    customer_names = {c.customer_id: c.full_name for c in customers}

    rows = session.exec(
        select(OrderItem, Product.name)
        .join(Product, OrderItem.product_id == Product.product_id)
        .where(col(OrderItem.order_id).in_(order_ids))
        .order_by(col(OrderItem.order_id), col(OrderItem.product_id))
    ).all()

    items_by_order: dict[int, list[OrderItemRead]] = {}
    for item, product_name in rows:
        if item.order_id is None:
            continue
        items_by_order.setdefault(item.order_id, []).append(
            OrderItemRead(
                product_id=item.product_id,
                product_name=product_name,
                quantity=item.quantity,
                unit_price=item.unit_price,
            )
        )

    result: list[OrderRead] = []
    for order in orders:
        assert order.order_id is not None
        order_items = items_by_order.get(order.order_id, [])
        items_total = sum(
            (i.unit_price * i.quantity for i in order_items),
            start=Decimal("0.00"),
        )
        result.append(
            OrderRead(
                order_id=order.order_id,
                customer_id=order.customer_id,
                customer_name=customer_names.get(order.customer_id),
                ordered_at=order.ordered_at,
                status=order.status,  # type: ignore[arg-type]
                rider_id=order.rider_id,
                discount_code=order.discount_code,
                delivery_fee=order.delivery_fee,
                delivered_at=order.delivered_at,
                items=order_items,
                total_amount=items_total + order.delivery_fee,
            )
        )
    return result


def list_orders(
    session: Session,
    *,
    status_filter: OrderStatus | None = None,
    customer_id: int | None = None,
    limit: int = 20,
    offset: int = 0,
) -> list[OrderRead]:
    statement = select(Order).where(col(Order.is_deleted).is_(False))

    if status_filter is not None:
        statement = statement.where(Order.status == status_filter)

    if customer_id is not None:
        statement = statement.where(Order.customer_id == customer_id)

    statement = (
        statement.order_by(col(Order.order_id).desc())
        .offset(offset)
        .limit(limit)
    )
    orders = list(session.exec(statement).all())
    return _build_order_reads(session, orders)


def get_order(session: Session, order_id: int) -> Order | None:
    order = session.get(Order, order_id)
    if order is None or order.is_deleted:
        return None
    return order


def get_order_read(session: Session, order: Order) -> OrderRead:
    return _build_order_reads(session, [order])[0]


def create_order(session: Session, payload: OrderCreate) -> OrderRead:
    customer = session.get(Customer, payload.customer_id)
    if customer is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Customer {payload.customer_id} not found",
        )

    if (
        payload.rider_id is not None
        and session.get(Rider, payload.rider_id) is None
    ):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Rider {payload.rider_id} not found",
        )

    merged_items: dict[int, tuple[int, Decimal | None]] = {}
    for item in payload.items:
        if item.product_id in merged_items:
            prev_qty, prev_price = merged_items[item.product_id]
            merged_items[item.product_id] = (
                prev_qty + item.quantity,
                item.unit_price if item.unit_price is not None else prev_price,
            )
        else:
            merged_items[item.product_id] = (item.quantity, item.unit_price)

    resolved_items: list[tuple[int, int, Decimal]] = []
    for product_id, (qty, override_price) in merged_items.items():
        product = get_product(session, product_id)
        if product is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Product {product_id} not found",
            )
        unit_price = (
            override_price if override_price is not None else product.unit_price
        )
        resolved_items.append((product_id, qty, unit_price))

    now = utc_now()
    delivered_at = (
        now + timedelta(seconds=1) if payload.status == "delivered" else None
    )

    order = Order(
        customer_id=payload.customer_id,
        ordered_at=now,
        status=payload.status,
        rider_id=payload.rider_id,
        discount_code=payload.discount_code,
        delivery_fee=payload.delivery_fee,
        delivered_at=delivered_at,
    )
    session.add(order)
    session.flush()

    for product_id, qty, unit_price in resolved_items:
        session.add(
            OrderItem(
                order_id=order.order_id,
                product_id=product_id,
                quantity=qty,
                unit_price=unit_price,
            )
        )

    session.commit()
    session.refresh(order)
    return get_order_read(session, order)


def update_order(
    session: Session, order: Order, payload: OrderUpdate
) -> OrderRead:
    updates = payload.model_dump(exclude_unset=True)

    if "customer_id" in updates and updates["customer_id"] is not None:
        if session.get(Customer, updates["customer_id"]) is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Customer {updates['customer_id']} not found",
            )

    if "rider_id" in updates and updates["rider_id"] is not None:
        if session.get(Rider, updates["rider_id"]) is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Rider {updates['rider_id']} not found",
            )

    order.sqlmodel_update(updates)

    if order.status == "delivered":
        if order.delivered_at is None or order.delivered_at <= order.ordered_at:
            order.delivered_at = max(
                utc_now(), order.ordered_at + timedelta(seconds=1)
            )
    else:
        order.delivered_at = None

    session.add(order)
    session.commit()
    session.refresh(order)
    return get_order_read(session, order)


def delete_order(session: Session, order: Order) -> None:
    order.is_deleted = True
    session.add(order)
    session.commit()


def list_suppliers(session: Session) -> list[Supplier]:
    return list(
        session.exec(select(Supplier).order_by(col(Supplier.supplier_id))).all()
    )


def list_riders(session: Session, limit: int = 50) -> list[Rider]:
    return list(
        session.exec(
            select(Rider).order_by(col(Rider.rider_id)).limit(limit)
        ).all()
    )


def list_customers(
    session: Session, search: str | None = None, limit: int = 20
) -> list[Customer]:
    statement = select(Customer)
    if search is not None:
        statement = statement.where(
            col(Customer.full_name).ilike(f"%{search}%")
        )
    statement = statement.order_by(col(Customer.customer_id)).limit(limit)
    return list(session.exec(statement).all())
