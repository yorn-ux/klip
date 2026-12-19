"""Money coming in. Payouts are sent by hand by the admin and recorded."""
import base64
import logging
import re
import uuid
from datetime import datetime, timedelta, timezone

import httpx
from fastapi import HTTPException

from app import config

logger = logging.getLogger("klip.mpesa")


def normalize_phone(phone: str) -> str:
    digits = re.sub(r"[\s\-+]", "", phone)
    if digits.startswith("0"):
        digits = "254" + digits[1:]
    if not re.fullmatch(r"254[17]\d{8}", digits):
        raise HTTPException(400, "Enter a Safaricom number like 0712345678.")
    return digits


def _call(path: str, body: dict) -> dict:
    needed = [config.MPESA_CONSUMER_KEY, config.MPESA_CONSUMER_SECRET,
              config.MPESA_SHORTCODE, config.MPESA_PASSKEY, config.MPESA_CALLBACK_URL]
    if not all(needed):
        raise HTTPException(503, "M-Pesa payments are not set up yet.")
    host = "api" if config.MPESA_ENVIRONMENT == "production" else "sandbox"
    base = f"https://{host}.safaricom.co.ke"
    timestamp = datetime.now(timezone(timedelta(hours=3))).strftime("%Y%m%d%H%M%S")
    password = base64.b64encode(
        f"{config.MPESA_SHORTCODE}{config.MPESA_PASSKEY}{timestamp}".encode()
    ).decode()
    try:
        auth = httpx.get(
            f"{base}/oauth/v1/generate?grant_type=client_credentials",
            auth=(config.MPESA_CONSUMER_KEY, config.MPESA_CONSUMER_SECRET),
            timeout=20,
        )
        auth.raise_for_status()
        response = httpx.post(
            base + path,
            headers={"Authorization": f"Bearer {auth.json()['access_token']}"},
            json={"BusinessShortCode": config.MPESA_SHORTCODE, "Password": password,
                  "Timestamp": timestamp, **body},
            timeout=30,
        )
        # Safaricom's own words explain a refusal. The body holds no keys or passwords.
        logger.info("Safaricom %s answered %s: %s", path, response.status_code, response.text[:500])
        return response.json()
    except (httpx.HTTPError, ValueError, KeyError):
        raise HTTPException(502, "Could not reach M-Pesa. Try again.")


def base_and_token() -> tuple[str, str]:
    """Safaricom's address and a fresh access token. Raises 502 if it cannot be had."""
    if not (config.MPESA_CONSUMER_KEY and config.MPESA_CONSUMER_SECRET):
        raise HTTPException(503, "M-Pesa is not set up yet.")
    host = "api" if config.MPESA_ENVIRONMENT == "production" else "sandbox"
    base = f"https://{host}.safaricom.co.ke"
    try:
        auth = httpx.get(f"{base}/oauth/v1/generate?grant_type=client_credentials",
                         auth=(config.MPESA_CONSUMER_KEY, config.MPESA_CONSUMER_SECRET), timeout=20)
        auth.raise_for_status()
        return base, auth.json()["access_token"]
    except (httpx.HTTPError, ValueError, KeyError):
        raise HTTPException(502, "Could not reach M-Pesa. Try again.")


def request_payment(phone: str, amount: int, deal_id: int) -> str:
    """Send the PIN prompt to the buyer's phone. Returns the checkout ID."""
    if config.PAYMENTS_MODE == "test":
        return f"TEST-{uuid.uuid4().hex}"
    result = _call("/mpesa/stkpush/v1/processrequest", {
        "TransactionType": config.MPESA_TRANSACTION_TYPE,
        "Amount": amount,
        "PartyA": phone,
        "PartyB": config.MPESA_SHORTCODE,
        "PhoneNumber": phone,
        "CallBackURL": config.MPESA_CALLBACK_URL,
        "AccountReference": f"KLIP{deal_id}",
        "TransactionDesc": "Klip escrow",
    })
    if result.get("ResponseCode") != "0":
        reason = result.get("errorMessage") or result.get("ResponseDescription") or "M-Pesa refused the request."
        code = result.get("errorCode")
        raise HTTPException(502, f"M-Pesa said: {reason}" + (f" ({code})" if code else ""))
    return result["CheckoutRequestID"]


def payment_result(checkout_id: str) -> str:
    """Ask Safaricom directly. Returns paid, failed or pending."""
    if config.PAYMENTS_MODE == "test":
        return "paid"
    result = _call("/mpesa/stkpushquery/v1/query", {"CheckoutRequestID": checkout_id})
    code = result.get("ResultCode")
    if code is None:
        return "pending"
    return "paid" if str(code) == "0" else "failed"
