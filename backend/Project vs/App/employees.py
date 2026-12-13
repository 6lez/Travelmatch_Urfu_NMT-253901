"""Directory of users eligible to initiate a corporate trip."""

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, ConfigDict
from sqlalchemy import select
from sqlalchemy.orm import Session

from .auth import require_role
from .crud import get_db
from .models import User

router = APIRouter(tags=["Employees"])


class EmployeeRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    first_name: str
    last_name: str
    middle_name: str | None
    full_name: str
    department: str | None
    position: str | None
    role: str
    is_active: bool
    email_verified: bool
    is_approved: bool


@router.get("/employees", response_model=list[EmployeeRead])
def list_employees(
    search: str | None = Query(default=None, max_length=120),
    department: str | None = Query(default=None, max_length=150),
    eligible_only: bool = True,
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    _user: User = Depends(require_role("TRAVEL_MANAGER", "ADMIN")),
) -> list[EmployeeRead]:
    statement = select(User)
    if eligible_only:
        statement = statement.where(
            User.is_active.is_(True),
            User.email_verified.is_(True),
            User.is_approved.is_(True),
        )
    # Python casefold handles Cyrillic searches; SQLite lower() is ASCII-only.
    users = db.scalars(statement).all()
    search_text = search.strip().casefold() if search else None
    department_text = department.strip().casefold() if department else None
    rows = []
    for user in users:
        full_name = " ".join(part for part in (user.last_name, user.first_name, user.middle_name) if part)
        if search_text and search_text not in full_name.casefold():
            continue
        if department_text and department_text not in (user.department or "").casefold():
            continue
        rows.append((user, full_name))
    rows.sort(key=lambda item: (item[0].last_name.casefold(), item[0].first_name.casefold(), item[0].id))
    return [EmployeeRead.model_validate({
        "id": user.id, "first_name": user.first_name, "last_name": user.last_name,
        "middle_name": user.middle_name, "full_name": full_name,
        "department": user.department, "position": user.position,
        "role": user.role, "is_active": user.is_active,
        "email_verified": user.email_verified, "is_approved": user.is_approved,
    }) for user, full_name in rows[offset:offset + limit]]
