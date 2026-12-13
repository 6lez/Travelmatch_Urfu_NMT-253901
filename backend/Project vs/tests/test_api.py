from concurrent.futures import ThreadPoolExecutor
from datetime import date
from itertools import product
import logging
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event, func, select
from sqlalchemy.orm import sessionmaker

from App import auth, crud, database, main, seed
from App.models import HistoryEvent, Offer, TripApplication, TripOption, TripOptionItem


@pytest.fixture
def env(tmp_path, monkeypatch):
    engine = create_engine("sqlite:///" + str(tmp_path / "test.db"),
                           connect_args={"check_same_thread": False, "timeout": 30})
    event.listen(engine, "connect", database.enable_foreign_keys)
    factory = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)
    monkeypatch.setattr(main, "engine", engine)
    monkeypatch.setattr(database, "engine", engine)
    monkeypatch.setattr(database, "SessionLocal", factory)
    monkeypatch.setattr(crud, "SessionLocal", factory)
    monkeypatch.setattr(auth, "SessionLocal", factory)
    main.api.dependency_overrides[auth.current_user] = lambda: SimpleNamespace(role="TRAVEL_MANAGER")
    with TestClient(main.app, raise_server_exceptions=False) as client:
        seed.main()
        yield client, factory
    main.api.dependency_overrides.clear()
    engine.dispose()


def make_request(client, **changes):
    data = dict(destination_id=1, departure_city="Москва", start_date="2027-06-01",
                end_date="2027-06-03", participants=20, travel_style="mixed")
    data.update(changes)
    return client.post("/trip-requests", json=data)


def generated(client):
    request = make_request(client).json()
    response = client.post(f"/trip-requests/{request['id']}/options")
    assert response.status_code == 200, response.text
    return request, response.json()


def test_seed_filter_and_pagination(env):
    client, factory = env
    seed.main()
    params = dict(destination_id=1, category="transfer", is_active=True, participants=20,
                  start_date="2027-06-01", end_date="2027-06-03")
    rows = client.get("/offers", params=params).json()
    assert [row["title"] for row in rows] == ["Автобус", "Комфортабельный автобус"]
    assert client.get("/offers", params={**params, "offset": 1, "limit": 1}).json() == rows[1:]
    assert client.get("/offers", params={"q": "%"}).json() == []
    assert client.get("/offers", params={"is_active": False}).json()[0]["title"] == "Неактивное предложение"
    assert client.get("/destinations", params={"q": "Каз"}).json()[0]["name"] == "Казань"
    with factory() as db:
        assert db.scalar(select(func.count()).select_from(Offer)) == 17


def test_generation_cost_comparison_and_repeat(env):
    client, factory = env
    request, options = generated(client)
    # 30,000 + 3,800*20*2 + 1,400*20*3 + 1,700*20 + 1,600*20 rubles.
    assert len(options) == 5
    assert options[0]["total_price_cents"] == 33_200_000
    for option in options:
        assert option["total_price_cents"] == sum(item["subtotal_cents"] for item in option["items"])
        assert len({item["category"] for item in option["items"]}) == 5
    assert client.post(f"/trip-requests/{request['id']}/options").json() == options
    comparison = client.get(f"/trip-requests/{request['id']}/comparison").json()
    assert comparison["summary"]["min_price_cents"] == 33_200_000
    assert comparison["options"][0]["per_person_price_cents"] == 1_660_000
    assert comparison["options"][0]["components"]["meal"]["subtotal_cents"] == 8_400_000
    assert comparison["nights"] == 2 and comparison["days"] == 3
    with factory() as db:
        # Independently compare the heap algorithm with exhaustive seed combinations.
        offers = db.scalars(select(Offer).where(Offer.destination_id == 1, Offer.is_active.is_(True), Offer.capacity >= 20)).all()
        groups = [[offer for offer in offers if offer.category == cat]
                  for cat in ("transfer", "accommodation", "meal", "excursion", "evening")]
        factors = {"per_group": 1, "per_person": 20, "per_person_per_night": 40, "per_person_per_day": 60}
        expected = sorted((sum(offer.price_cents * factors[offer.price_unit] for offer in combo),
                           tuple(offer.id for offer in combo)) for combo in product(*groups))[:5]
        actual = [(option["total_price_cents"], tuple(item["offer_id"] for item in option["items"])) for option in options]
        assert actual == expected
        assert db.scalar(select(func.count()).select_from(TripOption)) == 5


