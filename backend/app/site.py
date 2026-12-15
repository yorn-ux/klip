"""Switches the admin can change while the site is running."""
from sqlalchemy.orm import Session

from app.models import Setting

DEFAULTS = {"signups_open": "1", "deals_open": "1", "announcement": ""}


def get(db: Session, key: str) -> str:
    row = db.get(Setting, key)
    return row.value if row else DEFAULTS[key]


def put(db: Session, key: str, value: str) -> None:
    row = db.get(Setting, key)
    if row:
        row.value = value
    else:
        db.add(Setting(key=key, value=value))
