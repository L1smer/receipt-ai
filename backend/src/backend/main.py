from fastapi import FastAPI

from backend.auth.router import router as auth_router
from backend.sync.router import router as sync_router

app = FastAPI(title="Receipts scanner")
app.include_router(auth_router)
app.include_router(sync_router)


@app.get("/health", include_in_schema=False)
def health() -> dict[str, str]:
    return {"status": "ok"}
