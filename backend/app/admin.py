"""Everything only the admin can do."""
from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from app import config, site
from app.db import get_db
from app import notify, payouts
from app.deals import confirm_payments, move, sweep, view
from app.models import Account, AdminLog, Deal, Payment, Payout, now
from app.security import admin_account, is_admin

router = APIRouter(prefix="/admin", tags=["Admin"])

HELD = ("funded", "delivered", "disputed", "release_due", "refund_due")


class ResolveIn(BaseModel):
    outcome: str = Field(pattern="^(release|refund)$")
    note: str = Field(min_length=5, max_length=2000)


class PayoutIn(BaseModel):
    reference: str = Field(min_length=8, max_length=40)  # M-Pesa confirmation code


class BlockIn(BaseModel):
    blocked: bool


class SettingsIn(BaseModel):
    signups_open: bool
    deals_open: bool
    announcement: str = Field(max_length=300)


def record(db: Session, admin: Account, action: str) -> None:
    db.add(AdminLog(actor=admin.email, action=action))


def find_deal(db: Session, deal_id: int) -> Deal:
    deal = db.get(Deal, deal_id)
    if not deal:
        raise HTTPException(404, "Deal not found.")
    return deal


@router.get("/overview")
def overview(account: Account = Depends(admin_account), db: Session = Depends(get_db)):
    sweep(db)
    statuses = dict(db.query(Deal.status, func.count(Deal.id)).group_by(Deal.status).all())
    held = db.query(func.coalesce(func.sum(Deal.amount), 0)).filter(Deal.status.in_(HELD)).scalar()
    fees = db.query(func.coalesce(func.sum(Deal.fee), 0)).filter(Deal.status == "released").scalar()
    return {
        "users": db.query(Account).count(),
        "deals": sum(statuses.values()),
        "held": int(held),
        "fees_earned": int(fees),
        "statuses": statuses,
        "extra_payments": db.query(Payment).filter(Payment.status == "extra").count(),
        "system": {
            "Email sending": bool(config.RESEND_API_KEY and config.RESEND_FROM_EMAIL),
            "M-Pesa keys": bool(config.MPESA_CONSUMER_KEY and config.MPESA_CONSUMER_SECRET
                                and config.MPESA_SHORTCODE and config.MPESA_PASSKEY),
            "M-Pesa callback address": bool(config.MPESA_CALLBACK_URL),
            "Live M-Pesa (not sandbox)": config.MPESA_ENVIRONMENT == "production",
            "M-Pesa payouts switched on": payouts.enabled(),
        },
    }


@router.get("/deals")
def queue(account: Account = Depends(admin_account), db: Session = Depends(get_db)):
    sweep(db)
    """Everything waiting for the admin."""
    extra = db.query(Payment.deal_id).filter(Payment.status == "extra")
    deals = db.query(Deal).filter(
        or_(Deal.status.in_(("disputed", "release_due", "refund_due")), Deal.id.in_(extra))
    ).order_by(Deal.updated_at)
    return [view(db, d, "admin", account) for d in deals]


@router.get("/all-deals")
def all_deals(q: str = "", status: str = "", account: Account = Depends(admin_account),
              db: Session = Depends(get_db)):
    deals = db.query(Deal)
    if status:
        deals = deals.filter(Deal.status == status)
    if q:
        deals = deals.filter(or_(*(
            column.icontains(q, autoescape=True)
            for column in (Deal.title, Deal.buyer_email, Deal.seller_email)
        )))
    return [view(db, d, "admin", account) for d in deals.order_by(Deal.updated_at.desc()).limit(100)]


@router.get("/users")
def users(q: str = "", account: Account = Depends(admin_account), db: Session = Depends(get_db)):
    found = db.query(Account)
    if q:
        found = found.filter(or_(Account.email.icontains(q, autoescape=True),
                                 Account.name.icontains(q, autoescape=True)))
    return [
        {
            "id": u.id, "name": u.name, "email": u.email, "verified": u.is_verified,
            "blocked": u.is_blocked, "is_admin": is_admin(u),
            "deals": db.query(Deal).filter(
                or_(Deal.buyer_email == u.email, Deal.seller_email == u.email)).count(),
            "joined": u.created_at.isoformat() + "Z",
        }
        for u in found.order_by(Account.id.desc()).limit(100)
    ]


@router.post("/users/{user_id}/block")
def block(user_id: int, body: BlockIn, account: Account = Depends(admin_account),
          db: Session = Depends(get_db)):
    user = db.get(Account, user_id)
    if not user:
        raise HTTPException(404, "User not found.")
    if is_admin(user):
        raise HTTPException(400, "The admin account cannot be blocked.")
    user.is_blocked = body.blocked
    record(db, account, f"{'Blocked' if body.blocked else 'Unblocked'} {user.email}")
    db.commit()
    return {"blocked": user.is_blocked}


@router.get("/payments")
def payments(account: Account = Depends(admin_account), db: Session = Depends(get_db)):
    rows = db.query(Payment, Deal).join(Deal, Deal.id == Payment.deal_id).order_by(Payment.id.desc()).limit(100)
    return [
        {"id": p.id, "deal_id": d.id, "title": d.title, "amount": d.amount, "phone": p.phone,
         "status": p.status, "at": p.created_at.isoformat() + "Z"}
        for p, d in rows
    ]


