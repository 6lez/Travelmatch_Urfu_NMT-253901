"""Authentication endpoints for the phase 1/2 checkpoint."""
import hashlib
import os
import secrets
import logging
from urllib.parse import urlencode
from datetime import datetime, timedelta, timezone

import jwt
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pwdlib import PasswordHash
from sqlalchemy import select
from sqlalchemy.orm import Session

from .database import SessionLocal
from .models import OneTimeToken, RefreshSession, User, utc_now_naive
from .schemas import (ChangePasswordRequest, EmailRequest, LoginRequest, OneTimeTokenRequest,
                      RegisterRequest, ResetPasswordRequest, TokenResponse, UserRead, UserUpdate)

router = APIRouter(tags=["Authentication"])
bearer = HTTPBearer(auto_error=False)
password_hasher = PasswordHash.recommended()
ACCESS_SECONDS = 15 * 60
REFRESH_DAYS = 7
COOKIE_NAME = "travelmatch_refresh"
logger = logging.getLogger("travelmatch")


def get_db(request: Request):
    db = SessionLocal()
    try:
        yield db
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


def now() -> datetime:
    return utc_now_naive()


def normalized_email(email: str) -> str:
    value = email.strip().lower()
    if value.count("@") != 1 or value.startswith("@") or value.endswith("@"):
        raise HTTPException(422, {"code": "VALIDATION_ERROR", "message": "Некорректный email"})
    return value


def jwt_secret() -> str:
    secret = os.getenv("JWT_SECRET")
    if secret:
        return secret
    if os.getenv("APP_ENV", "development") == "production":
        raise RuntimeError("JWT_SECRET must be configured in production")
    return "development-only-change-me-not-for-production"


def user_out(user: User) -> UserRead:
    return UserRead.model_validate(user, from_attributes=True)


def make_access_token(user: User) -> str:
    issued = datetime.now(timezone.utc)
    return jwt.encode({"sub": str(user.id), "role": user.role, "iat": issued, "exp": issued + timedelta(seconds=ACCESS_SECONDS)}, jwt_secret(), algorithm="HS256")


