
from contextlib import asynccontextmanager

from .crud import router as crud_router

from fastapi import FastAPI, Depends, HTTPException
from sqlalchemy import text
from sqlalchemy.orm import Session

from .database import Base, engine
from . import models

from .trips import router as trips_router
from .auth import router as auth_router
from .admin import router as admin_router
from .personal import router as personal_router
from .employees import router as employees_router


from .errors import register_error_handlers
from .queries import router as queries_router
from .crud import get_db
from fastapi.middleware.cors import CORSMiddleware
import os

@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    yield

app = FastAPI(
    title="TravelMatch API",
    description="Сервис подбора корпоративных поездок",
    lifespan=lifespan
)

app.include_router(crud_router)
app.include_router(trips_router)
app.include_router(queries_router)
app.include_router(auth_router)
app.include_router(admin_router)
app.include_router(personal_router)
app.include_router(employees_router)
register_error_handlers(app)



@app.get("/")
def home():
    return {"message": "TravelMatch API"}

@app.get("/health")
def health(db: Session = Depends(get_db)):
    try:
        db.execute(text("SELECT 1"))
    except Exception:
        raise HTTPException(
            status_code=503,
            detail="Database unavailable"
        )

    return {
        "status": "ok",
        "database": "ok"
    }

# Wrap the whole ASGI app so even unhandled 500 responses carry CORS headers.
api = app
app = CORSMiddleware(
    api,
    allow_origins=[origin.strip() for origin in os.getenv(
        "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000,http://127.0.0.1:3000"
    ).split(",") if origin.strip()],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization", "X-Request-ID"],
    expose_headers=["X-Request-ID"],
)
