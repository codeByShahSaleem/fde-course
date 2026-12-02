from typing import Any

from fastapi import APIRouter, Response, status

from .. import crud
from ..dependencies import CategoryDep, SessionDep
from ..models import CategoryCreate, CategoryRead, CategoryUpdate

router = APIRouter(prefix="/categories", tags=["categories"])


@router.get("", response_model=list[CategoryRead])
def list_categories(
    session: SessionDep, search: str | None = None
) -> Any:
    return crud.list_categories(session, search=search)


@router.get("/{category_id}", response_model=CategoryRead)
def get_category(category: CategoryDep) -> Any:
    return category


@router.post(
    "", response_model=CategoryRead, status_code=status.HTTP_201_CREATED
)
def create_category(payload: CategoryCreate, session: SessionDep) -> Any:
    return crud.create_category(session, payload)


@router.patch("/{category_id}", response_model=CategoryRead)
def update_category(
    category: CategoryDep, payload: CategoryUpdate, session: SessionDep
) -> Any:
    return crud.update_category(session, category, payload)


@router.delete("/{category_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_category(category: CategoryDep, session: SessionDep) -> Response:
    crud.delete_category(session, category)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
