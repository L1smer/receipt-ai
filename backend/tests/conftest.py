"""The tests use a real PostgreSQL database: `receipts_test`, or TEST_DATABASE_URL.

Its tables are rebuilt from the migrations at the start of each run.
"""

import os

import pytest
from sqlalchemy import create_engine, make_url, text
from sqlalchemy.exc import OperationalError

TEST_DATABASE_URL = os.environ.get(
    "TEST_DATABASE_URL", "postgresql+psycopg://receipts:receipts@localhost:5432/receipts_test"
)
# The app reads its settings once, so they are set before it is imported.
os.environ["DATABASE_URL"] = TEST_DATABASE_URL
os.environ["SECRET_KEY"] = "a-test-secret-that-is-long-enough-for-hs256"

from alembic import command  # noqa: E402
from alembic.config import Config  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from backend.db import engine  # noqa: E402
from backend.main import app  # noqa: E402
from backend.rate_limit import limiter  # noqa: E402


def create_test_database() -> None:
    """Docker's user may create databases; a native install has it from scripts/."""
    url = make_url(TEST_DATABASE_URL)
    try:
        with engine.connect():
            return
    except OperationalError:
        pass
    admin = create_engine(url.set(database="postgres"), isolation_level="AUTOCOMMIT")
    with admin.connect() as connection:
        connection.execute(text(f'CREATE DATABASE "{url.database}"'))
    admin.dispose()


@pytest.fixture(scope="session", autouse=True)
def migrated_database() -> None:
    create_test_database()
    config = Config(toml_file="pyproject.toml")
    command.downgrade(config, "base")
    command.upgrade(config, "head")


@pytest.fixture(autouse=True)
def empty_tables() -> None:
    with engine.begin() as connection:
        connection.execute(text("TRUNCATE users CASCADE"))


@pytest.fixture(autouse=True)
def fresh_rate_limits() -> None:
    limiter.storage.reset()


@pytest.fixture
def client() -> TestClient:
    return TestClient(app)
