"""Slows down password guessing and spam. Counts are per server process."""
import os
import time
from collections import defaultdict, deque

from fastapi import Request
from fastapi.responses import JSONResponse

WINDOW = 60
AUTH_LIMIT = 15
OTHER_LIMIT = 60
ENABLED = os.getenv("RATE_LIMIT", "on") != "off"
hits: dict[tuple[str, str], deque] = defaultdict(deque)


def client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for", "")
    return forwarded.split(",")[0].strip() or (request.client.host if request.client else "unknown")


async def limit(request: Request, call_next):
    path = request.url.path
    # Safaricom's callback must never be turned away
    if ENABLED and request.method == "POST" and not path.endswith("/mpesa/callback"):
        kind = "auth" if "/auth/" in path else "other"
        now = time.monotonic()
        if len(hits) > 10_000:
            hits.clear()
        seen = hits[(client_ip(request), kind)]
        while seen and now - seen[0] > WINDOW:
            seen.popleft()
        if len(seen) >= (AUTH_LIMIT if kind == "auth" else OTHER_LIMIT):
            return JSONResponse({"detail": "Too many requests. Wait a minute."}, status_code=429)
        seen.append(now)
    return await call_next(request)
