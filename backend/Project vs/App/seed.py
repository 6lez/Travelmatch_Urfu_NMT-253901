from datetime import date

from sqlalchemy import select
from sqlalchemy.orm import sessionmaker

from . import database
from .models import Destination, Offer

AVAILABLE_FROM = date(2026, 1, 1)
AVAILABLE_TO = date(2028, 12, 31)

# Город, категория, название, цена в РУБЛЯХ, единица, вместимость, формат, активно
DEMO_OFFERS = [
    ("Казань", "transfer", "Автобус", 30000, "per_group", 40, "mixed", True),
    ("Казань", "accommodation", "Гостиница Казань", 3800, "per_person_per_night", 50, "mixed", True),
    ("Казань", "meal", "Трёхразовое питание", 1400, "per_person_per_day", 50, "mixed", True),
    ("Казань", "excursion", "Обзорная экскурсия", 1700, "per_person", 50, "mixed", True),
    ("Казань", "evening", "Вечерняя программа", 1600, "per_person", 50, "mixed", True),
    ("Казань", "transfer", "Комфортабельный автобус", 38000, "per_group", 50, "mixed", True),
    ("Казань", "accommodation", "Отель Премиум", 4500, "per_person_per_night", 50, "mixed", True),
    ("Казань", "meal", "Расширенное питание", 1800, "per_person_per_day", 50, "mixed", True),
    ("Казань", "excursion", "Интерактивная экскурсия", 2000, "per_person", 50, "active", True),
    ("Казань", "evening", "Театральный вечер", 2300, "per_person", 50, "relaxed", True),
    ("Казань", "transfer", "Микроавтобус на 10 мест", 12000, "per_group", 10, "mixed", True),
    ("Казань", "meal", "Неактивное предложение", 100, "per_person_per_day", 50, "mixed", False),
    ("Санкт-Петербург", "transfer", "Автобус СПб", 31000, "per_group", 50, "mixed", True),
    ("Санкт-Петербург", "accommodation", "Отель СПб", 4100, "per_person_per_night", 50, "mixed", True),
    ("Санкт-Петербург", "meal", "Питание СПб", 1500, "per_person_per_day", 50, "mixed", True),
    ("Санкт-Петербург", "excursion", "Прогулка по городу", 1900, "per_person", 50, "mixed", True),
    ("Санкт-Петербург", "evening", "Вечер в Санкт-Петербурге", 1800, "per_person", 50, "mixed", True),
]


def main():
    engine = getattr(database, "engine", None)
    created_engine = engine is None
    if created_engine:
        engine = database.make_engine()

    database.Base.metadata.create_all(bind=engine)
    session_factory = getattr(database, "SessionLocal", None)
    if session_factory is None:
        session_factory = sessionmaker(bind=engine)

    added_cities = 0
    added_offers = 0
    try:
        with session_factory() as db:
            try:
                city_ids = {}
                for name in ("Казань", "Санкт-Петербург"):
                    city = db.scalar(select(Destination).where(Destination.name == name))
                    if city is None:
                        city = Destination(name=name, is_active=True)
                        db.add(city)
                        db.flush()
                        added_cities += 1
                    city_ids[name] = city.id

                for city_name, category, title, rubles, price_unit, capacity, travel_style, active in DEMO_OFFERS:
                    city_id = city_ids[city_name]
                    existing_id = db.scalar(
                        select(Offer.id).where(
                            Offer.destination_id == city_id,
                            Offer.category == category,
                            Offer.title == title,
                        )
                    )
                    if existing_id is not None:
                        continue
                    db.add(Offer(
                        destination_id=city_id,
                        category=category,
                        title=title,
                        price_cents=rubles * 100,
                        price_unit=price_unit,
                        capacity=capacity,
                        travel_style=travel_style,
                        available_from=AVAILABLE_FROM,
                        available_to=AVAILABLE_TO,
                        is_active=active,
                    ))
                    added_offers += 1
                db.commit()
                print(f"Добавлено направлений: {added_cities}")
                print(f"Добавлено предложений: {added_offers}")
                for city in ("Казань", "Санкт-Петербург"):
                    print(f"{city}: destination_id = {city_ids[city]}")
                print("Тестовые данные TravelMatch готовы.")
            except Exception:
                db.rollback()
                raise
    finally:
        if created_engine:
            engine.dispose()


if __name__ == "__main__":
    main()
