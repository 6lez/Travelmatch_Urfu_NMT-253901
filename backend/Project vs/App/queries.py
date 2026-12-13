from datetime import date, datetime
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Path, Query
from pydantic import Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from .crud import get_db
from .auth import current_user, require_role
from .models import HistoryEvent, TripOption, TripRequest, User
from .schemas import DTO
from .trips import CATEGORIES, TripRequestRead, request_or_404, serialize_option

router = APIRouter(tags=["Поиск, история и сравнение"])
PositiveId = Annotated[int, Path(gt=0, le=2**63 - 1)]


class HistoryRead(DTO):
    id: int
    entity: str
    entity_id: int
    request_id: int | None
    action: str
    before: dict | None
    after: dict | None
    created_at: datetime


@router.get("/trip-requests", response_model=list[TripRequestRead], dependencies=[Depends(current_user)])
def search_requests(
    db: Session = Depends(get_db),
    user: User = Depends(current_user),
    destination_id: int | None = Query(default=None, gt=0, le=2**63 - 1),
    travel_style: Literal["active", "relaxed", "mixed"] | None = None,
    start_date: date | None = None,
    end_date: date | None = None,
    max_budget_cents: int | None = Query(default=None, ge=0, le=2**63 - 1),
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0, le=2**63 - 1),
):
    if start_date and end_date and end_date <= start_date:
        raise HTTPException(422, "Дата окончания должна быть позже даты начала")
    stmt = select(TripRequest)
    if user.role == "EMPLOYEE":
        stmt = stmt.where(TripRequest.owner_id == user.id)
    if destination_id is not None:
        stmt = stmt.where(TripRequest.destination_id == destination_id)
    if travel_style is not None:
        stmt = stmt.where(TripRequest.travel_style == travel_style)
    if start_date:
        stmt = stmt.where(TripRequest.start_date >= start_date)
    if end_date:
        stmt = stmt.where(TripRequest.end_date <= end_date)
    if max_budget_cents is not None:
        stmt = stmt.where(TripRequest.max_budget_cents <= max_budget_cents)
    return db.scalars(stmt.order_by(TripRequest.id.desc()).offset(offset).limit(limit)).all()


@router.get("/history", response_model=list[HistoryRead], dependencies=[Depends(require_role("MANAGER", "TRAVEL_MANAGER"))])
def history(
    db: Session = Depends(get_db),
    entity: Literal["Destination", "Offer", "TripRequest", "TripApplication"] | None = None,
    entity_id: int | None = Query(default=None, gt=0, le=2**63 - 1),
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0, le=2**63 - 1),
):
    stmt = select(HistoryEvent)
    if entity:
        stmt = stmt.where(HistoryEvent.entity == entity)
    if entity_id is not None:
        stmt = stmt.where(HistoryEvent.entity_id == entity_id)
    return db.scalars(stmt.order_by(HistoryEvent.id.desc()).offset(offset).limit(limit)).all()


@router.get("/trip-requests/{request_id}/history", response_model=list[HistoryRead], dependencies=[Depends(current_user)])
def request_history(
    request_id: PositiveId,
    db: Session = Depends(get_db),
    user: User = Depends(current_user),
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0, le=2**63 - 1),
):
    request_or_404(db, request_id, user)
    return db.scalars(select(HistoryEvent).where(HistoryEvent.request_id == request_id)
                      .order_by(HistoryEvent.id.desc()).offset(offset).limit(limit)).all()


@router.get("/trip-requests/{request_id}/comparison", dependencies=[Depends(current_user)])
def comparison(
    request_id: PositiveId,
    db: Session = Depends(get_db),
    user: User = Depends(current_user),
    option_ids: Annotated[list[Annotated[int, Field(gt=0, le=2**63 - 1)]] | None,
                          Query(max_length=5)] = None,
):
    request = request_or_404(db, request_id, user)
    stmt = select(TripOption).where(TripOption.request_id == request_id)
    if option_ids is not None:
        if len(option_ids) != len(set(option_ids)):
            raise HTTPException(422, "Варианты для сравнения не должны повторяться")
        selected = db.scalars(select(TripOption).where(TripOption.id.in_(option_ids))).all()
        if len(selected) != len(option_ids):
            raise HTTPException(404, "Вариант поездки не найден")
        if any(option.request_id != request_id for option in selected):
            raise HTTPException(422, "Сравнивать можно только варианты одного запроса")
        stmt = stmt.where(TripOption.id.in_(option_ids))
    options = db.scalars(stmt.order_by(TripOption.total_price_cents, TripOption.id).limit(5)).all()
    rows = []
    for option in options:
        serialized = serialize_option(db, option)
        components = {category: {"subtotal_cents": 0, "items": []} for category in CATEGORIES}
        for item in serialized.items:
            components[item.category]["subtotal_cents"] += item.subtotal_cents
            components[item.category]["items"].append(item.model_dump())
        rows.append({"option_id": option.id, "total_price_cents": option.total_price_cents,
                     "per_person_price_cents": (option.total_price_cents + request.participants - 1) // request.participants,
                     "components": components})
    prices = [row["total_price_cents"] for row in rows]
    return {
        "request_id": request_id, "currency": "RUB", "participants": request.participants,
        "nights": (request.end_date - request.start_date).days,
        "days": (request.end_date - request.start_date).days + 1,
        "categories": CATEGORIES, "options": rows,
        "summary": {"count": len(rows), "min_price_cents": min(prices) if prices else None,
                    "max_price_cents": max(prices) if prices else None,
                    "spread_cents": max(prices) - min(prices) if prices else 0},
    }
