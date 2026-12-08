from collections.abc import Mapping, Sequence
from http import HTTPStatus
from typing import Any

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException


class ApiError(Exception):
    """Raise from routes/services for an enveloped error (404 not_found, 409 conflicts, 502 ...)."""

    def __init__(
        self, status_code: int, code: str, message: str, details: dict | None = None
    ) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.code = code
        self.message = message
        self.details = details or {}


def error_body(code: str, message: str, details: dict | None = None) -> dict:
    return {"error": {"code": code, "message": message, "details": details or {}}}


_LOCATIONS = ("body", "query", "path", "header", "cookie")


def field_name(loc: Sequence[str | int]) -> str:
    parts = list(loc)
    if not parts:
        return "request"
    first = parts[0]
    rest = parts[1:] if first in _LOCATIONS else parts
    if not rest:
        return "body" if first == "body" else str(first)
    return ".".join(str(part) for part in rest)


def validation_fields(errors: Sequence[Mapping[str, Any]]) -> dict[str, str]:
    fields: dict[str, str] = {}
    for error in errors:
        if error["type"] == "json_invalid":
            name, message = "body", "Invalid JSON"
        else:
            name = field_name(error["loc"])
            message = str(error["msg"]).removeprefix("Value error, ")
        fields.setdefault(name, message)
    return fields


STATUS_CODES: dict[int, str] = {
    400: "bad_request",
    404: "not_found",
    405: "method_not_allowed",
    409: "conflict",
    413: "payload_too_large",
    415: "unsupported_media_type",
    429: "too_many_requests",
    500: "internal_error",
    502: "bad_gateway",
    503: "service_unavailable",
}


def code_for_status(status_code: int) -> str:
    return STATUS_CODES.get(status_code, "http_error")


def register_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(RequestValidationError)
    async def validation_error_handler(request: Request, exc: RequestValidationError):
        return JSONResponse(
            status_code=400,
            content=error_body(
                "validation_error",
                "Request validation failed",
                {"fields": validation_fields(exc.errors())},
            ),
        )

    @app.exception_handler(HTTPException)
    async def http_error_handler(request: Request, exc: HTTPException):
        if isinstance(exc.detail, str) and exc.detail:
            message = exc.detail
        else:
            try:
                message = HTTPStatus(exc.status_code).phrase
            except ValueError:
                message = "Error"
        return JSONResponse(
            status_code=exc.status_code,
            content=error_body(code_for_status(exc.status_code), message),
            headers=exc.headers,
        )

    @app.exception_handler(ApiError)
    async def api_error_handler(request: Request, exc: ApiError):
        return JSONResponse(
            status_code=exc.status_code,
            content=error_body(exc.code, exc.message, exc.details),
        )

    @app.exception_handler(Exception)
    async def unhandled_error_handler(request: Request, exc: Exception):
        return JSONResponse(
            status_code=500,
            content=error_body("internal_error", "Internal server error"),
        )
