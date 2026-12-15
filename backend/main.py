import logging

from fastapi import Depends, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.orm import Session

from app import admin, auth, deals, ratelimit, site
from app.config import CORS_ORIGINS
from app.db import Base, engine, get_db

logging.basicConfig(level=logging.INFO)

# Gunicorn starts several workers at once: only one may create tables at a time
with engine.begin() as connection:
    if connection.dialect.name == "postgresql":
        connection.execute(text("SELECT pg_advisory_xact_lock(727001)"))
    Base.metadata.create_all(connection)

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
)
app.include_router(auth.router, prefix="/api/v1")
app.include_router(deals.router, prefix="/api/v1")
app.include_router(admin.router, prefix="/api/v1")


@app.get("/api/v1/site")
def site_info(db: Session = Depends(get_db)):
    return {"announcement": site.get(db, "announcement"), "signups_open": site.get(db, "signups_open") == "1"}


@app.get("/health")
def health():
    return {"status": "healthy"}
