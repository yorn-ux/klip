import os
import secrets
from decimal import Decimal

from dotenv import load_dotenv

load_dotenv()

ENVIRONMENT = os.getenv("ENVIRONMENT", "production").lower()
IS_DEV = ENVIRONMENT == "development"


def _secret_key() -> str:
    key = os.getenv("SECRET_KEY")
    if key and len(key) >= 32:
        return key
    if IS_DEV:
        return secrets.token_hex(32)
    raise RuntimeError("SECRET_KEY must be set to at least 32 random characters.")


SECRET_KEY = _secret_key()
DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./klip.db").strip()
FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:3000").rstrip("/")
CORS_ORIGINS = [
    o.strip().rstrip("/")
    for o in os.getenv("CORS_ALLOWED_ORIGINS", FRONTEND_URL).split(",")
    if o.strip()
]
ADMIN_EMAIL = os.getenv("ADMIN_EMAIL", "").lower().strip()
FEE_PERCENT = Decimal(os.getenv("FEE_PERCENT", "2"))

# The admin can move money, so the admin must use an authenticator app (off by default in development)
REQUIRE_ADMIN_2FA = os.getenv("REQUIRE_ADMIN_2FA", "0" if IS_DEV else "1") == "1"
# Days after "delivered" before silence from the buyer releases the money. 0 turns it off.
AUTO_RELEASE_DAYS = int(os.getenv("AUTO_RELEASE_DAYS", "3"))
# Lets a free cron service call /api/v1/internal/sweep. Leave empty to switch that off.
CRON_SECRET = os.getenv("CRON_SECRET", "")

RESEND_API_KEY = os.getenv("RESEND_API_KEY", "")
RESEND_FROM_EMAIL = os.getenv("RESEND_FROM_EMAIL", "")

# "mpesa" talks to Safaricom. "test" fakes payments and is allowed only in development.
PAYMENTS_MODE = os.getenv("PAYMENTS_MODE", "mpesa").lower()
if PAYMENTS_MODE == "test" and not IS_DEV:
    raise RuntimeError("PAYMENTS_MODE=test is only allowed with ENVIRONMENT=development.")

# Paying sellers and refunding buyers. "manual": the admin sends by hand and records the code.
# "b2c": Klip sends through Safaricom. "test" fakes it and is allowed only in development.
PAYOUTS_MODE = os.getenv("PAYOUTS_MODE", "manual").lower()
if PAYOUTS_MODE == "test" and not IS_DEV:
    raise RuntimeError("PAYOUTS_MODE=test is only allowed with ENVIRONMENT=development.")
# 1: start the payout as soon as money is due. 0 (default): the admin presses a button.
PAYOUTS_AUTO = os.getenv("PAYOUTS_AUTO", "0") == "1"
MPESA_B2C_INITIATOR = os.getenv("MPESA_B2C_INITIATOR", "")
MPESA_B2C_CREDENTIAL = os.getenv("MPESA_B2C_CREDENTIAL", "")
MPESA_B2C_SHORTCODE = os.getenv("MPESA_B2C_SHORTCODE", "")
MPESA_B2C_TOKEN = os.getenv("MPESA_B2C_TOKEN", "")  # secret part of the result address
MPESA_B2C_PATH = os.getenv("MPESA_B2C_PATH", "/mpesa/b2c/v3/paymentrequest")

MPESA_ENVIRONMENT = os.getenv("MPESA_ENVIRONMENT", "sandbox").lower()
MPESA_CONSUMER_KEY = os.getenv("MPESA_CONSUMER_KEY", "")
MPESA_CONSUMER_SECRET = os.getenv("MPESA_CONSUMER_SECRET", "")
MPESA_SHORTCODE = os.getenv("MPESA_SHORTCODE", "")
MPESA_PASSKEY = os.getenv("MPESA_PASSKEY", "")
MPESA_TRANSACTION_TYPE = os.getenv("MPESA_TRANSACTION_TYPE", "CustomerPayBillOnline")
MPESA_CALLBACK_URL = os.getenv("MPESA_CALLBACK_URL", "")
