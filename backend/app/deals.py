"""The escrow itself.

pending -> accepted -> funded -> delivered -> release_due -> released
                          \\          \\-> disputed -> release_due or refund_due -> refunded
pending/accepted -> cancelled
"""
from datetime import timedelta
from decimal import ROUND_HALF_UP, Decimal

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import or_, update
from sqlalchemy.orm import Session

from app import mpesa
from app.config import FEE_PERCENT
from app.db import get_db
from app.models import Account, Deal, Event, Payment, now
from app.security import admin_account, current_account, is_admin

router = APIRouter(tags=["Deals"])


class DealIn(BaseModel):
    title: str = Field(min_length=3, max_length=120)
    terms: str = Field(min_length=10, max_length=3000)
    amount: int = Field(ge=10, le=250_000)  # M-Pesa limit per transaction
    my_role: str = Field(pattern="^(buyer|seller)$")
    other_email: EmailStr
    phone: str | None = None


class AcceptIn(BaseModel):
    phone: str | None = None


class PayIn(BaseModel):
    phone: str


class ReasonIn(BaseModel):
    reason: str = Field(min_length=10, max_length=2000)


class ResolveIn(BaseModel):
    outcome: str = Field(pattern="^(release|refund)$")
    note: str = Field(min_length=5, max_length=2000)


class PayoutIn(BaseModel):
    reference: str = Field(min_length=8, max_length=40)  # M-Pesa confirmation code


def log(db: Session, deal_id: int, actor: str, note: str) -> None:
    db.add(Event(deal_id=deal_id, actor=actor, note=note))


def move(db: Session, deal: Deal, from_status: tuple, to: str, actor: str, note: str, **values):
    """Change status only if nobody else changed it first."""
    changed = db.execute(
        update(Deal)
        .where(Deal.id == deal.id, Deal.status.in_(from_status))
        .values(status=to, updated_at=now(), **values)
    ).rowcount
    if not changed:
        db.rollback()
        raise HTTPException(409, "This deal has changed. Refresh the page.")
    log(db, deal.id, actor, note)
    db.commit()
    db.refresh(deal)


def get_deal(db: Session, deal_id: int, account: Account) -> tuple[Deal, str]:
    deal = db.get(Deal, deal_id)
    role = None
    if deal:
        if account.email == deal.buyer_email:
            role = "buyer"
        elif account.email == deal.seller_email:
            role = "seller"
        elif is_admin(account):
            role = "admin"
    if not role:
        raise HTTPException(404, "Deal not found.")
    return deal, role


def require(role: str, wanted: str) -> None:
    if role != wanted:
        raise HTTPException(403, f"Only the {wanted} can do that.")


def view(db: Session, deal: Deal, role: str, account: Account, history: bool = False) -> dict:
    data = {
        "id": deal.id, "title": deal.title, "terms": deal.terms, "status": deal.status,
        "amount": deal.amount, "fee": deal.fee, "seller_gets": deal.amount - deal.fee,
        "buyer_email": deal.buyer_email, "seller_email": deal.seller_email,
        "my_role": role, "created_by_me": deal.creator_id == account.id,
        "dispute_reason": deal.dispute_reason,
    }
    if role == "admin":
        data.update(buyer_phone=deal.buyer_phone, seller_phone=deal.seller_phone,
                    payout_reference=deal.payout_reference)
        data["extra_payments"] = [
            p.phone for p in db.query(Payment).filter_by(deal_id=deal.id, status="extra")
        ]
    if history:
        events = db.query(Event).filter_by(deal_id=deal.id).order_by(Event.id)
        data["history"] = [
            {"actor": e.actor, "note": e.note, "at": e.created_at.isoformat() + "Z"} for e in events
        ]
    return data


@router.post("/deals")
def create(body: DealIn, account: Account = Depends(current_account), db: Session = Depends(get_db)):
    other = body.other_email.lower()
    if other == account.email:
        raise HTTPException(400, "The other person must be someone else.")
    selling = body.my_role == "seller"
    if selling and not body.phone:
        raise HTTPException(400, "Add the M-Pesa number you want to be paid on.")
    fee = int((body.amount * FEE_PERCENT / 100).quantize(Decimal(1), rounding=ROUND_HALF_UP))
    deal = Deal(
        title=body.title.strip(), terms=body.terms.strip(), amount=body.amount, fee=fee,
        creator_id=account.id,
        buyer_email=other if selling else account.email,
        seller_email=account.email if selling else other,
        seller_phone=mpesa.normalize_phone(body.phone) if selling else None,
    )
    db.add(deal)
    db.flush()
    log(db, deal.id, account.email, "Created the deal")
    db.commit()
    return view(db, deal, body.my_role, account)


