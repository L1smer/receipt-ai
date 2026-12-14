"""Every reason the API refuses a request, in one place.

A refusal answers `{"detail": "<code>"}` with the code's HTTP status. The app keeps the same list,
`serverErrorCodes` in mobile/receipts-scanner/src/services/api/client.ts, and words each code for
the user (hooks/authMessages.ts). tests/test_errors.py fails when the two lists differ.
"""

from enum import StrEnum

from fastapi import HTTPException, status


class ErrorCode(StrEnum):
    # Sign-up
    EMAIL_TAKEN = "email_taken"
    PASSWORD_WEAK = "password_weak"
    # Log in and sessions
    LOGIN_WRONG = "login_wrong"
    REFRESH_INVALID = "refresh_invalid"
    NOT_AUTHENTICATED = "not_authenticated"
    # Any route
    TOO_MANY_REQUESTS = "too_many_requests"

    @property
    def status_code(self) -> int:
        return _STATUS[self]


_STATUS: dict[ErrorCode, int] = {
    ErrorCode.EMAIL_TAKEN: status.HTTP_409_CONFLICT,
    ErrorCode.PASSWORD_WEAK: status.HTTP_422_UNPROCESSABLE_CONTENT,
    ErrorCode.LOGIN_WRONG: status.HTTP_401_UNAUTHORIZED,
    ErrorCode.REFRESH_INVALID: status.HTTP_401_UNAUTHORIZED,
    ErrorCode.NOT_AUTHENTICATED: status.HTTP_401_UNAUTHORIZED,
    ErrorCode.TOO_MANY_REQUESTS: status.HTTP_429_TOO_MANY_REQUESTS,
}

# 401 answers tell the client how to authenticate (RFC 9110).
_BEARER = {"WWW-Authenticate": "Bearer"}


class ApiError(HTTPException):
    """Raise with a code; its status and body follow from the code."""

    def __init__(self, code: ErrorCode, *, retry_after: int | None = None) -> None:
        """`retry_after`: the seconds until the same request may work."""
        headers = dict(_BEARER) if code.status_code == status.HTTP_401_UNAUTHORIZED else {}
        if retry_after is not None:
            headers["Retry-After"] = str(retry_after)
        super().__init__(status_code=code.status_code, detail=code.value, headers=headers or None)
        self.code = code
