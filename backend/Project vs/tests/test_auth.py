from sqlalchemy import select

from App import auth, main
from App.models import RefreshSession, User
from test_api import env  # reuse the existing isolated SQLite fixture


def register(client, email="person@travelmatch.test"):
    return client.post("/auth/register", json={"email": email, "password": "correct-horse-battery-staple", "first_name": "Иван", "last_name": "Петров"})


def verify_user(factory, email="person@travelmatch.test"):
    with factory() as db:
        user = db.scalar(select(User).where(User.email == email))
        user.email_verified = True
        user.is_approved = True
        db.commit()


def test_register_validation_and_duplicate(env):
    client, _ = env
    main.api.dependency_overrides.clear()
    response = register(client)
    assert response.status_code == 201
    assert response.json() == {"id": 1, "email": "person@travelmatch.test", "first_name": "Иван", "last_name": "Петров", "middle_name": None, "department": None, "position": None, "role": "EMPLOYEE", "is_active": True, "email_verified": False, "is_approved": False}
    assert register(client).status_code == 409
    assert client.post("/auth/register", json={"email": "a@b", "password": "short", "first_name": "A", "last_name": "B", "role": "MANAGER"}).status_code == 422


def test_login_me_refresh_rotation_logout_and_password_change(env):
    client, factory = env
    main.api.dependency_overrides.clear()
    register(client)
    assert client.post("/auth/login", json={"email": "person@travelmatch.test", "password": "correct-horse-battery-staple"}).status_code == 403
    verify_user(factory)
    denied = client.post("/auth/login", json={"email": "person@travelmatch.test", "password": "wrong"})
    assert denied.status_code == 401 and denied.json()["code"] == "INVALID_CREDENTIALS"
    login = client.post("/auth/login", json={"email": "person@travelmatch.test", "password": "correct-horse-battery-staple"})
    assert login.status_code == 200 and "password" not in login.text
    token = login.json()["access_token"]
    assert client.get("/users/me", headers={"Authorization": f"Bearer {token}"}).json()["email"] == "person@travelmatch.test"
    first_cookie = client.cookies.get("travelmatch_refresh")
    refreshed = client.post("/auth/refresh", headers={"Origin": "http://localhost:5173"})
    assert refreshed.status_code == 200
    assert client.cookies.get("travelmatch_refresh") != first_cookie
    client.cookies.set("travelmatch_refresh", first_cookie, path="/auth")
    assert client.post("/auth/refresh", headers={"Origin": "http://localhost:5173"}).status_code == 401
    client.cookies.set("travelmatch_refresh", refreshed.cookies.get("travelmatch_refresh"), path="/auth")
    assert client.post("/users/me/change-password", headers={"Authorization": f"Bearer {refreshed.json()['access_token']}"}, json={"current_password": "correct-horse-battery-staple", "new_password": "different-correct-horse-battery"}).status_code == 204
    assert client.post("/auth/refresh", headers={"Origin": "http://localhost:5173"}).status_code == 401
    assert client.post("/auth/login", json={"email": "person@travelmatch.test", "password": "different-correct-horse-battery"}).status_code == 200
    assert client.post("/auth/logout", headers={"Origin": "http://localhost:5173"}).status_code == 204
    assert client.post("/auth/refresh", headers={"Origin": "http://localhost:5173"}).status_code == 401


def test_me_patch_and_bearer_validation(env):
    client, factory = env
    main.api.dependency_overrides.clear()
    assert client.get("/users/me").status_code == 401
    register(client, "mixed.case@travelmatch.test")
    verify_user(factory, "mixed.case@travelmatch.test")
    token = client.post("/auth/login", json={"email": "MIXED.CASE@travelmatch.test", "password": "correct-horse-battery-staple"}).json()["access_token"]
    response = client.patch("/users/me", headers={"Authorization": f"Bearer {token}"}, json={"first_name": "Пётр"})
    assert response.status_code == 200 and response.json()["first_name"] == "Пётр"
    assert client.patch("/users/me", headers={"Authorization": f"Bearer {token}"}, json={"role": "MANAGER"}).status_code == 422
    assert client.post("/auth/refresh", headers={"Origin": "https://evil.example"}).status_code == 403


