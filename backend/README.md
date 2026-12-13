# Backend

FastAPI service for the receipts scanner: user accounts, and sync for the offline-first app. Later
also the cloud fallback for parsing (ADR-006). Data is stored in PostgreSQL.

## Setup

Requirements: Python 3.12, [uv](https://docs.astral.sh/uv/) and PostgreSQL 17 or newer, from
Docker or installed.

```sh
# With Docker, from the repository root: creates the receipts user and database
docker compose up -d db
# Without Docker, once, as the PostgreSQL superuser (from backend/):
psql -U postgres -h localhost -f scripts/create_local_db.sql

# from backend/
uv sync
cp .env.example .env        # then set SECRET_KEY
uv run alembic upgrade head # apply the migrations
uv run uvicorn backend.main:app --reload --reload-dir src
```

The API is on http://localhost:8000, with its docs at `/docs`. The Android emulator reaches it at
`http://10.0.2.2:8000`, the app's default. With `EMAIL_BACKEND=console` the sign-up code is printed
in the server log.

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

## Accounts (`src/backend/auth/`)

| Step | Endpoint | Answer |
| --- | --- | --- |
| 1. Name and email | `POST /auth/signup` | Emails a 6-digit code; `resend_in` seconds until another can go out. |
| 2. Code | `POST /auth/signup/verify` | A `signup_token`. A code lasts 10 minutes and allows 5 tries. |
| 3. Password | `POST /auth/signup/complete` | Creates the account and returns tokens. |
| Log in | `POST /auth/token` | Tokens. The OAuth2 password form (`username` is the email), so `/docs` can log in. |
| Refresh | `POST /auth/refresh` | New tokens. Each refresh token works once. |
| Log out | `POST /auth/logout` | Ends the phone's session. |
| Who am I | `GET /auth/me` | The account of the `Authorization: Bearer` access token. |

These follow the current FastAPI security tutorial:

- `pyjwt` creates and checks the access tokens (JWT, 15 minutes). Refresh tokens (30 days) are
  random, stored only as a hash.
- `pwdlib[argon2]` hashes passwords with Argon2 (`PasswordHash.recommended()`). A password needs 8+
  characters, an upper and a lower case letter, a digit and a symbol, like the app's checklist.
- `python-multipart`, which the OAuth2 password form needs, comes with `fastapi[standard]`.

## Sync (`src/backend/sync/`)

The app works offline and keeps everything in SQLite. When it is online it calls `POST /sync` with
what changed on the phone and the change number of its last sync (`since`). The answer holds what
changed on the server after that, and the next `since`.

- Saved receipts travel whole, with their items and shop name. Photos stay on the phone.
- When two phones changed the same receipt or the settings, the newer `updated_at` wins. A delete is
  kept as a tombstone (`deleted_at`) so the other phones learn about it.
- The `change_number` sequence numbers every change, so what a phone downloads does not depend on
  phone clocks. Syncs of one user run one at a time, so no change number is skipped.

## Errors

A refused request answers `{"detail": "<code>"}`. The codes and their HTTP statuses are the
`ErrorCode` enum in `src/backend/errors.py`; raise `ApiError(ErrorCode.X)`. The app keeps the same
list in `services/api/client.ts`, and `tests/test_errors.py` fails when the two differ.

## Checks

The same checks run in CI:

```sh
uv run ruff check .
uv run ruff format --check .
uv run mypy src
uv run pytest   # needs PostgreSQL: the receipts_test database, or TEST_DATABASE_URL
```
