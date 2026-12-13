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
    SIGNUP_BUSY = "signup_busy"
    EMAIL_UNAVAILABLE = "email_unavailable"
    CODE_WRONG = "code_wrong"
    CODE_EXPIRED = "code_expired"
    CODE_LOCKED = "code_locked"
    SIGNUP_EXPIRED = "signup_expired"
    PASSWORD_WEAK = "password_weak"
    # Log in and sessions
    LOGIN_WRONG = "login_wrong"
    REFRESH_INVALID = "refresh_invalid"
    NOT_AUTHENTICATED = "not_authenticated"

    @property
    def status_code(self) -> int:
        return _STATUS[self]


_STATUS: dict[ErrorCode, int] = {
    ErrorCode.EMAIL_TAKEN: status.HTTP_409_CONFLICT,
    ErrorCode.SIGNUP_BUSY: status.HTTP_409_CONFLICT,
    ErrorCode.EMAIL_UNAVAILABLE: status.HTTP_503_SERVICE_UNAVAILABLE,
    ErrorCode.CODE_WRONG: status.HTTP_400_BAD_REQUEST,
    ErrorCode.CODE_EXPIRED: status.HTTP_400_BAD_REQUEST,
    ErrorCode.CODE_LOCKED: status.HTTP_400_BAD_REQUEST,
    ErrorCode.SIGNUP_EXPIRED: status.HTTP_400_BAD_REQUEST,
    ErrorCode.PASSWORD_WEAK: status.HTTP_422_UNPROCESSABLE_CONTENT,
    ErrorCode.LOGIN_WRONG: status.HTTP_401_UNAUTHORIZED,
    ErrorCode.REFRESH_INVALID: status.HTTP_401_UNAUTHORIZED,
    ErrorCode.NOT_AUTHENTICATED: status.HTTP_401_UNAUTHORIZED,
}

# 401 answers tell the client how to authenticate (RFC 9110).
_BEARER = {"WWW-Authenticate": "Bearer"}


class ApiError(HTTPException):
    """Raise with a code; its status and body follow from the code."""

    def __init__(self, code: ErrorCode) -> None:
        unauthorized = code.status_code == status.HTTP_401_UNAUTHORIZED
        super().__init__(
            status_code=code.status_code,
            detail=code.value,
            headers=_BEARER if unauthorized else None,
        )
        self.code = code
