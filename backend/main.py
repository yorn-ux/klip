import logging

from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
import hmac

from sqlalchemy import inspect, text
from sqlalchemy.orm import Session

from app import admin, auth, deals, files, payouts, ratelimit, site
from app.config import CORS_ORIGINS, CRON_SECRET
from app.db import Base, engine, get_db

logging.basicConfig(level=logging.INFO)

# Gunicorn starts several workers at once: only one may create tables at a time
with engine.begin() as connection:
    if connection.dialect.name == "postgresql":
        connection.execute(text("SELECT pg_advisory_xact_lock(727001)"))
    Base.metadata.create_all(connection)
    # create_all never changes a table that already exists, so new columns are added here
    existing = {c["name"] for c in inspect(connection).get_columns("accounts")}
    for column, kind in (("totp_secret", "VARCHAR(64)"), ("totp_on", "BOOLEAN DEFAULT FALSE"), ("totp_last", "INTEGER")):
        if column not in existing:
            connection.execute(text(f"ALTER TABLE accounts ADD COLUMN {column} {kind}"))

app = FastAPI(title="Klip", docs_url=None, redoc_url=None)


@app.middleware("http")
async def secure(request: Request, call_next):
    response = await ratelimit.limit(request, call_next)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    response.headers["Cache-Control"] = "no-store"
    return response


# Added last so that it also covers "too many requests" answers
app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_methods=["GET", "POST"],
    allow_headers=["Authorization", "Content-Type"],
    max_age=7200,  # the browser remembers the permission check, so it is not repeated before every request
)
app.include_router(auth.router, prefix="/api/v1")
app.include_router(deals.router, prefix="/api/v1")
app.include_router(admin.router, prefix="/api/v1")
app.include_router(files.router, prefix="/api/v1")
app.include_router(payouts.router, prefix="/api/v1")


@app.get("/api/v1/site")
def site_info(db: Session = Depends(get_db)):
    return {"announcement": site.get(db, "announcement"), "signups_open": site.get(db, "signups_open") == "1"}


@app.post("/api/v1/internal/sweep")
def run_sweep(request: Request, db: Session = Depends(get_db)):
    """Called on a timer by a free cron service, with the header X-Cron-Secret."""
    given = request.headers.get("X-Cron-Secret", "")
    if not CRON_SECRET or not hmac.compare_digest(given, CRON_SECRET):
        raise HTTPException(404, "Not found")
    return {"checked": deals.sweep(db)}


@app.get("/health")
def health():
    return {"status": "healthy"}
