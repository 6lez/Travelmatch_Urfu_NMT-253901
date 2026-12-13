
from typing import Annotated
from datetime import date
from fastapi import APIRouter, Depends, HTTPException, Path, Query, Request
from sqlalchemy import text
from .audit import record, snapshot
from .enums import Category, TravelStyle
PositiveId = Annotated[int, Path(gt=0, le=2**63 - 1)]
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .database import SessionLocal
from .auth import current_user, require_role
from .models import Destination, Offer, TripOptionItem
from .schemas import (
    DestinationCreate,
    DestinationUpdate,
    DestinationRead,
    OfferCreate,
    OfferUpdate,
    OfferRead
)

router = APIRouter(tags=["CRUD"])


# Подключение к базе данных
def get_db(request: Request):
    db = SessionLocal()
    try:
        if request.method in {"POST", "PATCH", "PUT", "DELETE"}:
            # SQLite writer lock acquired before reads; works across workers.
            db.execute(text("BEGIN IMMEDIATE"))
        yield db
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


# Сохранение данных
def save(db: Session, row, error_message: str):
    try:
        db.flush()
        record(db, type(row).__name__, row.id, db.info.pop("action", "created"),
               before=db.info.pop("before", None), after=snapshot(row))
        db.commit()
        db.refresh(row)
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail=error_message
        )

    return row



def destination_or_404(
    db: Session,
    destination_id: int
):
    row = db.get(Destination, destination_id)

    if row is None:
        raise HTTPException(
            status_code=404,
            detail="Направление не найдено"
        )

    return row



def offer_or_404(db: Session, offer_id: int):
    row = db.get(Offer, offer_id)

    if row is None:
        raise HTTPException(
            status_code=404,
            detail="Предложение не найдено"
        )

    return row


# CRUD ДЛЯ ТАБЛИЦЫ НАПРАВЛЕНИЕ

@router.get(
    "/destinations",
    response_model=list[DestinationRead], dependencies=[Depends(current_user)]
)
def get_destinations(
    db: Session = Depends(get_db),
    q: str | None = Query(default=None, min_length=1, max_length=120),
    is_active: bool | None = None,
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0, le=2**63 - 1),
):
    stmt = select(Destination)
    if q is not None:
        stmt = stmt.where(Destination.name.contains(q.strip(), autoescape=True))
    if is_active is not None:
        stmt = stmt.where(Destination.is_active == is_active)
    return db.scalars(stmt.order_by(Destination.id).offset(offset).limit(limit)).all()


# Получить направление по ID
@router.get(
    "/destinations/{destination_id}",
    response_model=DestinationRead, dependencies=[Depends(current_user)]
)
def get_destination(
    destination_id: PositiveId,
    db: Session = Depends(get_db)
):
    return destination_or_404(db, destination_id)


# Создать направление
@router.post(
    "/destinations",
    response_model=DestinationRead,
    status_code=201, dependencies=[Depends(require_role("TRAVEL_MANAGER"))]
)
def create_destination(
    data: DestinationCreate,
    db: Session = Depends(get_db)
):
    row = Destination(**data.model_dump())

    db.add(row)

    return save(
        db,
        row,
        "Направление с таким названием уже существует"
    )


# Изменить направление
@router.patch(
    "/destinations/{destination_id}",
    response_model=DestinationRead, dependencies=[Depends(require_role("TRAVEL_MANAGER"))]
)
def update_destination(
    destination_id: PositiveId,
    data: DestinationUpdate,
    db: Session = Depends(get_db)
):
    row = destination_or_404(db, destination_id)

    changes = data.model_dump(
        exclude_unset=True,
        exclude_none=True
    )

    db.info.update(action="updated", before=snapshot(row))
    for name, value in changes.items():
        setattr(row, name, value)

    return save(
        db,
        row,
        "Не удалось обновить направление"
    )


# Удалить направление
@router.delete(
    "/destinations/{destination_id}",
    status_code=204, dependencies=[Depends(require_role("TRAVEL_MANAGER"))]
)
def delete_destination(
    destination_id: PositiveId,
    db: Session = Depends(get_db)
):
    row = destination_or_404(db, destination_id)

    try:
        record(db, type(row).__name__, row.id, "deleted", before=snapshot(row))
        db.delete(row)
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Направление используется в других таблицах"
        )


