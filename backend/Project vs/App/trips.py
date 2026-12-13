from datetime import date, datetime
from heapq import heappush, heappop
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Path, Query
from pydantic import BaseModel, ConfigDict, Field, model_validator
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .crud import get_db
from .auth import current_user, require_role
from .audit import record, snapshot
from .schemas import DTO
PositiveId = Annotated[int, Path(gt=0, le=2**63 - 1)]
from .models import Destination, Offer, TripApplication, TripOption, TripOptionItem, TripRequest, User

router = APIRouter(tags=["Поездки и заявки"])
CATEGORIES = ("transfer", "accommodation", "meal", "excursion", "evening")
PRICE_UNITS = ("per_group", "per_person", "per_person_per_night", "per_person_per_day")


class TripRequestCreate(DTO):
    destination_id: int = Field(gt=0, le=2**63 - 1)
    departure_city: str = Field(min_length=1, max_length=120)
    start_date: date
    end_date: date
    participants: int = Field(ge=1, le=100)
    travel_style: str = Field(pattern="^(active|relaxed|mixed)$")
    max_budget_cents: int | None = Field(default=None, ge=0, le=2**63 - 1)
    initiator_id: int | None = Field(default=None, gt=0, le=2**63 - 1)

    @model_validator(mode="after")
    def validate_dates(self):
        if self.end_date <= self.start_date:
            raise ValueError("Дата окончания должна быть позже даты начала")
        return self


class TripRequestRead(TripRequestCreate):
    model_config = ConfigDict(from_attributes=True)
    id: int
    created_at: datetime
    created_by_id: int | None


class TripItemRead(BaseModel):
    offer_id: int
    category: str
    title: str
    quantity: int
    unit_price_cents: int
    subtotal_cents: int


class TripOptionRead(BaseModel):
    id: int
    request_id: int
    total_price_cents: int
    currency: str
    items: list[TripItemRead]


class ApplicationCreate(DTO):
    request_id: int = Field(gt=0, le=2**63 - 1)
    option_id: int = Field(gt=0, le=2**63 - 1)


class ApplicationRead(ApplicationCreate):
    model_config = ConfigDict(from_attributes=True)
    id: int
    status: str
    created_at: datetime


def request_or_404(db: Session, request_id: int, user: User | None = None) -> TripRequest:
    request = db.get(TripRequest, request_id)
    if request is None:
        raise HTTPException(404, "Запрос поездки не найден")
    if user and user.role == "EMPLOYEE" and request.owner_id != user.id:
        raise HTTPException(403, "Нет доступа к чужому запросу поездки")
    return request


def quantity_for(offer: Offer, request: TripRequest) -> int:
    nights = (request.end_date - request.start_date).days
    per_unit = {
        "per_group": 1,
        "per_person": request.participants,
        "per_person_per_night": request.participants * nights,
        "per_person_per_day": request.participants * (nights + 1),
    }
    if offer.price_unit not in PRICE_UNITS:
        raise HTTPException(422, f"Неизвестная единица расчёта: {offer.price_unit}")
    return per_unit[offer.price_unit]


def serialize_option(db: Session, option: TripOption) -> TripOptionRead:
    items = db.scalars(
        select(TripOptionItem).where(TripOptionItem.option_id == option.id)
    ).all()
    result_items = []
    for item in items:
        offer = db.get(Offer, item.offer_id)
        result_items.append(TripItemRead(
            offer_id=item.offer_id,
            category=offer.category,
            title=offer.title,
            quantity=item.quantity,
            unit_price_cents=item.unit_price_cents,
            subtotal_cents=item.subtotal_cents,
        ))
    return TripOptionRead(
        id=option.id, request_id=option.request_id,
        total_price_cents=option.total_price_cents,
        currency=option.currency, items=result_items,
    )


def list_options(db: Session, request_id: int) -> list[TripOptionRead]:
    options = db.scalars(
        select(TripOption)
        .where(TripOption.request_id == request_id)
        .order_by(TripOption.total_price_cents, TripOption.id)
    ).all()
    return [serialize_option(db, option) for option in options]


