"""Sign-up in three steps (name and email, code, password), log in, refresh and log out.

A refused request raises ApiError with an ErrorCode: see backend/errors.py.
"""

import hmac
import math
from datetime import timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, Response, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from backend.auth import security
from backend.auth.dependencies import CurrentUser
from backend.auth.email import EmailError, EmailSender, code_email, get_email_sender
from backend.auth.schemas import (
    Account,
    CodeSent,
    Refresh,
    SignupComplete,
    SignupStart,
    SignupVerified,
    SignupVerify,
    Tokens,
)
from backend.config import Settings, get_settings
from backend.db import get_session
from backend.errors import ApiError, ErrorCode
from backend.models import NEVER, PendingSignup, RefreshToken, User, utcnow

router = APIRouter(prefix="/auth", tags=["auth"])

Db = Annotated[Session, Depends(get_session)]
Config = Annotated[Settings, Depends(get_settings)]
Mailer = Annotated[EmailSender, Depends(get_email_sender)]


def account_of(user: User) -> Account:
    return Account(id=user.id, email=user.email, name=user.display_name)


def issue_tokens(db: Session, user: User, settings: Settings) -> Tokens:
    """A new access token and refresh token. The caller commits."""
    refresh_token = security.new_token()
    db.add(
        RefreshToken(
            user_id=user.id,
            token_hash=security.hash_token(refresh_token),
            expires_at=utcnow() + settings.refresh_token_ttl,
        )
    )
    return Tokens(
        access_token=security.create_access_token(
            user.id, settings.secret_key.get_secret_value(), settings.access_token_ttl
        ),
        expires_in=int(settings.access_token_ttl.total_seconds()),
        refresh_token=refresh_token,
        account=account_of(user),
    )


@router.post("/signup", status_code=status.HTTP_202_ACCEPTED)
def start_signup(body: SignupStart, db: Db, settings: Config, mailer: Mailer) -> CodeSent:
    """Step 1: emails a 6-digit code. Asked again too soon, it keeps the code already sent."""
    if db.scalar(select(User.id).where(User.email == body.email)):
        raise ApiError(ErrorCode.EMAIL_TAKEN)

    now = utcnow()
    pending = db.get(PendingSignup, body.email, with_for_update=True)
    if pending is None:
        pending = PendingSignup(email=body.email)
        db.add(pending)
    else:
        wait = settings.code_resend_seconds - (now - pending.code_sent_at).total_seconds()
        # A used code proved the email already, so a new one may go out at once.
        if wait > 0 and pending.code_hash is not None:
            pending.display_name, pending.weekly_summary = body.name, body.weekly_summary
            db.commit()
            return CodeSent(resend_in=math.ceil(wait))

    code = security.new_code()
    pending.display_name, pending.weekly_summary = body.name, body.weekly_summary
    pending.code_hash = security.hash_code(settings.secret_key.get_secret_value(), body.email, code)
    pending.code_sent_at = now
    pending.code_expires_at = now + timedelta(minutes=settings.code_minutes)
    pending.wrong_codes = 0
    pending.signup_token_hash = pending.signup_expires_at = None
    try:
        # Written first, so a second request for this email fails before an email goes out.
        db.flush()
        mailer.send(body.email, *code_email(body.name, code, settings.code_minutes))
    except IntegrityError as error:
        db.rollback()
        raise ApiError(ErrorCode.SIGNUP_BUSY) from error
    except EmailError as error:
        db.rollback()
        raise ApiError(ErrorCode.EMAIL_UNAVAILABLE) from error
    db.commit()
    return CodeSent(resend_in=settings.code_resend_seconds)


