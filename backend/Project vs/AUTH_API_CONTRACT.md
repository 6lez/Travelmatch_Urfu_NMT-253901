# TravelMatch Auth API
Access JWT lives only in frontend memory and is sent as `Authorization: Bearer <token>`. Refresh/logout use `credentials: 'include'`.

`POST /auth/register` accepts `{email,password,first_name,last_name,middle_name?}` and returns `201 User`; new users are unverified/unapproved. `POST /auth/login` accepts `{email,password}`, returns `{access_token,token_type:"bearer",expires_in:900,user}` or `401`, `403 EMAIL_NOT_VERIFIED|ACCOUNT_NOT_APPROVED|ACCOUNT_INACTIVE`.

`POST /auth/refresh` rotates the HttpOnly refresh cookie and returns the login response; invalid token is `401`. `POST /auth/logout` is `204`.

`POST /auth/verify-email` accepts `{token}` and returns `{status:"verified"}`; expired/reused token is `400`. In dev, frontend opens `/verify-email?token=...` and posts that token. `POST /auth/resend-verification` and `/auth/forgot-password` accept `{email}` and always return `{message:"Если адрес зарегистрирован, письмо отправлено"}`. `POST /auth/reset-password` accepts `{token,new_password}` and returns `204`.

`GET /users/me`, `PATCH /users/me` and `POST /users/me/change-password` require Bearer JWT. PATCH accepts only name fields.

All `/admin/*` endpoints require ADMIN JWT. `GET /admin/users?role=&pending=&q=&limit=&offset=`, `GET /admin/users/pending`, `GET /admin/users/{id}` return User records. `PATCH /admin/users/{id}/approval` accepts `{is_approved}`, `/role` accepts `{role:"EMPLOYEE|MANAGER|TRAVEL_MANAGER|ADMIN"}`, `/status` accepts `{is_active}`. Non-admin is `403`; missing user `404`; changing/blocking the final active admin is `409 LAST_ADMIN_PROTECTED`.

Frontend states: show email-confirmation for `EMAIL_NOT_VERIFIED`, waiting screen for `ACCOUNT_NOT_APPROVED`, disabled-account screen for `ACCOUNT_INACTIVE`, and access-denied for `FORBIDDEN`.

## Personal data

`GET /notifications?unread=&limit=&offset=` returns `{items,unread_count}` for the current user only. `POST /notifications/read` accepts `{"ids":[1,2]}`; `POST /notifications/read-all` marks all own notifications read.

`GET /collections`, `POST /collections` (`{"name":"...","note":"..."}`), `PATCH/DELETE /collections/{id}` manage only the caller's collections. `POST /collections/{id}/variants/{option_id}?request_id=123` adds an accessible option; duplicate is `409`. `DELETE /collections/{id}/variants/{option_id}` removes only the collection item.

`GET /trip-requests/{id}/saved-variants` returns `{"saved_variant_ids":[...]}`. `POST`/`DELETE /trip-requests/{id}/saved-variants/{option_id}` saves/removes an accessible variant independently of applications.

`GET /auth/sessions` returns session metadata only, never refresh tokens. `POST /auth/logout-other-sessions` requires the current refresh cookie and revokes the remaining refresh sessions; already-issued access JWTs remain valid until their normal expiry.

## Trip initiator and application

`GET /employees` requires `Authorization: Bearer <access_token>` with role `TRAVEL_MANAGER` or `ADMIN`. `EMPLOYEE` and `MANAGER` receive `403`; missing/invalid token receives `401`. Query parameters: `search` (substring of full name, case insensitive), `department` (substring, case insensitive), `eligible_only` (default `true`), `limit` (default 50, 1–100), `offset` (default 0). Results are sorted by surname, first name, then id. The response is a JSON array:

```json
[{"id":2,"first_name":"Павел","last_name":"Кокорин","middle_name":"Сергеевич","full_name":"Кокорин Павел Сергеевич","department":"Отдел разработки","position":"Специалист","role":"EMPLOYEE","is_active":true,"email_verified":true,"is_approved":true}]
```

The returned `id` is `users.id`, the same value accepted as `initiator_id` by `POST /trip-requests`. With the default filter, only active, verified and approved users appear. The server validates the chosen initiator again when creating the trip. Invalid query values return `422`. No email, password hash or tokens appear in this response.

`POST /trip-requests` accepts existing trip fields plus optional `initiator_id`.

```json
{"destination_id":1,"departure_city":"Москва","start_date":"2027-06-01","end_date":"2027-06-03","participants":10,"travel_style":"mixed","initiator_id":42}
```

EMPLOYEE omits it or provides their own id; another id is `403`. MANAGER, TRAVEL_MANAGER and ADMIN may select an existing active, verified and approved user. Response includes `initiator_id` and `created_by_id`.

`POST /applications` takes `{"request_id":123,"option_id":456}`. The option must belong to that request (`422`); employees can save only their own request (`403` otherwise), and a second application is `409`.