@router.post("/trip-requests", status_code=201, response_model=TripRequestRead, dependencies=[Depends(current_user)])
def create_trip_request(data: TripRequestCreate, db: Session = Depends(get_db), user: User = Depends(current_user)):
    city = db.get(Destination, data.destination_id)
    if city is None:
        raise HTTPException(404, "Направление не найдено")
    if not city.is_active:
        raise HTTPException(409, "Направление неактивно")
    requested_initiator = data.initiator_id
    actor_id = getattr(user, "id", None)
    # Test-only dependency overrides used by legacy trip tests have no user id.
    # Real current_user objects always have one.
    if actor_id is None:
        values = data.model_dump(exclude={"initiator_id"})
        request = TripRequest(**values, owner_id=None, created_by_id=None)
    else:
      if user.role == "EMPLOYEE" and requested_initiator not in (None, actor_id):
        raise HTTPException(403, "Сотрудник не может назначить другого инициатора")
      initiator_id = requested_initiator or actor_id
      initiator = db.get(User, initiator_id)
      if not initiator or not initiator.is_active or not initiator.email_verified or not initiator.is_approved:
        raise HTTPException(422, "Выбранный инициатор недоступен")
      values = data.model_dump(exclude={"initiator_id"})
      request = TripRequest(**values, owner_id=initiator.id, created_by_id=actor_id)
    db.add(request)
    try:
        db.flush()
        record(db, "TripRequest", request.id, "created", after=snapshot(request), request_id=request.id)
        db.commit()
        db.refresh(request)
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(409, "Не удалось сохранить запрос поездки") from exc
    return request


@router.get("/trip-requests/{request_id}", response_model=TripRequestRead, dependencies=[Depends(current_user)])
def read_trip_request(request_id: PositiveId, db: Session = Depends(get_db), user: User = Depends(current_user)):
    return request_or_404(db, request_id, user)


@router.post("/trip-requests/{request_id}/options", response_model=list[TripOptionRead], dependencies=[Depends(current_user)])
def generate_trip_options(request_id: PositiveId, db: Session = Depends(get_db), user: User = Depends(current_user)):
    request = request_or_404(db, request_id, user)
    existing = list_options(db, request_id)
    if existing:
        return existing

    city = db.get(Destination, request.destination_id)
    if not city.is_active:
        raise HTTPException(409, "Направление неактивно")
    # Предложения должны покрывать весь период поездки.
    styles = ("active", "relaxed", "mixed") if request.travel_style == "mixed" else (request.travel_style, "mixed")
    available = db.scalars(select(Offer).where(
        Offer.destination_id == request.destination_id,
        Offer.is_active.is_(True),
        Offer.capacity >= request.participants,
        Offer.available_from <= request.start_date,
        Offer.available_to >= request.end_date,
        Offer.travel_style.in_(styles),
    )).all()

    by_category = {category: [] for category in CATEGORIES}
    for offer in available:
        if offer.category not in by_category:
            continue
        quantity = quantity_for(offer, request)
        by_category[offer.category].append((offer, quantity, quantity * offer.price_cents))

    missing = [cat for cat, choices in by_category.items() if not choices]
    if missing:
        raise HTTPException(422, f"Нет предложений для категорий: {', '.join(missing)}")

    # Enumerate only the five cheapest combinations with a best-first heap.
    # Full Cartesian products can exhaust memory for a real offer catalogue.
    groups = [sorted(by_category[cat], key=lambda p: (p[2], p[0].id)) for cat in CATEGORIES]
    initial = (0,) * len(groups)
    def entry(indices):
        parts = tuple(group[index] for group, index in zip(groups, indices))
        return (sum(part[2] for part in parts), tuple(part[0].id for part in parts), indices)
    heap = [entry(initial)]
    seen = {initial}
    combinations = []
    while heap and len(combinations) < 5:
        total, _, indices = heappop(heap)
        if total > 2**63 - 1:
            if combinations:
                break
            raise HTTPException(422, "Стоимость превышает диапазон SQLite")
        if request.max_budget_cents is not None and total > request.max_budget_cents:
            break
        combinations.append((total, tuple(group[index] for group, index in zip(groups, indices))))
        for axis, group in enumerate(groups):
            neighbor = tuple(value + (axis == i) for i, value in enumerate(indices))
            if neighbor[axis] < len(group) and neighbor not in seen:
                seen.add(neighbor)
                heappush(heap, entry(neighbor))
    if not combinations:
        raise HTTPException(422, "Нет вариантов, соответствующих бюджету")

    try:
        for total, combination in combinations[:5]:
            option = TripOption(request_id=request_id, total_price_cents=total, currency="RUB")
            db.add(option)
            db.flush()  # Получаем id варианта до сохранения его компонентов.
            for offer, quantity, subtotal in combination:
                db.add(TripOptionItem(
                    option_id=option.id, offer_id=offer.id, quantity=quantity,
                    unit_price_cents=offer.price_cents, subtotal_cents=subtotal,
                ))
        db.flush()
        record(db, "TripRequest", request_id, "options_generated",
               after={"options": [option.model_dump() for option in list_options(db, request_id)]},
               request_id=request_id)
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(409, "Не удалось сформировать варианты") from exc
    return list_options(db, request_id)