@pytest.mark.parametrize("changes", [dict(end_date="2027-06-01"), dict(participants=0),
    dict(participants=101), dict(max_budget_cents=-1), dict(departure_city="  "),
    dict(travel_style="unknown"), dict(unexpected=True)])
def test_invalid_request(env, changes):
    client, _ = env
    response = make_request(client, **changes)
    assert response.status_code == 422
    assert response.json()["code"] == "VALIDATION_ERROR"


@pytest.mark.parametrize("changes", [dict(max_budget_cents=0), dict(participants=100),
                                      dict(start_date="2029-01-01", end_date="2029-01-03")])
def test_impossible_generation_is_atomic(env, changes):
    client, factory = env
    request = make_request(client, **changes).json()
    response = client.post(f"/trip-requests/{request['id']}/options")
    assert response.status_code == 422
    with factory() as db:
        assert db.scalar(select(func.count()).select_from(TripOption)) == 0
        assert db.scalar(select(func.count()).select_from(TripOptionItem)) == 0
    assert [row["action"] for row in client.get(f"/trip-requests/{request['id']}/history").json()] == ["created"]


def test_missing_category(env):
    client, _ = env
    for offer in client.get("/offers", params={"destination_id": 1, "category": "meal"}).json():
        assert client.patch(f"/offers/{offer['id']}", json={"is_active": False}).status_code == 200
    request = make_request(client).json()
    response = client.post(f"/trip-requests/{request['id']}/options")
    assert response.status_code == 422 and "meal" in response.json()["message"]


def test_concurrent_generation_and_applications(env):
    client, factory = env
    request = make_request(client).json()
    url = f"/trip-requests/{request['id']}/options"
    with ThreadPoolExecutor(max_workers=4) as pool:
        responses = list(pool.map(lambda _: client.post(url), range(4)))
    assert [response.status_code for response in responses] == [200] * 4
    assert all(response.json() == responses[0].json() for response in responses)
    payload = {"request_id": request["id"], "option_id": responses[0].json()[0]["id"]}
    with ThreadPoolExecutor(max_workers=4) as pool:
        responses = list(pool.map(lambda _: client.post("/applications", json=payload), range(4)))
    assert sorted(response.status_code for response in responses) == [201, 409, 409, 409]
    with factory() as db:
        assert db.scalar(select(func.count()).select_from(TripOption)) == 5
        assert db.scalar(select(func.count()).select_from(TripApplication)) == 1


def test_history_status_transitions_and_price_snapshot(env):
    client, _ = env
    request, options = generated(client)
    option = options[0]
    offer_id = option["items"][0]["offer_id"]
    assert client.patch(f"/offers/{offer_id}", json={"price_cents": 1}).status_code == 200
    assert client.get(f"/trip-requests/{request['id']}/options").json() == options
    application = client.post("/applications", json={"request_id": request["id"], "option_id": option["id"]})
    assert application.status_code == 201
    url = f"/applications/{application.json()['id']}"
    assert client.patch(url, json={"status": "confirmed"}).status_code == 200
    assert client.patch(url, json={"status": "confirmed"}).status_code == 200
    assert client.patch(url, json={"status": "cancelled"}).status_code == 200
    assert client.patch(url, json={"status": "confirmed"}).status_code == 409
    history = client.get(f"/trip-requests/{request['id']}/history").json()
    assert [row["action"] for row in history] == ["status_changed", "status_changed", "created", "options_generated", "created"]
    assert history[0]["before"]["status"] == "confirmed"
    assert history[0]["after"]["status"] == "cancelled"
    assert client.get("/history", params={"entity": "Offer", "entity_id": offer_id}).json()[0]["before"]["price_cents"] == 3_000_000


