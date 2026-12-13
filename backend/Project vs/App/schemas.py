
from pydantic import BaseModel, Field, ConfigDict
from datetime import date
from typing import Literal
from pydantic import model_validator
from .enums import TravelStyle

class AuthDTO(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

class RegisterRequest(AuthDTO):
    email: str = Field(min_length=3, max_length=320)
    password: str = Field(min_length=12, max_length=128)
    first_name: str = Field(min_length=1, max_length=100)
    last_name: str = Field(min_length=1, max_length=100)
    middle_name: str | None = Field(default=None, max_length=100)

class LoginRequest(AuthDTO):
    email: str = Field(min_length=3, max_length=320)
    password: str = Field(min_length=1, max_length=128)

class UserRead(AuthDTO):
    id: int
    email: str
    first_name: str
    last_name: str
    middle_name: str | None
    department: str | None
    position: str | None
    role: str
    is_active: bool
    email_verified: bool
    is_approved: bool

class TokenResponse(AuthDTO):
    access_token: str
    token_type: str = "bearer"
    expires_in: int
    user: UserRead

class UserUpdate(AuthDTO):
    first_name: str | None = Field(default=None, min_length=1, max_length=100)
    last_name: str | None = Field(default=None, min_length=1, max_length=100)
    middle_name: str | None = Field(default=None, max_length=100)

class ChangePasswordRequest(AuthDTO):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=12, max_length=128)

class OneTimeTokenRequest(AuthDTO):
    token: str = Field(min_length=32, max_length=512)

class EmailRequest(AuthDTO):
    email: str = Field(min_length=3, max_length=320)

class ResetPasswordRequest(OneTimeTokenRequest):
    new_password: str = Field(min_length=12, max_length=128)

class ApprovalUpdate(AuthDTO): is_approved: bool
class RoleUpdate(AuthDTO): role: Literal["EMPLOYEE", "MANAGER", "TRAVEL_MANAGER", "ADMIN"]
class StatusUpdate(AuthDTO): is_active: bool

class DTO(BaseModel):
    model_config = ConfigDict(from_attributes=True, str_strip_whitespace=True, extra="forbid")

    @model_validator(mode="before")
    @classmethod
    def reject_null_updates(cls, value):
        if cls.__name__.endswith("Update") and isinstance(value, dict):
            if any(item is None for item in value.values()):
                raise ValueError("Поля изменения не могут быть null")
        return value


class DestinationCreate(DTO):
    name: str = Field(min_length=1, max_length=120)
    is_active: bool = True


class DestinationUpdate(DTO):
    name: str | None = Field(
        default=None,
        min_length=1,
        max_length=120
    )
    is_active: bool | None = None


class DestinationRead(DTO):
    id: int
    name: str
    is_active: bool




class OfferCreate(DTO):
    destination_id: int = Field(gt=0, le=2**63 - 1)
    category: Literal[
        "transfer", "accommodation", "meal",
        "excursion", "evening"
    ]
    title: str = Field(min_length=1, max_length=200)
    price_cents: int = Field(ge=0, le=2**63 - 1)
    price_unit: Literal[
        "per_group", "per_person",
        "per_person_per_night",
        "per_person_per_day"
    ]
    capacity: int = Field(gt=0, le=2**63 - 1)
    travel_style: Literal["active", "relaxed", "mixed"]
    available_from: date
    available_to: date
    is_active: bool = True

    @model_validator(mode="after")
    def check_dates(self):
        if self.available_to < self.available_from:
            raise ValueError("Некорректные даты")
        return self


class OfferUpdate(DTO):
    destination_id: int | None = Field(default=None, gt=0, le=2**63 - 1)
    category: Literal[
        "transfer", "accommodation", "meal",
        "excursion", "evening"
    ] | None = None
    title: str | None = Field(default=None, min_length=1, max_length=200)
    price_cents: int | None = Field(default=None, ge=0, le=2**63 - 1)
    price_unit: Literal[
        "per_group", "per_person",
        "per_person_per_night",
        "per_person_per_day"
    ] | None = None
    capacity: int | None = Field(default=None, gt=0, le=2**63 - 1)
    travel_style: Literal[
        "active", "relaxed", "mixed"
    ] | None = None
    available_from: date | None = None
    available_to: date | None = None
    is_active: bool | None = None


class OfferRead(DTO):
    id: int
    destination_id: int
    category: str
    title: str
    price_cents: int
    price_unit: str
    capacity: int
    travel_style: str
    available_from: date
    available_to: date
    is_active: bool

class TripRequestCreate(DTO):
    destination_id: int = Field(gt=0, le=2**63 - 1)
    departure_city: str = Field(
        min_length=1,
        max_length=120
    )
    start_date: date
    end_date: date
    participants: int = Field(ge=1, le=100)
    travel_style: TravelStyle
    max_budget_cents: int | None = Field(
        default=None,
        ge=0
    )

    @model_validator(mode="after")
    def check_dates(self):
        if self.end_date <= self.start_date:
            raise ValueError(
                "End date must be later than start date"
            )
        return self
