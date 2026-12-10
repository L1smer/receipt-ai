from functools import lru_cache

from pydantic import PostgresDsn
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


@lru_cache
def get_settings() -> Settings:
    return Settings()