# CRUD ДЛЯ ТАБЛИЦЫ ПРЕДЛОЖЕНИЕ

# Получить все предложения
@router.get(
    "/offers",
    response_model=list[OfferRead], dependencies=[Depends(current_user)]
)
def get_offers(
    db: Session = Depends(get_db),
    destination_id: int | None = Query(default=None, gt=0, le=2**63 - 1),
    category: Category | None = None,
    travel_style: TravelStyle | None = None,
    is_active: bool | None = None,
    q: str | None = Query(default=None, min_length=1, max_length=200),
    participants: int | None = Query(default=None, ge=1, le=100),
    start_date: date | None = None,
    end_date: date | None = None,
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0, le=2**63 - 1),
):
    if start_date and end_date and end_date <= start_date:
        raise HTTPException(422, "Дата окончания должна быть позже даты начала")
    stmt = select(Offer)
    for column, value in ((Offer.destination_id, destination_id), (Offer.category, category),
                          (Offer.is_active, is_active)):
        if value is not None:
            stmt = stmt.where(column == value)
    if travel_style and travel_style != TravelStyle.mixed:
        stmt = stmt.where(Offer.travel_style.in_((travel_style, "mixed")))
    if q is not None:
        stmt = stmt.where(Offer.title.contains(q.strip(), autoescape=True))
    if participants is not None:
        stmt = stmt.where(Offer.capacity >= participants)
    if start_date:
        stmt = stmt.where(Offer.available_from <= start_date)
    if end_date:
        stmt = stmt.where(Offer.available_to >= end_date)
    return db.scalars(stmt.order_by(Offer.id).offset(offset).limit(limit)).all()


# Получить предложение по ID
@router.get(
    "/offers/{offer_id}",
    response_model=OfferRead, dependencies=[Depends(current_user)]
)
def get_offer(
    offer_id: PositiveId,
    db: Session = Depends(get_db)
):
    return offer_or_404(db, offer_id)


# Создать предложение
@router.post(
    "/offers",
    response_model=OfferRead,
    status_code=201, dependencies=[Depends(require_role("TRAVEL_MANAGER"))]
)
def create_offer(
    data: OfferCreate,
    db: Session = Depends(get_db)
):
    destination_or_404(db, data.destination_id)

    row = Offer(**data.model_dump())

    db.add(row)

    return save(
        db,
        row,
        "Не удалось создать предложение"
    )


# Изменить предложение
@router.patch(
    "/offers/{offer_id}",
    response_model=OfferRead, dependencies=[Depends(require_role("TRAVEL_MANAGER"))]
)
def update_offer(
    offer_id: PositiveId,
    data: OfferUpdate,
    db: Session = Depends(get_db)
):
    row = offer_or_404(db, offer_id)

    changes = data.model_dump(
        exclude_unset=True,
        exclude_none=True
    )

    structural = {"destination_id", "category", "price_unit"}
    if any(key in changes and changes[key] != getattr(row, key) for key in structural):
        if db.scalar(select(TripOptionItem.id).where(TripOptionItem.offer_id == offer_id).limit(1)):
            raise HTTPException(409, "Нельзя менять категорию, направление или единицу расчёта предложения в сохранённом варианте")
    if "destination_id" in changes:
        destination_or_404(
            db,
            changes["destination_id"]
        )

    start = changes.get(
        "available_from",
        row.available_from
    )

    end = changes.get(
        "available_to",
        row.available_to
    )

    if end < start:
        raise HTTPException(
            status_code=422,
            detail="Дата окончания доступности раньше начала"
        )

    db.info.update(action="updated", before=snapshot(row))
    for name, value in changes.items():
        setattr(row, name, value)

    return save(
        db,
        row,
        "Не удалось обновить предложение"
    )


# Удалить предложение
@router.delete(
    "/offers/{offer_id}",
    status_code=204, dependencies=[Depends(require_role("TRAVEL_MANAGER"))]
)
def delete_offer(
    offer_id: PositiveId,
    db: Session = Depends(get_db)
):
    row = offer_or_404(db, offer_id)

    try:
        record(db, type(row).__name__, row.id, "deleted", before=snapshot(row))
        db.delete(row)
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Предложение используется в вариантах поездки"
        )