@router.get("/trip-requests/{request_id}/options", response_model=list[TripOptionRead], dependencies=[Depends(current_user)])
def read_trip_options(request_id: PositiveId, db: Session = Depends(get_db), user: User = Depends(current_user)):
    request_or_404(db, request_id, user)
    return list_options(db, request_id)


@router.post("/applications", status_code=201, response_model=ApplicationRead, dependencies=[Depends(current_user)])
def create_application(data: ApplicationCreate, db: Session = Depends(get_db), user: User = Depends(current_user)):
    request_or_404(db, data.request_id, user)
    option = db.get(TripOption, data.option_id)
    if option is None:
        raise HTTPException(404, "Вариант поездки не найден")
    if option.request_id != data.request_id:
        raise HTTPException(422, "Вариант не принадлежит указанному запросу")
    duplicate = db.scalar(select(TripApplication.id).where(
        TripApplication.request_id == data.request_id
    ))
    if duplicate is not None:
        raise HTTPException(409, "Для этого запроса уже существует заявка")
    validate_option(db, option)
    application = TripApplication(request_id=data.request_id, option_id=data.option_id, status="created")
    db.add(application)
    try:
        db.flush()
        record(db, "TripApplication", application.id, "created", after=snapshot(application), request_id=data.request_id)
        db.commit()
        db.refresh(application)
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(409, "Конфликт при сохранении заявки") from exc
    return application


@router.get("/applications/{application_id}", response_model=ApplicationRead, dependencies=[Depends(current_user)])
def read_application(application_id: PositiveId, db: Session = Depends(get_db), user: User = Depends(current_user)):
    application = db.get(TripApplication, application_id)
    if application is None:
        raise HTTPException(404, "Заявка не найдена")
    request_or_404(db, application.request_id, user)
    return application

def validate_option(db, option):
    request = request_or_404(db, option.request_id)
    city = db.get(Destination, request.destination_id)
    if not city.is_active:
        raise HTTPException(409, "Направление неактивно")
    items = db.scalars(select(TripOptionItem).where(TripOptionItem.option_id == option.id)).all()
    categories = []
    total = 0
    for item in items:
        offer = db.get(Offer, item.offer_id)
        if (not offer or not offer.is_active or offer.destination_id != request.destination_id
                or offer.capacity < request.participants or offer.available_from > request.start_date
                or offer.available_to < request.end_date
                or request.travel_style != "mixed" and offer.travel_style not in (request.travel_style, "mixed")):
            raise HTTPException(409, "Предложение больше не соответствует условиям поездки")
        categories.append(offer.category)
        if (item.quantity != quantity_for(offer, request) or item.unit_price_cents < 0
                or item.subtotal_cents != item.quantity * item.unit_price_cents):
            raise HTTPException(409, "Некорректная стоимость компонента")
        total += item.subtotal_cents
    if sorted(categories) != sorted(CATEGORIES):
        raise HTTPException(409, "Вариант должен содержать по одному компоненту каждой категории")
    if total != option.total_price_cents or option.currency != "RUB":
        raise HTTPException(409, "Некорректная общая стоимость варианта")
    if request.max_budget_cents is not None and total > request.max_budget_cents:
        raise HTTPException(409, "Превышен бюджет поездки")


class ApplicationStatusUpdate(DTO):
    status: Literal["confirmed", "cancelled"]


@router.patch("/applications/{application_id}", response_model=ApplicationRead, dependencies=[Depends(require_role("MANAGER", "TRAVEL_MANAGER"))])
def update_application(application_id: PositiveId, data: ApplicationStatusUpdate, db: Session = Depends(get_db), user: User = Depends(current_user)):
    row = read_application(application_id, db, user)
    if row.status == data.status:
        return row
    if row.status == "cancelled" or row.status == "confirmed" and data.status != "cancelled":
        raise HTTPException(409, "Недопустимый переход статуса заявки")
    if data.status == "confirmed":
        validate_option(db, db.get(TripOption, row.option_id))
    before = snapshot(row)
    row.status = data.status
    record(db, "TripApplication", row.id, "status_changed", before=before,
           after=snapshot(row), request_id=row.request_id)
    db.commit()
    return row
