"""Slows down password guessing and spam. Counters live in the database, so every worker shares them."""
import logging
import os
import random
from datetime import timedelta

from fastapi import Request
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import JSONResponse
from sqlalchemy import delete, select, update
from sqlalchemy.exc import IntegrityError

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


def bump(key: str) -> int:
    """Add one to a counter, shared by all workers, and return the new total."""
    with SessionLocal() as db:
        def add() -> int:
            return db.execute(update(RateHit).where(RateHit.key == key).values(count=RateHit.count + 1)).rowcount
        if not add():
            try:
                db.add(RateHit(key=key, count=0, expires=now() + timedelta(seconds=WINDOW * 2)))
                db.commit()
            except IntegrityError:
                db.rollback()  # another worker created it first
            add()
        db.commit()
        total = db.scalar(select(RateHit.count).where(RateHit.key == key)) or 0
        if random.random() < 0.02:
            db.execute(delete(RateHit).where(RateHit.expires < now()))
            db.commit()
        return total


def over_limit(ip: str, kind: str) -> bool:
    bucket = int(now().timestamp()) // WINDOW
    mine = bump(f"{ip}|{kind}|{bucket}")
    everyone = bump(f"all|{kind}|{bucket}")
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
