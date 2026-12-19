"""Sending money out by M-Pesa (B2C).

Safety rules:
- One payout row per deal. Nothing here ever sends a second time by itself.
- If Safaricom might have received a request but we are not sure, the row says "unknown" and a person checks M-Pesa.
- Safaricom reports the result by calling us. The address contains a secret, and we only accept a result for a
  payout that is waiting, with the amount we asked for.
"""
import hmac
import logging
import threading
import uuid

import httpx
from fastapi import APIRouter, HTTPException, Request
from sqlalchemy import update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app import config, mpesa, notify
from app.db import SessionLocal
from app.models import Deal, Event, Payout, now

logger = logging.getLogger("klip.payouts")
router = APIRouter(tags=["Payouts"])


def enabled() -> bool:
    if config.PAYOUTS_MODE == "test":
        return True
    return config.PAYOUTS_MODE == "b2c" and all((
        config.MPESA_B2C_INITIATOR, config.MPESA_B2C_CREDENTIAL, config.MPESA_B2C_SHORTCODE,
        len(config.MPESA_B2C_TOKEN) >= 24, config.MPESA_CALLBACK_URL,
        config.MPESA_CONSUMER_KEY, config.MPESA_CONSUMER_SECRET))


def _callback(name: str) -> str:
    base = config.MPESA_CALLBACK_URL.rsplit("/mpesa/callback", 1)[0]
    return f"{base}/mpesa/b2c/{config.MPESA_B2C_TOKEN}/{name}"


def ask_safaricom(payout: Payout) -> tuple[str, str]:
    """Send the request. Returns (status, detail): sent, failed (refused) or unknown (not sure)."""
    if config.PAYOUTS_MODE == "test":
        return "sent", "test"
    base, token = mpesa.base_and_token()  # a failure here means nothing was sent
    body = {
        "OriginatorConversationID": payout.originator_id,
        "InitiatorName": config.MPESA_B2C_INITIATOR,
        "SecurityCredential": config.MPESA_B2C_CREDENTIAL,
        "CommandID": "BusinessPayment",
        "Amount": payout.amount,
        "PartyA": config.MPESA_B2C_SHORTCODE,
        "PartyB": payout.phone,
        "Remarks": "Klip payout",
        "QueueTimeOutURL": _callback("timeout"),
        "ResultURL": _callback("result"),
        "Occasion": f"Deal {payout.deal_id}",
    }
    try:
        response = httpx.post(base + config.MPESA_B2C_PATH, json=body, timeout=30,
                              headers={"Authorization": f"Bearer {token}"})
    except httpx.HTTPError:
        return "unknown", "No answer from Safaricom. Check your M-Pesa statement before trying again."
    try:
        answer = response.json()
    except ValueError:
        return "unknown", f"Unreadable answer from Safaricom (HTTP {response.status_code}). Check M-Pesa."
    if str(answer.get("ResponseCode")) == "0":
        return "sent", "Accepted by Safaricom"
    if 400 <= response.status_code < 500:
        return "failed", str(answer.get("errorMessage") or answer.get("ResponseDescription") or "Refused")[:300]
    return "unknown", "Safaricom had a problem. Check your M-Pesa statement before trying again."


def start(db: Session, deal: Deal) -> Payout:
    """Create the payout and ask Safaricom to send it. Raises if one already exists."""
    if not enabled():
        raise HTTPException(409, "M-Pesa payouts are not switched on.")
    if deal.status not in ("release_due", "refund_due"):
        raise HTTPException(409, "Nothing is due on this deal.")
    release = deal.status == "release_due"
    phone = deal.seller_phone if release else deal.buyer_phone
    if not phone:
        raise HTTPException(409, "There is no M-Pesa number on this deal. Pay it by hand.")
    payout = Payout(deal_id=deal.id, kind="release" if release else "refund", phone=phone,
                    amount=deal.amount - deal.fee if release else deal.amount,
                    originator_id=uuid.uuid4().hex)
    db.add(payout)
    try:
        db.commit()  # the unique deal_id stops two people or two workers from both sending
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "A payout was already started for this deal.")
    status, detail = ask_safaricom(payout)
    payout.status, payout.detail = status, detail
    db.add(Event(deal_id=deal.id, actor="Klip (automatic)", note=f"M-Pesa payout of KES {payout.amount:,}: {detail}"))
    db.commit()
    return payout


