from enum import StrEnum

class Category(StrEnum):
    transfer = "transfer"
    accommodation = "accommodation"
    meal = "meal"
    excursion = "excursion"
    evening = "evening"

class TravelStyle(StrEnum):
    active = "active"
    relaxed = "relaxed"
    mixed = "mixed"

class PriceUnit(StrEnum):
    per_group = "per_group"
    per_person = "per_person"
    per_person_per_night = "per_person_per_night"
    per_person_per_day = "per_person_per_day"

CATEGORIES = tuple(c.value for c in Category)