@router.get("/deals")
def my_deals(account: Account = Depends(current_account), db: Session = Depends(get_db)):
    deals = db.query(Deal).filter(
        or_(Deal.buyer_email == account.email, Deal.seller_email == account.email)
    ).order_by(Deal.updated_at.desc())
    return [view(db, d, "buyer" if d.buyer_email == account.email else "seller", account) for d in deals]


@router.get("/deals/{deal_id}")
def one(deal_id: int, account: Account = Depends(current_account), db: Session = Depends(get_db)):
    deal, role = get_deal(db, deal_id, account)
    return view(db, deal, role, account, history=True)


@router.post("/deals/{deal_id}/accept")
def accept(deal_id: int, body: AcceptIn, account: Account = Depends(current_account),
           db: Session = Depends(get_db)):
    deal, role = get_deal(db, deal_id, account)
    if role == "admin" or deal.creator_id == account.id:
        raise HTTPException(403, "The other person has to accept.")
    values = {}
    if role == "seller":
        if not body.phone:
            raise HTTPException(400, "Add the M-Pesa number you want to be paid on.")
        values["seller_phone"] = mpesa.normalize_phone(body.phone)
    move(db, deal, ("pending",), "accepted", account.email, "Accepted the terms", **values)
    return view(db, deal, role, account, history=True)


@router.post("/deals/{deal_id}/cancel")
def cancel(deal_id: int, account: Account = Depends(current_account), db: Session = Depends(get_db)):
    deal, role = get_deal(db, deal_id, account)
    if role == "admin":
        raise HTTPException(403, "Only the buyer or seller can cancel.")
    if confirm_payments(db, deal):
        raise HTTPException(409, "The money has arrived, so this can no longer be cancelled.")
    move(db, deal, ("pending", "accepted"), "cancelled", account.email, "Cancelled the deal")
    return view(db, deal, role, account, history=True)


def confirm_payments(db: Session, deal: Deal) -> bool:
    """Check open M-Pesa prompts with Safaricom. True if the deal has been paid."""
    for payment in db.query(Payment).filter_by(deal_id=deal.id, status="pending").all():
        result = mpesa.payment_result(payment.checkout_id)
        if result == "pending":
            continue
        claimed = db.execute(
            update(Payment).where(Payment.id == payment.id, Payment.status == "pending")
            .values(status=result)
        ).rowcount
        if claimed and result == "paid":
            funded = db.execute(
                update(Deal).where(Deal.id == deal.id, Deal.status == "accepted")
                .values(status="funded", buyer_phone=payment.phone, updated_at=now())
            ).rowcount
            if funded:
                log(db, deal.id, "M-Pesa", f"Received KES {deal.amount:,}. Klip is holding it.")
            else:
                db.execute(update(Payment).where(Payment.id == payment.id).values(status="extra"))
                log(db, deal.id, "M-Pesa", "Received an extra payment that must be refunded")
        db.commit()
    db.refresh(deal)
    return db.query(Payment).filter_by(deal_id=deal.id, status="paid").first() is not None


@router.post("/deals/{deal_id}/pay")
def pay(deal_id: int, body: PayIn, account: Account = Depends(current_account),
        db: Session = Depends(get_db)):
    deal, role = get_deal(db, deal_id, account)
    require(role, "buyer")
    phone = mpesa.normalize_phone(body.phone)
    if confirm_payments(db, deal) or deal.status != "accepted":
        raise HTTPException(409, "This deal is not waiting for payment. Refresh the page.")
    recent = db.query(Payment).filter(
        Payment.deal_id == deal.id, Payment.status == "pending",
        Payment.created_at > now() - timedelta(minutes=2),
    ).first()
    if recent:
        raise HTTPException(429, "A prompt was just sent. Finish it, or wait 2 minutes.")
    checkout_id = mpesa.request_payment(phone, deal.amount, deal.id)
    db.add(Payment(deal_id=deal.id, checkout_id=checkout_id, phone=phone))
    db.commit()
    return {"message": "Enter your M-Pesa PIN on your phone, then press Check payment."}