def kick(deal_id: int) -> None:
    """Start a payout in the background when automatic payouts are on. Errors are only logged."""
    if not (config.PAYOUTS_AUTO and enabled()):
        return

    def work() -> None:
        try:
            with SessionLocal() as db:
                deal = db.get(Deal, deal_id)
                if deal:
                    start(db, deal)
        except HTTPException:
            pass  # not due, no number, or already started
        except Exception:
            logger.exception("Automatic payout for deal %s failed", deal_id)

    if config.IS_DEV:
        work()
    else:
        threading.Thread(target=work, daemon=True).start()


def retry(db: Session, deal: Deal) -> Payout:
    """Remove a payout that is safe to repeat, then start again."""
    payout = db.query(Payout).filter_by(deal_id=deal.id).first()
    if not payout or payout.status not in ("failed", "unknown"):
        raise HTTPException(409, "There is nothing to retry.")
    db.delete(payout)
    db.commit()
    return start(db, deal)


def finish(db: Session, payout: Payout, receipt: str) -> None:
    """Safaricom says the money went out: close the deal."""
    from app.deals import move  # imported here because deals imports this module
    deal = db.get(Deal, payout.deal_id)
    done = "released" if payout.kind == "release" else "refunded"
    try:
        move(db, deal, ("release_due", "refund_due"), done, "M-Pesa",
             f"Money {done}. M-Pesa code {receipt}", payout_reference=receipt)
    except HTTPException:
        return  # the admin already recorded it
    notify.tell(deal, f"Money {done}", f"The money was {done} by M-Pesa. Code: {receipt}.",
                deal.seller_email if payout.kind == "release" else deal.buyer_email)


def _params(body: dict) -> dict:
    items = (body.get("Result", {}).get("ResultParameters") or {}).get("ResultParameter") or []
    if isinstance(items, dict):
        items = [items]
    return {str(i.get("Key")): i.get("Value") for i in items if isinstance(i, dict)}


@router.post("/mpesa/b2c/{token}/result")
async def result(token: str, request: Request):
    if not config.MPESA_B2C_TOKEN or not hmac.compare_digest(token, config.MPESA_B2C_TOKEN):
        raise HTTPException(404, "Not found")
    try:
        body = await request.json()
        data = body["Result"]
        originator = str(data["OriginatorConversationID"])
        code = int(data["ResultCode"])
    except (ValueError, KeyError, TypeError):
        return {"ResultCode": 0, "ResultDesc": "Ignored"}
    with SessionLocal() as db:
        payout = db.query(Payout).filter_by(originator_id=originator).first()
        if payout and payout.status in ("sent", "unknown", "sending"):
            if code != 0:
                payout.status, payout.detail = "failed", str(data.get("ResultDesc", "Failed"))[:300]
                db.add(Event(deal_id=payout.deal_id, actor="M-Pesa", note=f"Payout failed: {payout.detail}"))
                db.commit()
            else:
                params = _params(body)
                receipt = str(params.get("TransactionReceipt") or data.get("TransactionID") or "")
                amount = params.get("TransactionAmount")
                if not receipt or (amount is not None and int(float(amount)) != payout.amount):
                    payout.status, payout.detail = "unknown", "Safaricom's result did not match. Check M-Pesa."
                    db.commit()
                else:
                    claimed = db.execute(update(Payout).where(Payout.id == payout.id, Payout.status != "paid")
                                         .values(status="paid", receipt=receipt, detail="Paid", updated_at=now())).rowcount
                    db.commit()
                    if claimed:
                        db.refresh(payout)
                        finish(db, payout, receipt.upper())
    return {"ResultCode": 0, "ResultDesc": "Accepted"}


@router.post("/mpesa/b2c/{token}/timeout")
async def timeout(token: str):
    if not config.MPESA_B2C_TOKEN or not hmac.compare_digest(token, config.MPESA_B2C_TOKEN):
        raise HTTPException(404, "Not found")
    return {"ResultCode": 0, "ResultDesc": "Accepted"}  # the result call still comes; a person checks if it never does
