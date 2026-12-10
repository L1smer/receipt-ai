# Backend

FastAPI service for the receipts scanner: the cloud fallback for parsing (ADR-006) and, later, user
accounts and sync for the local-first app. Data is stored in PostgreSQL.

## Setup

Requirements: Python 3.12, [uv](https://docs.astral.sh/uv/) and Docker.

```sh
# from the repository root: start the local PostgreSQL database
docker compose up -d db

# from backend/
uv sync
cp .env.example .env        # optional: the defaults already match docker-compose.yml
uv run alembic upgrade head # apply the migrations
```

## Database

- PostgreSQL 17 runs in Docker (`docker-compose.yml`). The connection settings are read from the
  environment or `backend/.env`: see `.env.example` and `src/backend/config.py`.
- SQLAlchemy 2 with the psycopg 3 driver. Table models inherit from `Base` in `src/backend/db.py`.
  Endpoints get a session with the `get_session` dependency.
- Alembic manages the schema. Its settings are in `[tool.alembic]` in `pyproject.toml`, and the
  migrations are in `migrations/versions/`.

```sh
uv run alembic revision --autogenerate -m "add users"  # after changing models: review the file!
uv run alembic upgrade head                            # apply
uv run alembic downgrade -1                            # undo the last migration
uv run alembic upgrade head --sql                      # print the SQL without running it
```

New table models must be imported in `migrations/env.py` (or in a module it imports) before
`target_metadata`, or autogenerate will not see them.

## Auth libraries

These follow the current FastAPI security tutorial:

- `pyjwt` creates and checks the JWT access tokens.
- `pwdlib[argon2]` hashes passwords with Argon2 (`PasswordHash.recommended()`).
- `python-multipart`, which the OAuth2 password form needs, comes with `fastapi[standard]`.

## Checks

The same checks run in CI:

```sh
uv run ruff check .
uv run ruff format --check .
uv run mypy src
```