@router.get("/log")
def log_entries(account: Account = Depends(admin_account), db: Session = Depends(get_db)):
    rows = db.query(AdminLog).order_by(AdminLog.id.desc()).limit(200)
    return [{"id": r.id, "actor": r.actor, "action": r.action, "at": r.created_at.isoformat() + "Z"}
            for r in rows]


@router.get("/settings")
def read_settings(account: Account = Depends(admin_account), db: Session = Depends(get_db)):
    return {
        "signups_open": site.get(db, "signups_open") == "1",
        "deals_open": site.get(db, "deals_open") == "1",
        "announcement": site.get(db, "announcement"),
    }


@router.post("/settings")
def save_settings(body: SettingsIn, account: Account = Depends(admin_account),
                  db: Session = Depends(get_db)):
    site.put(db, "signups_open", "1" if body.signups_open else "0")
    site.put(db, "deals_open", "1" if body.deals_open else "0")
    site.put(db, "announcement", body.announcement.strip())
    record(db, account, f"Changed settings: signups {'on' if body.signups_open else 'off'}, "
                        f"new deals {'on' if body.deals_open else 'off'}, "
                        f"announcement: {body.announcement.strip() or 'none'}")
    db.commit()
    return read_settings(account, db)


@router.post("/deals/{deal_id}/cancel")
def cancel(deal_id: int, account: Account = Depends(admin_account), db: Session = Depends(get_db)):
    deal = find_deal(db, deal_id)
    if confirm_payments(db, deal):
        raise HTTPException(409, "Money has been paid in. It can only be released or refunded.")
    record(db, account, f"Cancelled deal #{deal.id}")
    move(db, deal, ("pending", "accepted"), "cancelled", "Klip admin", "Cancelled by Klip")
    return view(db, deal, "admin", account)


@router.post("/deals/{deal_id}/resolve")
def resolve(deal_id: int, body: ResolveIn, account: Account = Depends(admin_account),
            db: Session = Depends(get_db)):
    deal = find_deal(db, deal_id)
    if account.email in (deal.buyer_email, deal.seller_email):
        raise HTTPException(403, "You cannot judge your own deal.")
    record(db, account, f"Deal #{deal.id}: decided to {body.outcome}. {body.note}")
    move(db, deal, ("disputed",), f"{body.outcome}_due", "Klip admin",
         f"Decided to {body.outcome}: {body.note}")
    payouts.kick(deal.id)
    notify.tell(deal, "Klip decided your dispute", f"Decision: {body.outcome} the money. {body.note}",
                deal.buyer_email, deal.seller_email)
    return view(db, deal, "admin", account)


@router.post("/deals/{deal_id}/send-payout")
def send_payout(deal_id: int, account: Account = Depends(admin_account), db: Session = Depends(get_db)):
    """Send the money by M-Pesa now."""
    deal = find_deal(db, deal_id)
    record(db, account, f"Deal #{deal.id}: sent the payout through M-Pesa")
    payouts.start(db, deal)
    return view(db, deal, "admin", account)


@router.post("/deals/{deal_id}/retry-payout")
def retry_payout(deal_id: int, account: Account = Depends(admin_account), db: Session = Depends(get_db)):
    """Only after checking the M-Pesa statement and seeing that the money did NOT leave."""
    deal = find_deal(db, deal_id)
    record(db, account, f"Deal #{deal.id}: retried the payout after checking M-Pesa")
    payouts.retry(db, deal)
    return view(db, deal, "admin", account)


@router.post("/deals/{deal_id}/paid-out")
def paid_out(deal_id: int, body: PayoutIn, account: Account = Depends(admin_account),
             db: Session = Depends(get_db)):
    """Record a payment the admin has already sent by M-Pesa."""
    deal = find_deal(db, deal_id)
    if deal.status not in ("release_due", "refund_due"):
        raise HTTPException(409, "Nothing is due on this deal.")
    reference = body.reference.strip().upper()
    waiting = db.query(Payout).filter_by(deal_id=deal.id).first()
    if waiting and waiting.status == "paid":
        raise HTTPException(409, "M-Pesa already confirmed this payout.")
    if waiting and waiting.status in ("sending", "sent") and now() - waiting.updated_at < timedelta(minutes=30):
        raise HTTPException(409, "A payout is on its way. Wait for Safaricom's answer (up to 30 minutes).")
    if db.query(Deal).filter(Deal.payout_reference == reference).first():
        raise HTTPException(409, "That M-Pesa code is already recorded on another deal.")
    done = "released" if deal.status == "release_due" else "refunded"
    record(db, account, f"Deal #{deal.id}: {done}, M-Pesa code {reference}")
    move(db, deal, (deal.status,), done, "Klip admin", f"Money {done}. M-Pesa code {reference}",
         payout_reference=reference)
    notify.tell(deal, f"Money {done}", f"The money was {done} by M-Pesa. Code: {reference}.",
                deal.seller_email if done == "released" else deal.buyer_email)
    return view(db, deal, "admin", account)
