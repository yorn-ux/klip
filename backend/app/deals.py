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

from app import mpesa, notify, payouts, site
from app.config import ADMIN_EMAIL, AUTO_RELEASE_DAYS, FEE_PERCENT
from app.db import get_db
from app.models import Account, Deal, Event, Evidence, Payment, Payout, now
from app.security import current_account, is_admin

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


def auto_release(db: Session, deal: Deal) -> None:
    """If the buyer has said nothing for a few days after delivery, the seller is paid."""
    if not AUTO_RELEASE_DAYS or deal.status != "delivered":
        return
    if deal.updated_at > now() - timedelta(days=AUTO_RELEASE_DAYS):
        return
    try:
        move(db, deal, ("delivered",), "release_due", "Klip (automatic)",
             f"The buyer did not answer for {AUTO_RELEASE_DAYS} days after delivery, so the money was released to the seller")
    except HTTPException:
        return  # someone else changed it first
    notify.tell(deal, "Klip released the money", "The buyer did not respond in time, so the money goes to the seller.",
                deal.buyer_email, deal.seller_email)
    notify.tell_admin(deal, "Payout due", f"Deal #{deal.id} is waiting for you to send the money to the seller.")
    payouts.kick(deal.id)


def sweep(db: Session) -> int:
    """Run the automatic rules on every deal that could be affected."""
    cutoff = now() - timedelta(days=AUTO_RELEASE_DAYS)
    due = db.query(Deal).filter(Deal.status == "delivered", Deal.updated_at <= cutoff).all() if AUTO_RELEASE_DAYS else []
    for deal in due:
        auto_release(db, deal)
    return len(due)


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
        payout = db.query(Payout).filter_by(deal_id=deal.id).first()
        data["payouts_on"] = payouts.enabled()
        data["payout"] = payout and {"status": payout.status, "detail": payout.detail, "amount": payout.amount,
                                     "kind": payout.kind, "phone": payout.phone}
        data["extra_payments"] = [
            p.phone for p in db.query(Payment).filter_by(deal_id=deal.id, status="extra")
        ]
    if deal.status == "delivered" and AUTO_RELEASE_DAYS:
        data["auto_release_at"] = (deal.updated_at + timedelta(days=AUTO_RELEASE_DAYS)).isoformat() + "Z"
    if history:
        data["files"] = [{"id": f.id, "by": f.uploader, "at": f.created_at.isoformat() + "Z"}
                         for f in db.query(Evidence.id, Evidence.uploader, Evidence.created_at)
                         .filter_by(deal_id=deal.id).order_by(Evidence.id)]
        events = db.query(Event).filter_by(deal_id=deal.id).order_by(Event.id)
        data["history"] = [
            {"actor": e.actor, "note": e.note, "at": e.created_at.isoformat() + "Z"} for e in events
        ]
    return data


@router.post("/deals")
def create(body: DealIn, account: Account = Depends(current_account), db: Session = Depends(get_db)):
    if is_admin(account):
        raise HTTPException(403, "The Klip admin cannot create deals. Use a normal account for that.")
    if site.get(db, "deals_open") != "1":
        raise HTTPException(503, "New deals are paused for now.")
    unpaid = db.query(Deal).filter(Deal.creator_id == account.id, Deal.status.in_(("pending", "accepted")))
    if unpaid.count() >= 20:
        raise HTTPException(429, "You have 20 unpaid deals. Finish or cancel some first.")
    other = body.other_email.lower()
    if other == account.email:
        raise HTTPException(400, "The other person must be someone else.")
    if ADMIN_EMAIL and other == ADMIN_EMAIL:
        raise HTTPException(400, "That email belongs to Klip itself. Use the other person's own email.")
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
    notify.tell(deal, "You have a Klip deal to review", f"{account.name} created a deal with you. Sign in with this email to read the terms and accept.", other)
    return view(db, deal, body.my_role, account)


@router.get("/deals")
def my_deals(account: Account = Depends(current_account), db: Session = Depends(get_db)):
    deals = db.query(Deal).filter(
        or_(Deal.buyer_email == account.email, Deal.seller_email == account.email)
    ).order_by(Deal.updated_at.desc()).all()
    for d in deals:
        auto_release(db, d)
    return [view(db, d, "buyer" if d.buyer_email == account.email else "seller", account) for d in deals]


