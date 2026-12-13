"""Idempotent local-only authentication demo seed.

Passwords intentionally come from DEMO_USER_PASSWORD and are never committed.
"""
import os
from sqlalchemy import select

from . import database, seed
from .auth import password_hasher
from .models import User
from .models import Destination, TripRequest
from .trips import ApplicationCreate, TripRequestCreate, create_application, create_trip_request, generate_trip_options

DEMO_USERS = (
    {"email": "travel.manager@travelmatch.test", "first_name": "Анна", "last_name": "Ефимова", "middle_name": "Игоревна", "department": "маркетинг", "position": "Тревел-менеджер", "role": "TRAVEL_MANAGER"},
    {"email": "employee@travelmatch.test", "first_name": "Павел", "last_name": "Кокорин", "middle_name": "Сергеевич", "department": "производство", "position": "Специалист", "role": "EMPLOYEE"},
    {"email": "manager@travelmatch.test", "first_name": "Анна", "last_name": "Гребенкина", "middle_name": "Викторовна", "department": "тревел-отдел", "position": "Руководитель", "role": "MANAGER"},
    {"email": "employee2@travelmatch.test", "first_name": "Ольга", "last_name": "Смирнова", "middle_name": "Викторовна", "department": "ИТ", "position": "Специалист", "role": "EMPLOYEE"},
    {"email": "admin@travelmatch.test", "first_name": "Админ", "last_name": "TravelMatch", "middle_name": None, "department": "ИТ", "position": "Администратор", "role": "ADMIN"},
)

def main() -> None:
    if os.getenv("APP_ENV", "development") == "production":
        raise RuntimeError("seed_auth запрещён в production")
    password = os.getenv("DEMO_USER_PASSWORD")
    if not password:
        raise RuntimeError("Укажите DEMO_USER_PASSWORD в локальном .env")
    # Existing travel seed is already idempotent and supplies the demo catalogue.
    seed.main()
    database.Base.metadata.create_all(bind=database.engine)
    added = updated_passwords = 0
    update_passwords = os.getenv("DEMO_SEED_UPDATE_PASSWORDS") == "1"
    with database.SessionLocal() as db:
        for values in DEMO_USERS:
            existing = db.scalar(select(User).where(User.email == values["email"]))
            if existing is not None:
                if update_passwords:
                    existing.password_hash = password_hasher.hash(password)
                    updated_passwords += 1
                continue
            db.add(User(**values, password_hash=password_hasher.hash(password), is_active=True, email_verified=True, is_approved=True))
            added += 1
        if db.scalar(select(User.id).where(User.email == "pending@travelmatch.test")) is None:
            db.add(User(email="pending@travelmatch.test",first_name="Ожидающий",last_name="Сотрудник",middle_name=None,department=None,position=None,role="EMPLOYEE",password_hash=password_hasher.hash(password),is_active=True,email_verified=True,is_approved=False));added+=1
        db.commit()
    # Keep the travel data additive as well: two named demo requests, generated
    # options and one application per request. Existing records are untouched.
    created_requests = 0
    with database.SessionLocal() as db:
        demo_owner = db.scalar(select(User).where(User.email == "travel.manager@travelmatch.test"))
        for destination_name, city in (("Казань", "DEMO: Москва"), ("Санкт-Петербург", "DEMO: Екатеринбург")):
            destination = db.scalar(select(Destination).where(Destination.name == destination_name))
            existing = db.scalar(select(TripRequest).where(TripRequest.departure_city == city))
            if existing:
                if existing.owner_id is None:
                    existing.owner_id = demo_owner.id
                    db.commit()
                continue
            request = create_trip_request(TripRequestCreate(destination_id=destination.id, departure_city=city,
                start_date="2027-06-01", end_date="2027-06-03", participants=10,
                travel_style="mixed", max_budget_cents=None), db, demo_owner)
            options = generate_trip_options(request.id, db, demo_owner)
            create_application(ApplicationCreate(request_id=request.id, option_id=options[0].id), db, demo_owner)
            created_requests += 1
    print(f"Добавлено demo-пользователей: {added}; обновлено паролей: {updated_passwords}; demo-запросов: {created_requests}")

if __name__ == "__main__":
    main()
