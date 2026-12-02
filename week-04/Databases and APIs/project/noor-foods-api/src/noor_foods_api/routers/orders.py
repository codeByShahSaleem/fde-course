from typing import Annotated, Any

from fastapi import APIRouter, Query, Response, status

from .. import crud
from ..dependencies import OrderDep, SessionDep
from ..models import OrderCreate, OrderRead, OrderStatus, OrderUpdate

router = APIRouter(prefix="/orders", tags=["orders"])


@router.get("", response_model=list[OrderRead])
def list_orders(
    session: SessionDep,
    status_filter: Annotated[OrderStatus | None, Query(alias="status")] = None,
    customer_id: int | None = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> Any:
    return crud.list_orders(
        session,
        status_filter=status_filter,
        customer_id=customer_id,
        limit=limit,
        offset=offset,
    )


@router.get("/{order_id}", response_model=OrderRead)
def get_order(order: OrderDep, session: SessionDep) -> Any:
    return crud.get_order_read(session, order)


@router.post("", response_model=OrderRead, status_code=status.HTTP_201_CREATED)
def create_order(payload: OrderCreate, session: SessionDep) -> Any:
    return crud.create_order(session, payload)


@router.patch("/{order_id}", response_model=OrderRead)
def update_order(
    order: OrderDep, payload: OrderUpdate, session: SessionDep
) -> Any:
    return crud.update_order(session, order, payload)


@router.delete("/{order_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_order(order: OrderDep, session: SessionDep) -> Response:
    crud.delete_order(session, order)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
