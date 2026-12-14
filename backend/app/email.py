import logging

import httpx

from app.config import IS_DEV, RESEND_API_KEY, RESEND_FROM_EMAIL

logger = logging.getLogger("klip.email")


def send(to: str, subject: str, text: str) -> None:
    if not (RESEND_API_KEY and RESEND_FROM_EMAIL):
        # Codes and links are secrets: only print them on your own machine
        logger.warning("Email not configured. To %s: %s %s", to, subject, text if IS_DEV else "")
        return
    try:
        httpx.post(
            "https://api.resend.com/emails",
            headers={"Authorization": f"Bearer {RESEND_API_KEY}"},
            json={"from": f"Klip <{RESEND_FROM_EMAIL}>", "to": [to], "subject": subject, "text": text},
            timeout=15,
        ).raise_for_status()
    except httpx.HTTPError as error:
        logger.error("Email to %s failed: %s", to, error)