def test_verify_and_reset_tokens_are_one_time(env, monkeypatch):
    client, factory = env
    main.api.dependency_overrides.clear()
    links = []
    monkeypatch.setattr(auth, "dev_link", lambda _path, token: links.append(token))
    assert register(client, "verify@travelmatch.test").status_code == 201
    assert len(links) == 1
    assert client.post("/auth/verify-email", json={"token": links[0]}).status_code == 200
    assert client.post("/auth/verify-email", json={"token": links[0]}).status_code == 400
    with factory() as db:
        user = db.scalar(select(User).where(User.email == "verify@travelmatch.test"))
        user.is_approved = True
        db.commit()
    assert client.post("/auth/forgot-password", json={"email": "verify@travelmatch.test"}).json()["message"] == "Если адрес зарегистрирован, письмо отправлено"
    reset = links[-1]
    assert client.post("/auth/reset-password", json={"token": reset, "new_password": "new-long-demo-password"}).status_code == 204
    assert client.post("/auth/reset-password", json={"token": reset, "new_password": "another-long-password"}).status_code == 400
    assert client.post("/auth/login", json={"email": "verify@travelmatch.test", "password": "new-long-demo-password"}).status_code == 200


def test_corporate_routes_require_token_and_role(env):
    client, factory = env
    main.api.dependency_overrides.clear()
    assert client.get("/offers").status_code == 401
    register(client, "employee-role@travelmatch.test")
    verify_user(factory, "employee-role@travelmatch.test")
    token = client.post("/auth/login", json={"email": "employee-role@travelmatch.test", "password": "correct-horse-battery-staple"}).json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    assert client.get("/offers", headers=headers).status_code == 200
    assert client.patch("/offers/1", headers=headers, json={"title": "Нельзя"}).status_code == 403


def test_employee_cannot_read_another_employee_trip(env):
    client, factory = env
    main.api.dependency_overrides.clear()
    for email in ("first@travelmatch.test", "second@travelmatch.test"):
        register(client, email)
        verify_user(factory, email)
    def headers(email):
        token = client.post("/auth/login", json={"email": email, "password": "correct-horse-battery-staple"}).json()["access_token"]
        return {"Authorization": f"Bearer {token}"}
    first, second = headers("first@travelmatch.test"), headers("second@travelmatch.test")
    created = client.post("/trip-requests", headers=first, json={"destination_id": 1, "departure_city": "Москва", "start_date": "2027-06-01", "end_date": "2027-06-03", "participants": 10, "travel_style": "mixed"})
    assert created.status_code == 201
    request_id = created.json()["id"]
    assert client.get(f"/trip-requests/{request_id}", headers=first).status_code == 200
    assert client.get(f"/trip-requests/{request_id}", headers=second).status_code == 403
    assert request_id not in [row["id"] for row in client.get("/trip-requests", headers=second).json()]


def test_initiator_and_employee_application_access(env):
    client, factory = env
    main.api.dependency_overrides.clear()
    for email in ("initiator@travelmatch.test", "other@travelmatch.test", "travel@travelmatch.test"):
        register(client, email)
        verify_user(factory, email)
    with factory() as db:
        travel = db.scalar(select(User).where(User.email == "travel@travelmatch.test"))
        travel.role = "TRAVEL_MANAGER"
        db.commit()
    def token(email):
        return {"Authorization": f"Bearer {client.post('/auth/login', json={'email':email,'password':'correct-horse-battery-staple'}).json()['access_token']}"}
    employee, other, manager = token("initiator@travelmatch.test"), token("other@travelmatch.test"), token("travel@travelmatch.test")
    forbidden = client.post("/trip-requests", headers=employee, json={"destination_id":1,"departure_city":"Москва","start_date":"2027-06-01","end_date":"2027-06-03","participants":10,"travel_style":"mixed","initiator_id":2})
    assert forbidden.status_code == 403
    with factory() as db:
        initiator = db.scalar(select(User).where(User.email == "initiator@travelmatch.test"))
    created = client.post("/trip-requests", headers=manager, json={"destination_id":1,"departure_city":"Москва","start_date":"2027-06-01","end_date":"2027-06-03","participants":10,"travel_style":"mixed","initiator_id":initiator.id})
    assert created.status_code == 201 and created.json()["initiator_id"] == initiator.id
    request_id=created.json()["id"]
    options=client.post(f"/trip-requests/{request_id}/options",headers=employee).json()
    assert client.post("/applications",headers=employee,json={"request_id":request_id,"option_id":options[0]["id"]}).status_code==201
    assert client.post("/applications",headers=other,json={"request_id":request_id,"option_id":options[0]["id"]}).status_code==403