@router.post("/deals/{deal_id}/check-payment")
def check_payment(deal_id: int, account: Account = Depends(current_account),
                  db: Session = Depends(get_db)):
    deal, role = get_deal(db, deal_id, account)
    confirm_payments(db, deal)
    return view(db, deal, role, account, history=True)


@router.post("/mpesa/callback")
async def callback(request: Request, db: Session = Depends(get_db)):
    """Anyone can call this, so it is only a hint: the result is re-checked with Safaricom."""
    try:
        checkout_id = str((await request.json())["Body"]["stkCallback"]["CheckoutRequestID"])
    except (ValueError, KeyError, TypeError):
        return {"ResultCode": 0, "ResultDesc": "Ignored"}
    payment = db.query(Payment).filter_by(checkout_id=checkout_id, status="pending").first()
    if payment:
        confirm_payments(db, db.get(Deal, payment.deal_id))
    return {"ResultCode": 0, "ResultDesc": "Accepted"}


@router.post("/deals/{deal_id}/deliver")
def deliver(deal_id: int, account: Account = Depends(current_account), db: Session = Depends(get_db)):
    deal, role = get_deal(db, deal_id, account)
    require(role, "seller")
    move(db, deal, ("funded",), "delivered", account.email, "Marked as delivered")
    return view(db, deal, role, account, history=True)


@router.post("/deals/{deal_id}/release")
def release(deal_id: int, account: Account = Depends(current_account), db: Session = Depends(get_db)):
    deal, role = get_deal(db, deal_id, account)
    require(role, "buyer")
    move(db, deal, ("funded", "delivered"), "release_due", account.email, "Released the money to the seller")
    return view(db, deal, role, account, history=True)


@router.post("/deals/{deal_id}/dispute")
def dispute(deal_id: int, body: ReasonIn, account: Account = Depends(current_account),
            db: Session = Depends(get_db)):
    deal, role = get_deal(db, deal_id, account)
    if role == "admin":
        raise HTTPException(403, "Only the buyer or seller can open a dispute.")
    move(db, deal, ("funded", "delivered"), "disputed", account.email,
         f"Opened a dispute: {body.reason}", dispute_reason=body.reason)
    return view(db, deal, role, account, history=True)


@router.post("/deals/{deal_id}/comment")
def comment(deal_id: int, body: ReasonIn, account: Account = Depends(current_account),
            db: Session = Depends(get_db)):
    """Evidence and messages, visible to both sides and the admin."""
    deal, role = get_deal(db, deal_id, account)
    log(db, deal.id, account.email, body.reason)
    db.commit()
    return view(db, deal, role, account, history=True)


@router.get("/admin/deals")
def admin_queue(account: Account = Depends(admin_account), db: Session = Depends(get_db)):
    """Everything waiting for the admin."""
    extra = db.query(Payment.deal_id).filter(Payment.status == "extra")
    deals = db.query(Deal).filter(
        or_(Deal.status.in_(("disputed", "release_due", "refund_due")), Deal.id.in_(extra))
    ).order_by(Deal.updated_at)
    return [view(db, d, "admin", account) for d in deals]


@router.post("/admin/deals/{deal_id}/resolve")
def resolve(deal_id: int, body: ResolveIn, account: Account = Depends(admin_account),
            db: Session = Depends(get_db)):
    deal = db.get(Deal, deal_id)
    if not deal:
        raise HTTPException(404, "Deal not found.")
    if account.email in (deal.buyer_email, deal.seller_email):
        raise HTTPException(403, "You cannot judge your own deal.")
    move(db, deal, ("disputed",), f"{body.outcome}_due", "Klip admin",
         f"Decided to {body.outcome}: {body.note}")
    return view(db, deal, "admin", account)


@router.post("/admin/deals/{deal_id}/paid-out")
def paid_out(deal_id: int, body: PayoutIn, account: Account = Depends(admin_account),
             db: Session = Depends(get_db)):
    """Record a payment the admin has already sent by M-Pesa."""
    deal = db.get(Deal, deal_id)
    if not deal or deal.status not in ("release_due", "refund_due"):
        raise HTTPException(409, "Nothing is due on this deal.")
    done = "released" if deal.status == "release_due" else "refunded"
    reference = body.reference.strip().upper()
    move(db, deal, (deal.status,), done, "Klip admin", f"Money {done}. M-Pesa code {reference}",
         payout_reference=reference)
    return view(db, deal, "admin", account)
