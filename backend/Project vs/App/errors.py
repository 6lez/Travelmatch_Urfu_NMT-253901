
import logging
import os
import sys
import time
from pathlib import Path
from uuid import uuid4

from fastapi import Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy.exc import SQLAlchemyError, IntegrityError, OperationalError
from starlette.exceptions import HTTPException as StarletteHTTPException


# Настройка журнала ошибок
logger = logging.getLogger("travelmatch")
logger.setLevel(logging.INFO)
logger.propagate = False

formatter = logging.Formatter("%(asctime)s | %(levelname)s | %(message)s")

if not any(getattr(h, "_travelmatch_file", False) for h in logger.handlers):
    handler = logging.FileHandler(
        os.getenv("LOG_FILE", str(Path(__file__).resolve().parent.parent / "travelmatch.log")),
        encoding="utf-8"
    )

    handler.setFormatter(formatter)
    handler._travelmatch_file = True
    logger.addHandler(handler)

if not any(getattr(h, "_travelmatch_console", False) for h in logger.handlers):
    console = logging.StreamHandler(sys.stderr)
    console.setLevel(logging.WARNING)
    console.setFormatter(formatter)
    console._travelmatch_console = True
    logger.addHandler(console)


def register_error_handlers(app):

    # Логирование запросов
    @app.middleware("http")
    async def log_requests(request: Request, call_next):
        request.state.request_id = uuid4().hex
        started = time.monotonic()
        try:
            response = await call_next(request)
        except Exception:
            logger.exception("request_id=%s %s %s -> 500", request.state.request_id,
                             request.method, request.url.path)
            raise
        logger.info("request_id=%s %s %s -> %s %.1fms", request.state.request_id,
                    request.method, request.url.path, response.status_code,
                    (time.monotonic() - started) * 1000)
        response.headers["X-Request-ID"] = request.state.request_id
        return response

    # HTTP-ошибки
    @app.exception_handler(StarletteHTTPException)
    async def http_error(request, exc):

        codes = {
            401: "UNAUTHORIZED",
            403: "FORBIDDEN",
            400: "BAD_REQUEST",
            404: "NOT_FOUND",
            409: "CONFLICT",
            422: "BUSINESS_RULE_VIOLATION",
            503: "SERVICE_UNAVAILABLE"
        }

        detail = exc.detail
        if isinstance(detail, dict) and "code" in detail:
            return JSONResponse(status_code=exc.status_code, headers=exc.headers, content=detail)
        return JSONResponse(
            status_code=exc.status_code,
            headers=exc.headers,
            content={
                "code": codes.get(
                    exc.status_code,
                    "HTTP_ERROR"
                ),
                "message": str(exc.detail)
            }
        )

    # Ошибки входных данных
    @app.exception_handler(RequestValidationError)
    async def validation_error(request, exc):

        errors = [
            {
                "field": ".".join(map(str, e["loc"])),
                "message": e["msg"]
            }
            for e in exc.errors()
        ]

        return JSONResponse(
            status_code=422,
            content={
                "code": "VALIDATION_ERROR",
                "message": "Некорректные данные",
                "errors": errors
            }
        )

    @app.exception_handler(IntegrityError)
    async def integrity_error(request, exc):
        logger.warning("Конфликт ограничений БД: %s", request.url.path)
        return JSONResponse(status_code=409, content={
            "code": "CONFLICT", "message": "Операция нарушает ограничения данных"})

    @app.exception_handler(OperationalError)
    async def operational_error(request, exc):
        logger.exception("База данных недоступна")
        return JSONResponse(status_code=503, headers={"Retry-After": "1"}, content={
            "code": "SERVICE_UNAVAILABLE", "message": "База данных временно недоступна"})

    # Ошибки базы данных
    @app.exception_handler(SQLAlchemyError)
    async def database_error(request, exc):

        logger.exception("Ошибка базы данных")

        return JSONResponse(
            status_code=500,
            content={
                "code": "DATABASE_ERROR",
                "message": "Ошибка работы с базой данных"
            }
        )

    # Прочие ошибки
    @app.exception_handler(Exception)
    async def internal_error(request, exc):

        logger.exception("Внутренняя ошибка сервера")

        return JSONResponse(
            status_code=500,
            content={
                "code": "INTERNAL_ERROR",
                "message": "Внутренняя ошибка сервера"
            }
        )