@router.post("/signup/verify")
def verify_signup(body: SignupVerify, db: Db, settings: Config) -> SignupVerified:
    """Step 2: the right code proves the email. Five wrong codes and a new one is needed."""
    pending = db.get(PendingSignup, body.email, with_for_update=True)
    if pending is None or pending.code_hash is None:
        raise ApiError(ErrorCode.CODE_WRONG)
    now = utcnow()
    if now >= pending.code_expires_at:
        raise ApiError(ErrorCode.CODE_EXPIRED)
    if pending.wrong_codes >= settings.code_attempts:
        raise ApiError(ErrorCode.CODE_LOCKED)

    expected = security.hash_code(settings.secret_key.get_secret_value(), body.email, body.code)
    if not hmac.compare_digest(pending.code_hash, expected):
        pending.wrong_codes += 1
        db.commit()
        locked = pending.wrong_codes >= settings.code_attempts
        raise ApiError(ErrorCode.CODE_LOCKED if locked else ErrorCode.CODE_WRONG)

    signup_token = security.new_token()
    pending.code_hash = None
    pending.signup_token_hash = security.hash_token(signup_token)
    pending.signup_expires_at = now + timedelta(minutes=settings.signup_minutes)
    db.commit()
    return SignupVerified(signup_token=signup_token)


@router.post("/signup/complete", status_code=status.HTTP_201_CREATED)
def complete_signup(body: SignupComplete, db: Db, settings: Config) -> Tokens:
    """Step 3: sets the password, creates the account and signs it in."""
    pending = db.scalar(
        select(PendingSignup)
        .where(PendingSignup.signup_token_hash == security.hash_token(body.signup_token))
        .with_for_update()
    )
    now = utcnow()
    if pending is None or pending.signup_expires_at is None or now >= pending.signup_expires_at:
        raise ApiError(ErrorCode.SIGNUP_EXPIRED)
    if security.broken_password_rules(body.password):
        raise ApiError(ErrorCode.PASSWORD_WEAK)

    user = User(
        email=pending.email,
        password_hash=security.hash_password(body.password),
        weekly_summary=pending.weekly_summary,
        display_name=pending.display_name,
        # Defaults, older than any change: the phone that signs up sends its own, and they win.
        settings_updated_at=NEVER,
    )
    db.add(user)
    db.delete(pending)
    try:
        db.flush()
    except IntegrityError as error:
        db.rollback()
        raise ApiError(ErrorCode.EMAIL_TAKEN) from error
    tokens = issue_tokens(db, user, settings)
    db.commit()
    return tokens


@router.post("/token")
def log_in(
    form: Annotated[OAuth2PasswordRequestForm, Depends()], db: Db, settings: Config
) -> Tokens:
    """Log in with the email as `username`. The OAuth2 password form, so /docs can log in too."""
    email = form.username.strip().lower()
    user = db.scalar(select(User).where(User.email == email))
    # Checked even for an unknown email: the same answer, after the same time.
    ok, new_hash = security.check_password(form.password, user.password_hash if user else None)
    if user is None or not ok:
        raise ApiError(ErrorCode.LOGIN_WRONG)
    if new_hash:
        user.password_hash = new_hash
    tokens = issue_tokens(db, user, settings)
    db.commit()
    return tokens


@router.post("/refresh")
def refresh(body: Refresh, db: Db, settings: Config) -> Tokens:
    """New tokens for a refresh token, which then stops working."""
    token = db.scalar(
        select(RefreshToken)
        .where(RefreshToken.token_hash == security.hash_token(body.refresh_token))
        .with_for_update()
    )
    now = utcnow()
    if token is None or token.used_at is not None or now >= token.expires_at:
        raise ApiError(ErrorCode.REFRESH_INVALID)
    token.used_at = now
    tokens = issue_tokens(db, db.get_one(User, token.user_id), settings)
    db.commit()
    return tokens


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def log_out(body: Refresh, db: Db) -> Response:
    """Ends the phone's session. The same answer whether or not the token was valid."""
    token = db.scalar(
        select(RefreshToken).where(
            RefreshToken.token_hash == security.hash_token(body.refresh_token)
        )
    )
    if token is not None and token.used_at is None:
        token.used_at = utcnow()
        db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/me")
def me(user: CurrentUser) -> Account:
    return account_of(user)
