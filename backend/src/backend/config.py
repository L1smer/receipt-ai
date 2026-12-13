from datetime import timedelta
from functools import lru_cache
from typing import Literal

from pydantic import PostgresDsn, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Read from the environment, or from `backend/.env` in development (see `.env.example`)."""

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    # Matches the local database in docker-compose.yml.
    database_url: PostgresDsn = PostgresDsn(
        "postgresql+psycopg://receipts:receipts@localhost:5432/receipts"
    )
    # Logs every SQL statement. Development only.
    database_echo: bool = False

    # Signs the access tokens and the email codes. Required: there is no safe default.
    secret_key: SecretStr
    access_token_minutes: int = 15
    refresh_token_days: int = 30

    # Sign-up: the 6-digit code that proves the email.
    code_minutes: int = 10
    code_attempts: int = 5
    code_resend_seconds: int = 60
    # How long a proven email may wait for its password (step 3).
    signup_minutes: int = 30

    # "console" writes each email, code included, to the log. Development only.
    email_backend: Literal["console", "smtp"] = "console"
    email_from: str = "Pina <pina@receipts.local>"
    smtp_host: str = "localhost"
    smtp_port: int = 1025
    smtp_username: str | None = None
    smtp_password: SecretStr | None = None
    smtp_starttls: bool = False

    @property
    def access_token_ttl(self) -> timedelta:
        return timedelta(minutes=self.access_token_minutes)

    @property
    def refresh_token_ttl(self) -> timedelta:
        return timedelta(days=self.refresh_token_days)


@lru_cache
def get_settings() -> Settings:
    return Settings()  # secret_key comes from the environment