@pytest.mark.parametrize("changes", [dict(is_active=False), dict(capacity=1),
                                     dict(available_to="2027-06-02"), dict(travel_style="relaxed")])
def test_revalidate_before_booking(env, changes):
    client, _ = env
    request = make_request(client, travel_style="active").json()
    option = client.post(f"/trip-requests/{request['id']}/options").json()[0]
    offer_id = option["items"][0]["offer_id"]
    assert client.patch(f"/offers/{offer_id}", json=changes).status_code == 200
    response = client.post("/applications", json={"request_id": request["id"], "option_id": option["id"]})
    assert response.status_code == 409


@pytest.mark.parametrize("damage", ["total", "missing", "quantity"])
def test_inconsistent_saved_option_cannot_be_booked(env, damage):
    client, factory = env
    request, options = generated(client)
    with factory() as db:
        option = db.get(TripOption, options[0]["id"])
        if damage == "total":
            option.total_price_cents += 1
        elif damage == "missing":
            db.delete(option.items[0])
        else:
            item = option.items[0]
            item.quantity += 1
            item.subtotal_cents = item.quantity * item.unit_price_cents
        db.commit()
    assert client.post("/applications", json={"request_id": request["id"], "option_id": options[0]["id"]}).status_code == 409


def test_empty_comparison_and_selection_validation(env):
    client, _ = env
    request = make_request(client).json()
    url = f"/trip-requests/{request['id']}/comparison"
    empty = client.get(url).json()
    assert empty["options"] == [] and empty["summary"] == {"count": 0, "min_price_cents": None, "max_price_cents": None, "spread_cents": 0}
    assert client.get(url, params={"option_ids": 999}).status_code == 404
    assert client.get(url, params={"option_ids": -1}).status_code == 422
    other, options = generated(client)
    assert client.get(url, params={"option_ids": options[0]["id"]}).status_code == 422
    url = f"/trip-requests/{other['id']}/comparison"
    assert client.get(url, params=[("option_ids", options[0]["id"])] * 2).status_code == 422
    assert client.get(url, params={"option_ids": options[0]["id"]}).json()["summary"]["count"] == 1


@pytest.mark.parametrize("path", ["/offers/0", "/destinations/-1", "/trip-requests/0",
                                  "/applications/no", "/offers?limit=101", "/offers?category=bad"])
def test_identifier_validation(env, path):
    assert env[0].get(path).status_code == 422


@pytest.mark.parametrize("path", ["/offers/999", "/destinations/999", "/trip-requests/999", "/applications/999"])
def test_not_found(env, path):
    response = env[0].get(path)
    assert response.status_code == 404 and response.json()["code"] == "NOT_FOUND"


def test_crud_validation_history_and_foreign_keys(env):
    client, _ = env
    assert client.patch("/offers/1", json={"title": "  "}).status_code == 422
    assert client.patch("/offers/1", json={"title": None}).status_code == 422
    assert client.patch("/offers/1", json={"available_to": "2025-01-01"}).status_code == 422
    assert client.patch("/offers/1", json={"destination_id": 999}).status_code == 404
    assert client.delete("/destinations/1").status_code == 409
    request, options = generated(client)
    offer_id = options[0]["items"][0]["offer_id"]
    assert client.patch(f"/offers/{offer_id}", json={"category": "meal"}).status_code == 409
    assert client.delete(f"/offers/{offer_id}").status_code == 409
    assert client.post("/applications", json={"request_id": request["id"], "option_id": 999}).status_code == 404
    destination = client.post("/destinations", json={"name": "Тест"}).json()
    assert client.post("/destinations", json={"name": "Тест"}).status_code == 409
    assert client.patch(f"/destinations/{destination['id']}", json={"name": "Новое"}).status_code == 200
    assert client.delete(f"/destinations/{destination['id']}").status_code == 204
    history = client.get("/history", params={"entity": "Destination", "entity_id": destination["id"]}).json()
    assert [row["action"] for row in history] == ["deleted", "updated", "created"]


