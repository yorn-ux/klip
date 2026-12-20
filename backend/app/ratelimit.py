"""Slows down password guessing and spam. Counters live in the database, so every worker shares them."""
import logging
import os
import random
from datetime import timedelta

from fastapi import Request
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import JSONResponse
from sqlalchemy import delete
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert

from app.db import SessionLocal
from app.models import RateHit, now

logger = logging.getLogger("klip.ratelimit")

WINDOW = 60
AUTH_LIMIT = 15  # per address per minute
OTHER_LIMIT = 60
ALL_AUTH_LIMIT = 300  # per minute from everyone together: stops spread-out guessing
ALL_OTHER_LIMIT = 1500
ENABLED = os.getenv("RATE_LIMIT", "on") != "off"


def client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for", "")
    return forwarded.split(",")[0].strip() or (request.client.host if request.client else "unknown")


def bump(keys: list[str]) -> list[int]:
    """Add one to each counter, shared by all workers, in a single trip to the database."""
    with SessionLocal() as db:
        insert = pg_insert if db.get_bind().dialect.name == "postgresql" else sqlite_insert
        expires = now() + timedelta(seconds=WINDOW * 2)
        statement = insert(RateHit).values([{"key": k, "count": 1, "expires": expires} for k in keys])
        statement = statement.on_conflict_do_update(
            index_elements=[RateHit.key], set_={"count": RateHit.__table__.c.count + 1},
        ).returning(RateHit.key, RateHit.count)
        counts = dict(db.execute(statement).all())
        if random.random() < 0.02:
            db.execute(delete(RateHit).where(RateHit.expires < now()))
        db.commit()
        return [counts[k] for k in keys]


def over_limit(ip: str, kind: str) -> bool:
    bucket = int(now().timestamp()) // WINDOW
    mine, everyone = bump([f"{ip}|{kind}|{bucket}", f"all|{kind}|{bucket}"])
    return mine > (AUTH_LIMIT if kind == "auth" else OTHER_LIMIT) or everyone > (
        ALL_AUTH_LIMIT if kind == "auth" else ALL_OTHER_LIMIT)


async def limit(request: Request, call_next):
    path = request.url.path
    # Safaricom's callbacks must never be turned away
    if ENABLED and request.method == "POST" and "/mpesa/" not in path:
        kind = "auth" if "/auth/" in path else "other"
        try:
            blocked = await run_in_threadpool(over_limit, client_ip(request), kind)
        except Exception:  # a broken counter must not take the site down
            logger.exception("Rate limit check failed")
            blocked = False
        if blocked:
            return JSONResponse({"detail": "Too many requests. Wait a minute."}, status_code=429)
    return await call_next(request)
