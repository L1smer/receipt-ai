import uuid
from typing import Annotated

from pydantic import AfterValidator, BaseModel, EmailStr, Field, StringConstraints

from backend.auth.security import PASSWORD_MAX_LENGTH

Email = Annotated[EmailStr, AfterValidator(str.lower)]
Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=50)]
Password = Annotated[str, Field(max_length=PASSWORD_MAX_LENGTH)]


class SignupStart(BaseModel):
    name: Name
    email: Email
    weekly_summary: bool


class CodeSent(BaseModel):
    resend_in: int = Field(description="Seconds until another code can be sent.")


class SignupVerify(BaseModel):
    email: Email
    code: Annotated[str, StringConstraints(pattern=r"^\d{6}$")]


class SignupVerified(BaseModel):
    signup_token: str = Field(description="Proves the email in step 3.")


class SignupComplete(BaseModel):
    signup_token: str
    password: Password


class Refresh(BaseModel):
    refresh_token: str


class Account(BaseModel):
    id: uuid.UUID
    email: str
    name: str


class Tokens(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int = Field(description="Seconds until the access token expires.")
    refresh_token: str
    account: Account