def test_rollback_on_partial_write_failure(env):
    client, factory = env
    request = make_request(client).json()
    count = 0
    def fail(mapper, connection, target):
        nonlocal count
        count += 1
        if count == 3:
            raise RuntimeError("private internal information")
    event.listen(TripOptionItem, "before_insert", fail)
    try:
        response = client.post(f"/trip-requests/{request['id']}/options", headers={"Origin": "http://localhost:5173"})
    finally:
        event.remove(TripOptionItem, "before_insert", fail)
    assert response.status_code == 500
    assert "private" not in response.text and "Traceback" not in response.text
    assert response.headers["access-control-allow-origin"] == "http://localhost:5173"
    with factory() as db:
        assert db.scalar(select(func.count()).select_from(TripOption)) == 0
        assert db.scalar(select(func.count()).select_from(TripOptionItem)) == 0
        assert db.scalar(select(func.count()).select_from(HistoryEvent)) == 1
    assert client.post(f"/trip-requests/{request['id']}/options").status_code == 200


def test_cors_logging_search_and_health(env, caplog):
    client, _ = env
    headers = {"Origin": "http://localhost:5173", "Access-Control-Request-Method": "POST",
               "Access-Control-Request-Headers": "content-type"}
    response = client.options("/trip-requests", headers=headers)
    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == headers["Origin"]
    headers["Origin"] = "https://untrusted.example"
    assert client.options("/trip-requests", headers=headers).status_code == 400
    with caplog.at_level(logging.INFO, logger="travelmatch"):
        request = make_request(client).json()
    assert "POST /trip-requests -> 201" in caplog.text and "request_id=" in caplog.text
    assert client.get("/trip-requests", params={"destination_id": 1}).json()[0]["id"] == request["id"]
    assert client.get("/trip-requests", params={"destination_id": 999}).json() == []
    assert client.get("/health").json()["database"] == "ok"
    response = client.get("/offers/999", headers={"Origin": "http://localhost:5173"})
    assert response.headers["access-control-allow-origin"] == "http://localhost:5173"
    assert response.headers["x-request-id"]


def test_inactive_destination_and_budget_boundary(env):
    client, _ = env
    request = make_request(client, max_budget_cents=33_200_000).json()
    options = client.post(f"/trip-requests/{request['id']}/options").json()
    assert len(options) == 1 and options[0]["total_price_cents"] == 33_200_000
    other = make_request(client).json()
    assert client.post("/applications", json={"request_id": other["id"], "option_id": options[0]["id"]}).status_code == 422
    assert client.patch("/destinations/1", json={"is_active": False}).status_code == 200
    assert make_request(client).status_code == 409
    assert client.post(f"/trip-requests/{other['id']}/options").status_code == 409
    assert client.post("/applications", json={"request_id": request["id"], "option_id": options[0]["id"]}).status_code == 409


def test_sqlite_integer_bounds(env):
    client, _ = env
    assert client.get(f"/offers/{2**63}").status_code == 422
    assert client.get(f"/offers?offset={2**63}").status_code == 422
    assert make_request(client, max_budget_cents=2**63).status_code == 422
    for offer in client.get("/offers?category=transfer&destination_id=1").json():
        assert client.patch(f"/offers/{offer['id']}", json={"price_cents": 2**63-1}).status_code == 200
    trip = make_request(client).json()
    assert client.post(f"/trip-requests/{trip['id']}/options").status_code == 422
