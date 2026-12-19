import secrets
from datetime import timedelta

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy.orm import Session

from app import email, site, totp
from app.config import FRONTEND_URL, REQUIRE_ADMIN_2FA
from app.db import get_db
from app.models import Account, now
from app.security import current_account, is_admin, make_token, passwords, read_token

router = APIRouter(prefix="/auth", tags=["Auth"])

MAX_ATTEMPTS = 5


class EmailIn(BaseModel):
    email: EmailStr


class RegisterIn(EmailIn):
    name: str = Field(min_length=2, max_length=100)
    password: str = Field(min_length=8, max_length=100)


class LoginIn(EmailIn):
    password: str = Field(max_length=100)
    code: str | None = Field(default=None, max_length=10)


class CodeIn(BaseModel):
    code: str = Field(max_length=10)


class OffIn(CodeIn):
    password: str = Field(max_length=100)


class VerifyIn(EmailIn):
    code: str = Field(min_length=6, max_length=6)
    password: str = Field(max_length=100)


class ChangeIn(BaseModel):
    current: str = Field(max_length=100)
    password: str = Field(min_length=8, max_length=100)


class ResetIn(BaseModel):
    token: str
    password: str = Field(min_length=8, max_length=100)


def find(db: Session, address: str) -> Account | None:
    return db.query(Account).filter(Account.email == address.lower()).first()


def session_for(account: Account) -> dict:
    # The admin can move money, so that login ends sooner
    lifetime = timedelta(hours=2) if is_admin(account) else timedelta(days=1)
    return {"token": make_token(account, "login", lifetime), "user": profile(account)}


def profile(account: Account) -> dict:
    return {
        "email": account.email, "name": account.name, "is_admin": is_admin(account),
        "two_step": bool(account.totp_on),
        "admin_needs_two_step": is_admin(account) and REQUIRE_ADMIN_2FA and not account.totp_on,
    }


def cooling_down(account: Account) -> bool:
    return bool(account.last_email_at and now() - account.last_email_at < timedelta(seconds=60))


def send_code(account: Account, tasks: BackgroundTasks) -> None:
    account.code = f"{secrets.randbelow(1_000_000):06d}"
    account.code_expires = now() + timedelta(minutes=30)
    account.failed_attempts = 0
    account.last_email_at = now()
    tasks.add_task(email.send, account.email, "Your Klip code",
                   f"Your Klip verification code is {account.code}. It expires in 30 minutes.")


@router.post("/register")
def register(body: RegisterIn, tasks: BackgroundTasks, db: Session = Depends(get_db)):
    account = find(db, body.email)
    if account and account.is_verified:
        raise HTTPException(400, "That email already has an account. Sign in or reset your password.")
    if account and cooling_down(account):
        raise HTTPException(429, "A code was just sent. Wait a minute and try again.")
    if not account:
        if site.get(db, "signups_open") != "1":
            raise HTTPException(503, "New sign-ups are paused for now.")
        account = Account(email=body.email.lower())
        db.add(account)
    account.name = body.name.strip()
    account.password_hash = passwords.hash(body.password)
    send_code(account, tasks)
    db.commit()
    return {"message": "Check your email for the code."}


@router.post("/verify")
def verify(body: VerifyIn, db: Session = Depends(get_db)):
    account = find(db, body.email)
    wrong = HTTPException(400, "Wrong or expired code.")
    if not account or account.is_verified or not account.code:
        raise wrong
    if account.failed_attempts >= MAX_ATTEMPTS or account.code_expires < now():
        raise wrong
    if not secrets.compare_digest(account.code.encode(), body.code.encode()):
        account.failed_attempts += 1
        db.commit()
        raise wrong
    # Someone else may have re-registered this email with their own password
    if not passwords.verify(body.password, account.password_hash):
        account.failed_attempts += 1
        db.commit()
        raise HTTPException(400, "Password does not match. Sign up again to get a new code.")
    account.is_verified = True
    account.code = None
    account.failed_attempts = 0
    db.commit()
    return session_for(account)


@router.post("/change-password")
def change_password(body: ChangeIn, account: Account = Depends(current_account),
                    db: Session = Depends(get_db)):
    if account.locked_until and account.locked_until > now():
        raise HTTPException(429, "Too many wrong passwords. Try again in 15 minutes.")
    if not passwords.verify(body.current, account.password_hash):
        account.failed_attempts += 1
        if account.failed_attempts >= MAX_ATTEMPTS:
            account.locked_until = now() + timedelta(minutes=15)
            account.failed_attempts = 0
        db.commit()
        raise HTTPException(400, "Your current password is wrong.")
    account.password_hash = passwords.hash(body.password)
    account.failed_attempts = 0
    db.commit()
    return session_for(account)  # every other device is signed out


