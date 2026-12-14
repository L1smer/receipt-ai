"""Sign up, log in, refresh, log out and delete the account.

A refused request raises ApiError with an ErrorCode: see backend/errors.py.
"""

from typing import Annotated

from fastapi import APIRouter, Depends, Request, Response, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from backend import rate_limit
from backend.auth import security
from backend.auth.dependencies import CurrentUser
from backend.auth.schemas import Account, Refresh, Signup, Tokens
from backend.config import Settings, get_settings
from backend.db import get_session
from backend.errors import ApiError, ErrorCode
from backend.models import NEVER, RefreshToken, User, utcnow

router = APIRouter(prefix="/auth", tags=["auth"])

Db = Annotated[Session, Depends(get_session)]
Config = Annotated[Settings, Depends(get_settings)]


def account_of(user: User) -> Account:
    return Account(id=user.id, email=user.email, name=user.display_name)


def issue_tokens(
    db: Session, user: User, settings: Settings, replaces: RefreshToken | None = None
) -> Tokens:
    """A new access token and refresh token. The caller commits."""
    refresh_token = security.new_token()
    row = RefreshToken(
        user_id=user.id,
        token_hash=security.hash_token(refresh_token),
        expires_at=utcnow() + settings.refresh_token_ttl,
    )
    db.add(row)
    if replaces is not None:
        db.flush()  # The new row must exist before the old one can point at it.
        replaces.replaced_by_id = row.id
    return Tokens(
        access_token=security.create_access_token(
            user.id, settings.secret_key.get_secret_value(), settings.access_token_ttl
        ),
        expires_in=int(settings.access_token_ttl.total_seconds()),
        refresh_token=refresh_token,
        account=account_of(user),
    )


def find_refresh_token(db: Session, refresh_token: str) -> RefreshToken | None:
    """Locked, so a refresh and a log out of one phone run one after the other."""
    return db.scalar(
        select(RefreshToken)
        .where(RefreshToken.token_hash == security.hash_token(refresh_token))
        .with_for_update()
    )


def unused_replacement(db: Session, token: RefreshToken) -> RefreshToken | None:
    """The token this one was swapped for, if nobody used it: the phone may never have got it."""
    if token.replaced_by_id is None:
        return None
    return db.scalar(
        select(RefreshToken)
        .where(RefreshToken.id == token.replaced_by_id, RefreshToken.used_at.is_(None))
        .with_for_update()
    )


@router.post(
    "/signup",
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(rate_limit.sign_up)],
)
def sign_up(body: Signup, db: Db, settings: Config) -> Tokens:
    """Creates the account and signs it in. Nothing checks that the email is the user's own."""
    if security.broken_password_rules(body.password):
        raise ApiError(ErrorCode.PASSWORD_WEAK)
    if db.scalar(select(User.id).where(User.email == body.email)):
        raise ApiError(ErrorCode.EMAIL_TAKEN)

    user = User(
        email=body.email,
        password_hash=security.hash_password(body.password),
        display_name=body.name,
        # Defaults, older than any change: the phone that signs up sends its own, and they win.
        settings_updated_at=NEVER,
    )
    db.add(user)
    try:
        db.flush()
    except IntegrityError as error:
        # Another request took the email since the check above.
        db.rollback()
        raise ApiError(ErrorCode.EMAIL_TAKEN) from error
    tokens = issue_tokens(db, user, settings)
    db.commit()
    return tokens


@router.post("/token", dependencies=[Depends(rate_limit.log_in)])
def log_in(
    request: Request,
    form: Annotated[OAuth2PasswordRequestForm, Depends()],
    db: Db,
    settings: Config,
) -> Tokens:
    """Log in with the email as `username`. The OAuth2 password form, so /docs can log in too."""
    email = form.username.strip().lower()
    # Counted for an unknown email too, so the limit does not tell which emails have an account.
    tries = rate_limit.PasswordTries(request, email)
    tries.count()
    user = db.scalar(select(User).where(User.email == email))
    # Checked even for an unknown email: the same answer, after the same time.
    ok, new_hash = security.check_password(form.password, user.password_hash if user else None)
    if user is None or not ok:
        raise ApiError(ErrorCode.LOGIN_WRONG)
    tries.reset()
    if new_hash:
        user.password_hash = new_hash
    tokens = issue_tokens(db, user, settings)
    db.commit()
    return tokens


@router.post("/refresh", dependencies=[Depends(rate_limit.refresh)])
def refresh(body: Refresh, db: Db, settings: Config) -> Tokens:
    """New tokens for a refresh token, which stops working once the new one is used."""
    token = find_refresh_token(db, body.refresh_token)
    now = utcnow()
    if token is None or now >= token.expires_at:
        raise ApiError(ErrorCode.REFRESH_INVALID)
    if token.used_at is None:
        token.used_at = now
    else:
        # The phone lost the last answer and asks again. What that answer held must stop working.
        lost = unused_replacement(db, token)
        if lost is None:
            raise ApiError(ErrorCode.REFRESH_INVALID)
        lost.used_at = now
    tokens = issue_tokens(db, db.get_one(User, token.user_id), settings, replaces=token)
    db.commit()
    return tokens


@router.post(
    "/logout",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(rate_limit.log_out)],
)
def log_out(body: Refresh, db: Db) -> Response:
    """Ends the phone's session. The same answer whether or not the token was valid."""
    token = find_refresh_token(db, body.refresh_token)
    if token is not None:
        # After a lost answer, the replacement is what keeps the session open.
        last = token if token.used_at is None else unused_replacement(db, token)
        if last is not None:
            last.used_at = utcnow()
            db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/me", dependencies=[Depends(rate_limit.me)])
def me(user: CurrentUser) -> Account:
    return account_of(user)


@router.delete(
    "/me",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(rate_limit.delete_account)],
)
def delete_account(user: CurrentUser, db: Db) -> Response:
    """Deletes the account for good. The database deletes its receipts and sessions with it."""
    db.delete(user)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
