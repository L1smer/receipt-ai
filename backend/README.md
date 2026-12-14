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
`http://10.0.2.2:8000`, the app's default.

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
| Sign up | `POST /auth/signup` | Creates the account from a name, email and password, and returns tokens. |
| Log in | `POST /auth/token` | Tokens. The OAuth2 password form (`username` is the email), so `/docs` can log in. |
| Refresh | `POST /auth/refresh` | New tokens. The old refresh token stops working once the new one is used. |
| Log out | `POST /auth/logout` | Ends the phone's session. |
| Who am I | `GET /auth/me` | The account of the `Authorization: Bearer` access token. |
| Delete account | `DELETE /auth/me` | Deletes the account, its receipts and all its sessions for good. |

The backend sends no email, so nothing proves that an address belongs to the person who signs up
with it (ADR-009).

These follow the current FastAPI security tutorial:

- `pyjwt` creates and checks the access tokens (JWT, 15 minutes). Refresh tokens (30 days) are
  random, stored only as a hash.
- A phone can lose the answer to a refresh, in a tunnel for example. So the old token works again
  until its replacement is used (`replaced_by_id`), and asking again ends the lost replacement.
  Logging out ends both.
- `pwdlib[argon2]` hashes passwords with Argon2 (`PasswordHash.recommended()`). A password needs 8+
  characters, an upper and a lower case letter, a digit and a symbol, like the app's checklist.
- `python-multipart`, which the OAuth2 password form needs, comes with `fastapi[standard]`.

## Rate limits (`src/backend/rate_limit.py`)

| Route | Counted per | Limit |
| --- | --- | --- |
| `POST /auth/signup` | IP address | 10 per minute, 30 per hour |
| `POST /auth/token` | IP address | 20 per minute, 200 per hour |
| | IP address and email | 10 per 15 minutes |
| | Email, from any address | 300 per hour |
| `POST /auth/refresh`, `POST /auth/logout` | IP address | 60 per minute each |
| `GET /auth/me` | User | 60 per minute |
| `DELETE /auth/me` | User | 10 per minute |
| `POST /sync` | User | 120 per minute |

Over a limit, the answer is `429` with `{"detail": "too_many_requests"}` and a `Retry-After` header in
seconds. The two limits on an email go back to zero after the right password. `/health` and `/docs`
have no limit. The limit on an email from any address also locks out its owner when someone fills it,
so it is more than a few addresses can send, and its window is short. A new route in the auth or sync router needs one: `tests/test_rate_limit.py` checks.

When hosting the backend:

- Run one process. The counts are in its memory, so several processes would each allow the full
  limit, and a restart sets them to zero. For more processes, give `limiter` a shared storage (Redis).
- Behind a proxy, set `FORWARDED_ALLOW_IPS` to the proxy's address. Without it every user seems to
  have the proxy's address and they share one limit. Use `*` only if the proxy overwrites
  `X-Forwarded-For`: uvicorn then believes the first address in it, which a client can make up.

## Sync (`src/backend/sync/`)

The app works offline and keeps everything in SQLite. When it is online it calls `POST /sync` with
what changed on the phone and the change number of its last sync (`since`). The answer holds what
changed on the server after that, and the next `since`.

- Saved receipts travel whole, with their items and shop name. Photos stay on the phone.
- When two phones changed the same receipt or the settings, the newer `updated_at` wins. A delete is
  kept as a tombstone (`deleted_at`) so the other phones learn about it.
- The `change_number` sequence numbers every change, so what a phone downloads does not depend on
  phone clocks. Syncs of one user run one at a time, so no change number is skipped.
- A phone sends a refused request again, so one value the server refuses (`422`) stops all its syncs.
  When a limit in `sync/schemas.py` changes, change it in the app's `models/sync.ts` too.
- A receipt with an item id that another receipt has is skipped without an error.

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
