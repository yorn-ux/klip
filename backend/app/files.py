"""Photos that the buyer and seller add to a deal, kept in the database."""
import base64
import binascii

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.db import get_db
from app.deals import get_deal, log
from app.models import Account, Evidence
from app.security import current_account

router = APIRouter(tags=["Files"])

MAX_BYTES = 1_500_000
PER_PERSON = 6
OPEN_STATES = ("funded", "delivered", "disputed")


class PhotoIn(BaseModel):
    data: str = Field(max_length=2_100_000)  # base64


def sniff(raw: bytes) -> str | None:
    """The real type, from the first bytes. The name or type the browser claims is never trusted."""
    if raw.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if raw.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if raw[:4] == b"RIFF" and raw[8:12] == b"WEBP":
        return "image/webp"
    return None


@router.post("/deals/{deal_id}/files")
def add(deal_id: int, body: PhotoIn, account: Account = Depends(current_account), db: Session = Depends(get_db)):
    deal, role = get_deal(db, deal_id, account)
    if role not in ("buyer", "seller"):
        raise HTTPException(403, "Only the buyer or seller can add photos.")
    if deal.status not in OPEN_STATES:
        raise HTTPException(409, "Photos can be added while the money is held or in dispute.")
    try:
        raw = base64.b64decode(body.data.split(",")[-1], validate=True)
    except (binascii.Error, ValueError):
        raise HTTPException(400, "That file could not be read.")
    if len(raw) > MAX_BYTES:
        raise HTTPException(413, "That photo is too big. Use one under 1.5 MB.")
    mime = sniff(raw)
    if not mime:
        raise HTTPException(400, "Only JPEG, PNG or WebP photos are allowed.")
    if db.query(Evidence).filter_by(deal_id=deal.id, uploader=account.email).count() >= PER_PERSON:
        raise HTTPException(429, f"You can add up to {PER_PERSON} photos to a deal.")
    photo = Evidence(deal_id=deal.id, uploader=account.email, mime=mime, data=raw)
    db.add(photo)
    db.flush()
    log(db, deal.id, account.email, f"Added photo {photo.id}")
    db.commit()
    return {"id": photo.id}


@router.get("/deals/{deal_id}/files/{file_id}")
def read(deal_id: int, file_id: int, account: Account = Depends(current_account), db: Session = Depends(get_db)):
    deal, _ = get_deal(db, deal_id, account)  # only the two sides and the admin get this far
    photo = db.get(Evidence, file_id)
    if not photo or photo.deal_id != deal.id:
        raise HTTPException(404, "Not found.")
    return Response(photo.data, media_type=photo.mime, headers={
        "Content-Disposition": "inline", "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox", "Cache-Control": "private, max-age=3600",
    })
