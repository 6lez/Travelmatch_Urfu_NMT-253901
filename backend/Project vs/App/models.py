from datetime import date, datetime, timezone

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    Integer,
    JSON,
    String,
    UniqueConstraint,
    text,
)

from sqlalchemy.orm import (
    Mapped,
    mapped_column,
    relationship,
)

from .database import Base


def utc_now_naive() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


# 1. Направление

class Destination(Base):
    __tablename__ = "Направление"

    __table_args__ = (
        CheckConstraint("Активность IN (0, 1)"),
    )

    id: Mapped[int] = mapped_column(
        "id_направления", Integer, primary_key=True
    )

    name: Mapped[str] = mapped_column(
        "Название", String(120),
        nullable=False, unique=True
    )

    is_active: Mapped[bool] = mapped_column(
        "Активность", Boolean,
        nullable=False, default=True,
        server_default=text("1")
    )

    offers: Mapped[list["Offer"]] = relationship(
        back_populates="destination"
    )


# 2. Запрос поездки

class TripRequest(Base):
    __tablename__ = "Запроспоездки"

    __table_args__ = (
        CheckConstraint("Дата_окончания > Дата_начала"),
        CheckConstraint(
            "Количество_участников BETWEEN 1 AND 100"
        ),
        CheckConstraint(
            "Максимальный_бюджет IS NULL "
            "OR Максимальный_бюджет >= 0"
        ),
        CheckConstraint(
            "Формат_отдыха IN ('active','relaxed','mixed')"
        ),
    )

    id: Mapped[int] = mapped_column(
        "id_запроса", Integer, primary_key=True
    )

    departure_city: Mapped[str] = mapped_column(
        "Город_отправления", String(120),
        nullable=False
    )

    start_date: Mapped[date] = mapped_column(
        "Дата_начала", Date, nullable=False
    )

    end_date: Mapped[date] = mapped_column(
        "Дата_окончания", Date, nullable=False
    )

    participants: Mapped[int] = mapped_column(
        "Количество_участников", Integer,
        nullable=False
    )

    travel_style: Mapped[str] = mapped_column(
        "Формат_отдыха", String(30),
        nullable=False
    )

    max_budget_cents: Mapped[int | None] = mapped_column(
        "Максимальный_бюджет", Integer,
        nullable=True
    )

    created_at: Mapped[datetime] = mapped_column(
        "Дата_создания", DateTime,
        nullable=False,
        default=utc_now_naive,
        server_default=text("CURRENT_TIMESTAMP")
    )

    destination_id: Mapped[int] = mapped_column(
        "id_направления",
        ForeignKey("Направление.id_направления"),
        nullable=False
    )

    owner_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    created_by_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True
    )

    options: Mapped[list["TripOption"]] = relationship(
        back_populates="request"
    )

    owner: Mapped["User | None"] = relationship(foreign_keys=[owner_id])

    @property
    def initiator_id(self) -> int | None:
        """Compatibility name for the employee on whose behalf the trip exists."""
        return self.owner_id


# 3. Предложение

class Offer(Base):
    __tablename__ = "Предложение"

    __table_args__ = (
        CheckConstraint("Стоимость >= 0"),
        CheckConstraint("Вместимость > 0"),
        CheckConstraint(
            "Дата_конца_бронирования >= "
            "Дата_начала_бронирования"
        ),
        CheckConstraint("Активность IN (0, 1)"),
        CheckConstraint(
            "Категория IN "
            "('transfer','accommodation','meal',"
            "'excursion','evening')"
        ),
        CheckConstraint(
            "Единица_расчета IN "
            "('per_group','per_person',"
            "'per_person_per_night','per_person_per_day')"
        ),
        CheckConstraint(
            "Формат_отдыха IN ('active','relaxed','mixed')"
        ),
        Index(
            "idx_предложение_направление_категория",
            "id_направления", "Категория", "Активность"
        ),
    )

    id: Mapped[int] = mapped_column(
        "id_предложения", Integer,
        primary_key=True
    )

    category: Mapped[str] = mapped_column(
        "Категория", String(30), nullable=False
    )

    title: Mapped[str] = mapped_column(
        "Название", String(200), nullable=False
    )

    price_cents: Mapped[int] = mapped_column(
        "Стоимость", Integer, nullable=False
    )

    price_unit: Mapped[str] = mapped_column(
        "Единица_расчета", String(30), nullable=False
    )

    capacity: Mapped[int] = mapped_column(
        "Вместимость", Integer, nullable=False
    )

    travel_style: Mapped[str] = mapped_column(
        "Формат_отдыха", String(30), nullable=False
    )

    available_from: Mapped[date] = mapped_column(
        "Дата_начала_бронирования",
        Date, nullable=False
    )

    available_to: Mapped[date] = mapped_column(
        "Дата_конца_бронирования",
        Date, nullable=False
    )

    is_active: Mapped[bool] = mapped_column(
        "Активность", Boolean,
        nullable=False, default=True,
        server_default=text("1")
    )

    destination_id: Mapped[int] = mapped_column(
        "id_направления",
        ForeignKey("Направление.id_направления"),
        nullable=False
    )

    destination: Mapped[Destination] = relationship(
        back_populates="offers"
    )