@router.post("/resend")
def resend(body: EmailIn, tasks: BackgroundTasks, db: Session = Depends(get_db)):
    account = find(db, body.email)
    if account and not account.is_verified and not cooling_down(account):
        send_code(account, tasks)
        db.commit()
    return {"message": "If the account needs a code, one has been sent."}


@router.post("/login")
def login(body: LoginIn, db: Session = Depends(get_db)):
    account = find(db, body.email)
    if account and account.locked_until and account.locked_until > now():
        raise HTTPException(429, "Too many wrong passwords. Try again in 15 minutes.")
    if not account or not passwords.verify(body.password, account.password_hash):
        if account:
            account.failed_attempts += 1
            if account.failed_attempts >= MAX_ATTEMPTS:
                account.locked_until = now() + timedelta(minutes=15)
                account.failed_attempts = 0
            db.commit()
        raise HTTPException(401, "Incorrect email or password.")
    if account.is_blocked:
        raise HTTPException(403, "This account is blocked.")
    if not account.is_verified:
        raise HTTPException(403, "Email not verified")
    if account.totp_on:
        if not body.code:
            # The password was right: ask for the authenticator code
            return {"needs_code": True}
        step = totp.check(account.totp_secret or "", body.code, account.totp_last)
        if step is None:
            account.failed_attempts += 1
            if account.failed_attempts >= MAX_ATTEMPTS:
                account.locked_until = now() + timedelta(minutes=15)
                account.failed_attempts = 0
            db.commit()
            raise HTTPException(401, "That code is wrong or already used. Wait for a new one.")
        account.totp_last = step
    account.failed_attempts = 0
    account.locked_until = None
    db.commit()
    return session_for(account)


@router.post("/2fa/setup")
def two_step_setup(account: Account = Depends(current_account), db: Session = Depends(get_db)):
    if account.totp_on:
        raise HTTPException(409, "Two-step sign-in is already on.")
    account.totp_secret = totp.new_secret()
    db.commit()
    return {"secret": account.totp_secret, "uri": totp.uri(account.totp_secret, account.email)}


@router.post("/2fa/enable")
def two_step_enable(body: CodeIn, account: Account = Depends(current_account), db: Session = Depends(get_db)):
    if account.totp_on or not account.totp_secret:
        raise HTTPException(409, "Start the setup first.")
    step = totp.check(account.totp_secret, body.code, None)
    if step is None:
        raise HTTPException(400, "That code is wrong. Check the time on your phone and try again.")
    account.totp_on = True
    account.totp_last = step
    db.commit()
    return profile(account)


@router.post("/2fa/disable")
def two_step_disable(body: OffIn, account: Account = Depends(current_account), db: Session = Depends(get_db)):
    if not account.totp_on:
        raise HTTPException(409, "Two-step sign-in is already off.")
    if not passwords.verify(body.password, account.password_hash):
        raise HTTPException(401, "Incorrect password.")
    step = totp.check(account.totp_secret or "", body.code, account.totp_last)
    if step is None:
        raise HTTPException(400, "That code is wrong or already used.")
    account.totp_on = False
    account.totp_secret = None
    account.totp_last = None
    db.commit()
    return profile(account)


@router.post("/forgot")
def forgot(body: EmailIn, tasks: BackgroundTasks, db: Session = Depends(get_db)):
    account = find(db, body.email)
    if account and not account.is_blocked and not cooling_down(account):
        token = make_token(account, "reset", timedelta(hours=1))
        account.last_email_at = now()
        db.commit()
        tasks.add_task(email.send, account.email, "Reset your Klip password",
                       f"Set a new password (link expires in 1 hour):\n{FRONTEND_URL}/reset-password?token={token}")
    return {"message": "If the account exists, a reset link has been sent."}


@router.post("/reset")
def reset(body: ResetIn, db: Session = Depends(get_db)):
    account = read_token(db, body.token, "reset")
    if not account:
        raise HTTPException(400, "This reset link is invalid or has expired.")
    account.password_hash = passwords.hash(body.password)
    account.is_verified = True  # the link proves they own the inbox
    account.code = None
    account.failed_attempts = 0
    account.locked_until = None
    db.commit()
    return {"message": "Password updated. Please sign in."}


@router.get("/me")
def me(account: Account = Depends(current_account)):
    return profile(account)
