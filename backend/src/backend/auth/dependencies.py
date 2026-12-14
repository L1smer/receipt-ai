from typing import Annotated

from fastapi import Depends
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session

from backend.auth.security import read_access_token
from backend.config import Settings, get_settings
from backend.db import get_session
from backend.errors import ApiError, ErrorCode
from backend.models import User

# Also gives /docs its "Authorize" button. A missing token is refused below, with our own code.
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/token", auto_error=False)


def current_user(
    token: Annotated[str | None, Depends(oauth2_scheme)],
    db: Annotated[Session, Depends(get_session)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> User:
    """The user of the `Authorization: Bearer <access token>` header."""
    secret = settings.secret_key.get_secret_value()
    user_id = read_access_token(token, secret) if token else None
    user = db.get(User, user_id) if user_id else None
    if user is None:
        raise ApiError(ErrorCode.NOT_AUTHENTICATED)
    return user


CurrentUser = Annotated[User, Depends(current_user)]