@router.get("/deals/{deal_id}")
def one(deal_id: int, account: Account = Depends(current_account), db: Session = Depends(get_db)):
    deal, role = get_deal(db, deal_id, account)
    auto_release(db, deal)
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
    notify.tell(deal, "Your Klip deal was accepted", "The terms were accepted. The buyer can now pay.",
                deal.buyer_email, deal.seller_email)
    return view(db, deal, role, account, history=True)


@router.post("/deals/{deal_id}/cancel")
def cancel(deal_id: int, account: Account = Depends(current_account), db: Session = Depends(get_db)):
    deal, role = get_deal(db, deal_id, account)
    if role == "admin":
        raise HTTPException(403, "Only the buyer or seller can cancel.")
    if confirm_payments(db, deal):
        raise HTTPException(409, "The money has arrived, so this can no longer be cancelled.")
    move(db, deal, ("pending", "accepted"), "cancelled", account.email, "Cancelled the deal")
    notify.tell(deal, "A Klip deal was cancelled", f"{account.name} cancelled this deal.",
                deal.buyer_email, deal.seller_email)
    return view(db, deal, role, account, history=True)


def confirm_payments(db: Session, deal: Deal) -> bool:
    """Check open M-Pesa prompts with Safaricom. True if the deal has been paid."""
    for payment in db.query(Payment).filter_by(deal_id=deal.id, status="pending").all():
        result = mpesa.payment_result(payment.checkout_id)
        if result == "missing":
            # A prompt nobody ever answered. Give it time, then stop waiting for it.
            if payment.created_at > now() - timedelta(minutes=15):
                continue
            result = "failed"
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
                notify.tell(deal, "Money is held: you can deliver", "The buyer has paid and Klip is holding the money. Deliver now, then mark it delivered.",
                            deal.seller_email)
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
    if deal.status == "accepted" and db.query(Payment).filter_by(deal_id=deal.id, status="pending").first():
        return {"message": "Not confirmed yet. If you entered your PIN, wait a minute and press Check payment again."}
    if deal.status == "accepted" and db.query(Payment).filter_by(deal_id=deal.id, status="failed").first():
        return {"message": "The last payment prompt failed, was cancelled or timed out. No money was taken. Press Pay to try again."}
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
    notify.tell(deal, "Check your delivery", f"The seller says this is delivered. Check it, then release the money or open a dispute. If you say nothing for {AUTO_RELEASE_DAYS} days, the money is released to the seller."
                if AUTO_RELEASE_DAYS else "The seller says this is delivered. Check it, then release the money or open a dispute.",
                deal.buyer_email)
    return view(db, deal, role, account, history=True)


@router.post("/deals/{deal_id}/release")
def release(deal_id: int, account: Account = Depends(current_account), db: Session = Depends(get_db)):
    deal, role = get_deal(db, deal_id, account)
    require(role, "buyer")
    move(db, deal, ("funded", "delivered"), "release_due", account.email, "Released the money to the seller")
    notify.tell(deal, "The buyer released your money", "Your payment is on its way to your M-Pesa.", deal.seller_email)
    notify.tell_admin(deal, "Payout due", f"Deal #{deal.id} is waiting for you to send the money to the seller.")
    payouts.kick(deal.id)
    return view(db, deal, role, account, history=True)


@router.post("/deals/{deal_id}/dispute")
def dispute(deal_id: int, body: ReasonIn, account: Account = Depends(current_account),
            db: Session = Depends(get_db)):
    deal, role = get_deal(db, deal_id, account)
    if role == "admin":
        raise HTTPException(403, "Only the buyer or seller can open a dispute.")
    move(db, deal, ("funded", "delivered"), "disputed", account.email,
         f"Opened a dispute: {body.reason}", dispute_reason=body.reason)
    other = deal.seller_email if role == "buyer" else deal.buyer_email
    notify.tell(deal, "A dispute was opened on your deal", "Open the deal and add your side with proof.", other)
    notify.tell_admin(deal, "Dispute to decide", f"Deal #{deal.id} is in dispute.")
    return view(db, deal, role, account, history=True)


@router.post("/deals/{deal_id}/comment")
def comment(deal_id: int, body: ReasonIn, account: Account = Depends(current_account),
            db: Session = Depends(get_db)):
    """Evidence and messages, visible to both sides and the admin."""
    deal, role = get_deal(db, deal_id, account)
    if db.query(Event).filter_by(deal_id=deal.id).count() >= 200:
        raise HTTPException(429, "This deal has reached its message limit.")
    log(db, deal.id, account.email, body.reason)
    db.commit()
    return view(db, deal, role, account, history=True)