# 4. Варианты поездки

class TripOption(Base):
    __tablename__ = "Вариантыпоездки"

    __table_args__ = (
        UniqueConstraint("id_варианта", "id_запроса"),
        CheckConstraint("Общая_стоимость >= 0"),
        CheckConstraint("Валюта = 'RUB'"),
        Index("idx_варианты_запрос", "id_запроса"),
    )

    id: Mapped[int] = mapped_column(
        "id_варианта", Integer, primary_key=True
    )

    total_price_cents: Mapped[int] = mapped_column(
        "Общая_стоимость", Integer, nullable=False
    )

    currency: Mapped[str] = mapped_column(
        "Валюта", String(3),
        nullable=False, default="RUB",
        server_default=text("'RUB'")
    )

    request_id: Mapped[int] = mapped_column(
        "id_запроса",
        ForeignKey("Запроспоездки.id_запроса"),
        nullable=False
    )

    request: Mapped[TripRequest] = relationship(
        back_populates="options"
    )

    items: Mapped[list["TripOptionItem"]] = relationship(
        back_populates="option"
    )


# 5. Состав варианта

class TripOptionItem(Base):
    __tablename__ = "Составварианта"

    __table_args__ = (
        CheckConstraint("Количество > 0"),
        CheckConstraint("Цена_за_единицу >= 0"),
        CheckConstraint(
            "Стоимость = Количество * Цена_за_единицу"
        ),
        Index("idx_состав_вариант", "id_варианта"),
    )

    id: Mapped[int] = mapped_column(
        "id_компонента", Integer, primary_key=True
    )

    quantity: Mapped[int] = mapped_column(
        "Количество", Integer, nullable=False
    )

    unit_price_cents: Mapped[int] = mapped_column(
        "Цена_за_единицу", Integer, nullable=False
    )

    subtotal_cents: Mapped[int] = mapped_column(
        "Стоимость", Integer, nullable=False
    )

    option_id: Mapped[int] = mapped_column(
        "id_варианта",
        ForeignKey("Вариантыпоездки.id_варианта"),
        nullable=False
    )

    offer_id: Mapped[int] = mapped_column(
        "id_предложения",
        ForeignKey("Предложение.id_предложения"),
        nullable=False
    )

    option: Mapped[TripOption] = relationship(
        back_populates="items"
    )

    offer: Mapped[Offer] = relationship()


# 6. Заявка

class TripApplication(Base):
    __tablename__ = "Заявка"

    __table_args__ = (
        ForeignKeyConstraint(
            ["id_варианта", "id_запроса"],
            [
                "Вариантыпоездки.id_варианта",
                "Вариантыпоездки.id_запроса"
            ],
        ),
        CheckConstraint(
            "Статус IN ('created','confirmed','cancelled')"
        ),
    )

    id: Mapped[int] = mapped_column(
        "id_заявки", Integer, primary_key=True
    )

    status: Mapped[str] = mapped_column(
        "Статус", String(30),
        nullable=False, default="created",
        server_default=text("'created'")
    )

    created_at: Mapped[datetime] = mapped_column(
        "Дата_создания", DateTime,
        nullable=False,
        default=utc_now_naive,
        server_default=text("CURRENT_TIMESTAMP")
    )

    request_id: Mapped[int] = mapped_column(
        "id_запроса",
        ForeignKey("Запроспоездки.id_запроса"),
        nullable=False, unique=True
    )

    option_id: Mapped[int] = mapped_column(
        "id_варианта", Integer,
        nullable=False, unique=True
    )


class HistoryEvent(Base):
    __tablename__ = "history_events"
    __table_args__ = (Index("idx_history_entity", "entity", "entity_id", "id"),
                     Index("idx_history_request", "request_id", "id"))
    id: Mapped[int] = mapped_column(primary_key=True)
    entity: Mapped[str] = mapped_column(String(40))
    entity_id: Mapped[int] = mapped_column(Integer)
    request_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    action: Mapped[str] = mapped_column(String(40))
    before: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    after: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utc_now_naive)


