def quantity_for(
    price_unit: str,
    participants: int,
    nights: int
) -> int:

    units = {
        "per_group": 1,
        "per_person": participants,
        "per_person_per_night": participants * nights,
        "per_person_per_day": participants * (nights + 1)
    }

    return units[price_unit]
