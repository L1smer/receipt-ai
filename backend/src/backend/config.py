from datetime import timedelta
from functools import lru_cache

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

    # Signs the access tokens. Required: there is no safe default.
    secret_key: SecretStr
    access_token_minutes: int = 15
    refresh_token_days: int = 30

    @property
    def access_token_ttl(self) -> timedelta:
        return timedelta(minutes=self.access_token_minutes)

    @property
    def refresh_token_ttl(self) -> timedelta:
        return timedelta(days=self.refresh_token_days)


@lru_cache
def get_settings() -> Settings:
    return Settings()  # secret_key comes from the environment