# Authentication tables are additive and do not alter the established travel schema.
class User(Base):
    __tablename__ = "users"
    __table_args__ = (CheckConstraint("role IN ('EMPLOYEE','MANAGER','TRAVEL_MANAGER','ADMIN')"),)
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    email: Mapped[str] = mapped_column(String(320), nullable=False, unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(512), nullable=False)
    first_name: Mapped[str] = mapped_column(String(100), nullable=False)
    last_name: Mapped[str] = mapped_column(String(100), nullable=False)
    middle_name: Mapped[str | None] = mapped_column(String(100), nullable=True)
    department: Mapped[str | None] = mapped_column(String(150), nullable=True)
    position: Mapped[str | None] = mapped_column(String(150), nullable=True)
    role: Mapped[str] = mapped_column(String(30), nullable=False, default="EMPLOYEE", server_default=text("'EMPLOYEE'"))
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True, server_default=text("1"))
    email_verified: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default=text("0"))
    is_approved: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, server_default=text("0"))
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=utc_now_naive, server_default=text("CURRENT_TIMESTAMP"))
    updated_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=utc_now_naive, onupdate=utc_now_naive, server_default=text("CURRENT_TIMESTAMP"))
    refresh_sessions: Mapped[list["RefreshSession"]] = relationship(back_populates="user", cascade="all, delete-orphan")


class RefreshSession(Base):
    __tablename__ = "refresh_sessions"
    __table_args__ = (Index("idx_refresh_sessions_token_hash", "token_hash", unique=True),)
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    token_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=utc_now_naive, server_default=text("CURRENT_TIMESTAMP"))
    user: Mapped[User] = relationship(back_populates="refresh_sessions")


class OneTimeToken(Base):
    __tablename__ = "one_time_tokens"
    __table_args__ = (CheckConstraint("purpose IN ('verify_email','reset_password')"), Index("idx_one_time_tokens_hash", "token_hash", unique=True))
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    purpose: Mapped[str] = mapped_column(String(30), nullable=False)
    token_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    used_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, nullable=False, default=utc_now_naive, server_default=text("CURRENT_TIMESTAMP"))

class Notification(Base):
    __tablename__="notifications"
    id: Mapped[int]=mapped_column(Integer,primary_key=True); user_id: Mapped[int]=mapped_column(ForeignKey("users.id",ondelete="CASCADE"),index=True)
    title: Mapped[str]=mapped_column(String(160)); message: Mapped[str]=mapped_column(String(1000)); type: Mapped[str]=mapped_column(String(40))
    link: Mapped[str|None]=mapped_column(String(300),nullable=True); request_id: Mapped[int|None]=mapped_column(Integer,nullable=True); option_id: Mapped[int|None]=mapped_column(Integer,nullable=True)
    created_at: Mapped[datetime]=mapped_column(DateTime,default=utc_now_naive); read_at: Mapped[datetime|None]=mapped_column(DateTime,nullable=True)
class Collection(Base):
    __tablename__="collections"; __table_args__=(UniqueConstraint("user_id","name"),)
    id: Mapped[int]=mapped_column(Integer,primary_key=True); user_id: Mapped[int]=mapped_column(ForeignKey("users.id",ondelete="CASCADE"),index=True); name: Mapped[str]=mapped_column(String(120)); note: Mapped[str|None]=mapped_column(String(1000),nullable=True)
    created_at: Mapped[datetime]=mapped_column(DateTime,default=utc_now_naive); updated_at: Mapped[datetime]=mapped_column(DateTime,default=utc_now_naive,onupdate=utc_now_naive)
class CollectionItem(Base):
    __tablename__="collection_items"; __table_args__=(UniqueConstraint("collection_id","option_id"),)
    id: Mapped[int]=mapped_column(Integer,primary_key=True); collection_id: Mapped[int]=mapped_column(ForeignKey("collections.id",ondelete="CASCADE")); option_id: Mapped[int]=mapped_column(ForeignKey("Вариантыпоездки.id_варианта",ondelete="CASCADE"))
class SavedVariant(Base):
    __tablename__="saved_variants"; __table_args__=(UniqueConstraint("user_id","option_id"),)
    id: Mapped[int]=mapped_column(Integer,primary_key=True); user_id: Mapped[int]=mapped_column(ForeignKey("users.id",ondelete="CASCADE")); option_id: Mapped[int]=mapped_column(ForeignKey("Вариантыпоездки.id_варианта",ondelete="CASCADE")); created_at: Mapped[datetime]=mapped_column(DateTime,default=utc_now_naive)
