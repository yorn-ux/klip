import hashlib
from datetime import datetime, timedelta, timezone

import jwt
from fastapi import Depends, HTTPException, Request
from passlib.context import CryptContext
from sqlalchemy.orm import Session

from app.config import ADMIN_EMAIL, REQUIRE_ADMIN_2FA, SECRET_KEY
from app.db import get_db
from app.models import Account

passwords = CryptContext(schemes=["pbkdf2_sha256"], pbkdf2_sha256__rounds=300_000)


def _fingerprint(account: Account) -> str:
    # Changes with the password: old logins and reset links stop working
    return hashlib.sha256(account.password_hash.encode()).hexdigest()[:16]


def make_token(account: Account, kind: str, lifetime: timedelta) -> str:
    return jwt.encode(
        {
            "sub": str(account.id),
            "kind": kind,
            "pw": _fingerprint(account),
            "exp": datetime.now(timezone.utc) + lifetime,
        },
        SECRET_KEY,
        algorithm="HS256",
    )


def read_token(db: Session, token: str, kind: str) -> Account | None:
    try:
        data = jwt.decode(token, SECRET_KEY, algorithms=["HS256"])
    except jwt.PyJWTError:
        return None
    if data.get("kind") != kind:
        return None
    account = db.get(Account, int(data["sub"]))
    if not account or account.is_blocked or data.get("pw") != _fingerprint(account):
        return None
    return account


def current_account(request: Request, db: Session = Depends(get_db)) -> Account:
    header = request.headers.get("Authorization", "")
    account = read_token(db, header.removeprefix("Bearer "), "login")
    if not account or not account.is_verified:
        raise HTTPException(401, "Please sign in again.")
    return account


def is_admin(account: Account) -> bool:
    return bool(ADMIN_EMAIL) and account.email == ADMIN_EMAIL


def admin_account(account: Account = Depends(current_account)) -> Account:
    if not is_admin(account):
        raise HTTPException(403, "Admins only.")
    if REQUIRE_ADMIN_2FA and not account.totp_on:
        raise HTTPException(403, "Turn on two-step sign-in in your Account page first.")
    return account
