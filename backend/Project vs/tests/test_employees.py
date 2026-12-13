from App import auth, main
from App.models import TripRequest, User
from test_api import env


def test_employee_directory_roles_filters_and_trip_initiator(env):
    client, factory = env
    main.api.dependency_overrides.clear()
    with factory() as db:
        users = [
            User(email="travel@example.test", password_hash="unused", first_name="Анна", last_name="Тревел", role="TRAVEL_MANAGER", is_active=True, email_verified=True, is_approved=True),
            User(email="admin@example.test", password_hash="unused", first_name="Анна", last_name="Админ", role="ADMIN", is_active=True, email_verified=True, is_approved=True),
            User(email="pavel@example.test", password_hash="unused", first_name="Павел", last_name="Кокорин", middle_name="Сергеевич", department="Отдел разработки", position="Специалист", role="EMPLOYEE", is_active=True, email_verified=True, is_approved=True),
            User(email="blocked@example.test", password_hash="unused", first_name="Иван", last_name="Блокирован", role="EMPLOYEE", is_active=False, email_verified=True, is_approved=True),
            User(email="pending@example.test", password_hash="unused", first_name="Иван", last_name="Ожидает", role="EMPLOYEE", is_active=True, email_verified=True, is_approved=False),
            User(email="manager@example.test", password_hash="unused", first_name="Анна", last_name="Руководитель", role="MANAGER", is_active=True, email_verified=True, is_approved=True),
        ]
        db.add_all(users)
        db.commit()
        ids = {user.email: user.id for user in users}

    def headers(email):
        with factory() as db:
            user = db.get(User, ids[email])
            return {"Authorization": f"Bearer {auth.make_access_token(user)}"}

    assert client.get("/employees").status_code == 401
    for email in ("pavel@example.test", "manager@example.test"):
        assert client.get("/employees", headers=headers(email)).status_code == 403
    for email in ("travel@example.test", "admin@example.test"):
        response = client.get("/employees", headers=headers(email))
        assert response.status_code == 200
        assert len(response.json()) == 4
        assert all("password_hash" not in row and "email" not in row for row in response.json())
        assert {row["id"] for row in response.json()} == {ids[e] for e in ("travel@example.test", "admin@example.test", "pavel@example.test", "manager@example.test")}

    travel = headers("travel@example.test")
    found = client.get("/employees", params={"search": "пАвЕл", "department": "разработки"}, headers=travel)
    assert len(found.json()) == 1
    employee = found.json()[0]
    assert employee["full_name"] == "Кокорин Павел Сергеевич"
    assert employee["id"] == ids["pavel@example.test"]
    assert len(client.get("/employees", params={"eligible_only": "false"}, headers=travel).json()) == 6
    page = client.get("/employees", params={"limit": 1, "offset": 1}, headers=travel).json()
    assert len(page) == 1 and page[0]["last_name"] == "Кокорин"
    payload = {"destination_id": 1, "departure_city": "Москва", "start_date": "2027-06-01", "end_date": "2027-06-03", "participants": 10, "travel_style": "mixed", "initiator_id": employee["id"]}
    created = client.post("/trip-requests", json=payload, headers=travel)
    assert created.status_code == 201, created.text
    assert created.json()["initiator_id"] == employee["id"]
    with factory() as db:
        assert db.get(TripRequest, created.json()["id"]).owner_id == employee["id"]
    payload["initiator_id"] = ids["blocked@example.test"]
    assert client.post("/trip-requests", json=payload, headers=travel).status_code == 422