def token_hash(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def issue_refresh(db: Session, user: User) -> str:
    raw = secrets.token_urlsafe(48)
    db.add(RefreshSession(user_id=user.id, token_hash=token_hash(raw), expires_at=now() + timedelta(days=REFRESH_DAYS)))
    return raw


def revoke_user_sessions(db: Session, user: User) -> None:
    for session in user.refresh_sessions:
        if not session.revoked_at:
            session.revoked_at = now()


def issue_one_time_token(db: Session, user: User, purpose: str, ttl: timedelta) -> str:
    raw = secrets.token_urlsafe(48)
    db.add(OneTimeToken(user_id=user.id, purpose=purpose, token_hash=token_hash(raw), expires_at=now() + ttl))
    return raw


def dev_link(path: str, token: str) -> None:
    """Never expose a one-time token in HTTP responses."""
    if os.getenv("APP_ENV") == "development" and os.getenv("DEV_EMAIL_MODE") == "log":
        frontend = os.getenv("FRONTEND_URL", "http://localhost:5173").rstrip("/")
        page = "verify-email" if "verify" in path else "reset-password"
        logger.warning("DEV_EMAIL_LINK %s/%s?%s", frontend, page, urlencode({"token": token}))


def consume_token(db: Session, raw: str, purpose: str) -> OneTimeToken:
    item = db.scalar(select(OneTimeToken).where(OneTimeToken.token_hash == token_hash(raw), OneTimeToken.purpose == purpose))
    if not item or item.used_at or item.expires_at <= now():
        raise HTTPException(400, {"code": "INVALID_OR_EXPIRED_TOKEN", "message": "Токен недействителен или истёк"})
    return item


def set_refresh_cookie(response: Response, token: str) -> None:
    response.set_cookie(COOKIE_NAME, token, max_age=REFRESH_DAYS * 86400, httponly=True, secure=os.getenv("APP_ENV") == "production", samesite="lax", path="/auth")


def clear_refresh_cookie(response: Response) -> None:
    response.delete_cookie(COOKIE_NAME, path="/auth", httponly=True, secure=os.getenv("APP_ENV") == "production", samesite="lax")


def ensure_allowed_origin(request: Request) -> None:
    origin = request.headers.get("origin")
    allowed = {x.strip() for x in os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000,http://127.0.0.1:3000").split(",")}
    if origin and origin not in allowed:
        raise HTTPException(403, {"code": "CSRF_ORIGIN_REJECTED", "message": "Недопустимый Origin"})


def current_user(credentials: HTTPAuthorizationCredentials | None = Depends(bearer), db: Session = Depends(get_db)) -> User:
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise HTTPException(401, {"code": "UNAUTHORIZED", "message": "Требуется Bearer token"}, headers={"WWW-Authenticate": "Bearer"})
    try:
        payload = jwt.decode(credentials.credentials, jwt_secret(), algorithms=["HS256"])
        user_id = int(payload["sub"])
    except (jwt.PyJWTError, KeyError, ValueError):
        raise HTTPException(401, {"code": "UNAUTHORIZED", "message": "Недействительный access token"}, headers={"WWW-Authenticate": "Bearer"})
    user = db.get(User, user_id)
    if not user or not user.is_active:
        raise HTTPException(401, {"code": "UNAUTHORIZED", "message": "Недействительный access token"})
    if not user.email_verified:
        raise HTTPException(403, {"code": "EMAIL_NOT_VERIFIED", "message": "Email не подтверждён"})
    if not user.is_approved:
        raise HTTPException(403, {"code": "ACCOUNT_NOT_APPROVED", "message": "Аккаунт ожидает одобрения"})
    return user


def require_role(*roles: str):
    def dependency(user: User = Depends(current_user)) -> User:
        if user.role not in roles:
            raise HTTPException(403, {"code": "FORBIDDEN", "message": "Недостаточно прав"})
        return user
    return dependency


@router.post("/auth/register", response_model=UserRead, status_code=201)
def register(data: RegisterRequest, db: Session = Depends(get_db)):
    email = normalized_email(data.email)
    if db.scalar(select(User.id).where(User.email == email)) is not None:
        raise HTTPException(409, {"code": "EMAIL_ALREADY_EXISTS", "message": "Пользователь с таким email уже существует"})
    user = User(email=email, password_hash=password_hasher.hash(data.password), first_name=data.first_name, last_name=data.last_name, middle_name=data.middle_name, role="EMPLOYEE", is_active=True, email_verified=False, is_approved=False)
    db.add(user)
    db.flush()
    raw = issue_one_time_token(db, user, "verify_email", timedelta(hours=24))
    db.commit()
    db.refresh(user)
    dev_link("/auth/verify-email", raw)
    return user_out(user)


@router.post("/auth/login", response_model=TokenResponse)
def login(data: LoginRequest, response: Response, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.email == normalized_email(data.email)))
    if not user or not password_hasher.verify(data.password, user.password_hash):
        raise HTTPException(401, {"code": "INVALID_CREDENTIALS", "message": "Неверный email или пароль"})
    if not user.is_active:
        raise HTTPException(403, {"code": "ACCOUNT_INACTIVE", "message": "Аккаунт деактивирован"})
    if not user.email_verified:
        raise HTTPException(403, {"code": "EMAIL_NOT_VERIFIED", "message": "Email не подтверждён"})
    if not user.is_approved:
        raise HTTPException(403, {"code": "ACCOUNT_NOT_APPROVED", "message": "Аккаунт ожидает одобрения"})
    refresh = issue_refresh(db, user)
    db.commit()
    set_refresh_cookie(response, refresh)
    return TokenResponse(access_token=make_access_token(user), expires_in=ACCESS_SECONDS, user=user_out(user))


@router.post("/auth/refresh", response_model=TokenResponse)
def refresh(request: Request, response: Response, db: Session = Depends(get_db)):
    ensure_allowed_origin(request)
    raw = request.cookies.get(COOKIE_NAME)
    session = db.scalar(select(RefreshSession).where(RefreshSession.token_hash == token_hash(raw or "")))
    if not raw or not session or session.revoked_at or session.expires_at <= now() or not session.user.is_active:
        raise HTTPException(401, {"code": "INVALID_REFRESH_TOKEN", "message": "Недействительный refresh token"})
    session.revoked_at = now()
    fresh = issue_refresh(db, session.user)
    db.commit()
    set_refresh_cookie(response, fresh)
    return TokenResponse(access_token=make_access_token(session.user), expires_in=ACCESS_SECONDS, user=user_out(session.user))


@router.post("/auth/logout", status_code=204)
def logout(request: Request, response: Response, db: Session = Depends(get_db)):
    ensure_allowed_origin(request)
    raw = request.cookies.get(COOKIE_NAME)
    if raw:
        session = db.scalar(select(RefreshSession).where(RefreshSession.token_hash == token_hash(raw)))
        if session and not session.revoked_at:
            session.revoked_at = now()
            db.commit()
    clear_refresh_cookie(response)
    response.status_code = 204
    return response

@router.get("/auth/sessions")
def sessions(request: Request, db: Session = Depends(get_db), user: User = Depends(current_user)):
    current = token_hash(request.cookies.get(COOKIE_NAME, ""))
    return [{"id": s.id, "created_at": s.created_at, "expires_at": s.expires_at, "is_current": s.token_hash == current} for s in user.refresh_sessions if not s.revoked_at and s.expires_at > now()]

@router.post("/auth/logout-other-sessions", status_code=204)
def logout_other_sessions(request: Request, db: Session = Depends(get_db), user: User = Depends(current_user)):
    raw = request.cookies.get(COOKIE_NAME)
    if not raw:
        raise HTTPException(401, {"code": "INVALID_REFRESH_TOKEN", "message": "Требуется текущая refresh-сессия"})
    current = token_hash(raw)
    if not any(s.token_hash == current and not s.revoked_at and s.expires_at > now() for s in user.refresh_sessions):
        raise HTTPException(401, {"code": "INVALID_REFRESH_TOKEN", "message": "Недействительная refresh-сессия"})
    for s in user.refresh_sessions:
        if s.token_hash != current and not s.revoked_at: s.revoked_at = now()
    db.commit()


@router.get("/users/me", response_model=UserRead)
def me(user: User = Depends(current_user)):
    return user_out(user)


@router.patch("/users/me", response_model=UserRead)
def update_me(data: UserUpdate, db: Session = Depends(get_db), user: User = Depends(current_user)):
    values = data.model_dump(exclude_unset=True)
    if not values:
        raise HTTPException(422, {"code": "VALIDATION_ERROR", "message": "Нет полей для изменения"})
    for name, value in values.items():
        setattr(user, name, value)
    db.commit()
    db.refresh(user)
    return user_out(user)


@router.post("/users/me/change-password", status_code=204)
def change_password(data: ChangePasswordRequest, db: Session = Depends(get_db), user: User = Depends(current_user)):
    if not password_hasher.verify(data.current_password, user.password_hash):
        raise HTTPException(401, {"code": "INVALID_CREDENTIALS", "message": "Неверный текущий пароль"})
    user.password_hash = password_hasher.hash(data.new_password)
    revoke_user_sessions(db, user)
    db.commit()


@router.post("/auth/verify-email")
def verify_email(data: OneTimeTokenRequest, db: Session = Depends(get_db)):
    item = consume_token(db, data.token, "verify_email")
    user = db.get(User, item.user_id)
    item.used_at = now()
    user.email_verified = True
    db.commit()
    return {"status": "verified"}


@router.post("/auth/resend-verification")
def resend_verification(data: EmailRequest, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.email == normalized_email(data.email)))
    if user and user.is_active and not user.email_verified:
        raw = issue_one_time_token(db, user, "verify_email", timedelta(hours=24))
        db.commit()
        dev_link("/auth/verify-email", raw)
    return {"message": "Если адрес зарегистрирован, письмо отправлено"}


@router.post("/auth/forgot-password")
def forgot_password(data: EmailRequest, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.email == normalized_email(data.email)))
    if user and user.is_active:
        raw = issue_one_time_token(db, user, "reset_password", timedelta(minutes=30))
        db.commit()
        dev_link("/auth/reset-password", raw)
    return {"message": "Если адрес зарегистрирован, письмо отправлено"}


@router.post("/auth/reset-password", status_code=204)
def reset_password(data: ResetPasswordRequest, db: Session = Depends(get_db)):
    item = consume_token(db, data.token, "reset_password")
    user = db.get(User, item.user_id)
    item.used_at = now()
    user.password_hash = password_hasher.hash(data.new_password)
    revoke_user_sessions(db, user)
    db.commit()
