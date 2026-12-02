from typing import Annotated

from fastapi import APIRouter, Query

from .. import crud
from ..dependencies import SessionDep
from ..models import Customer, Rider, Supplier

router = APIRouter(tags=["lookups"])


@router.get("/suppliers")
def list_suppliers(session: SessionDep) -> list[Supplier]:
    return crud.list_suppliers(session)


@router.get("/riders")
def list_riders(
    session: SessionDep,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
) -> list[Rider]:
    return crud.list_riders(session, limit=limit)


@router.get("/customers")
def list_customers(
    session: SessionDep,
    search: str | None = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
) -> list[Customer]:
    return crud.list_customers(session, search=search, limit=limit)
