"""Short emails that tell people a deal needs them. Never allowed to break a request."""
import threading

from app import email
from app.config import ADMIN_EMAIL, FRONTEND_URL, IS_DEV
from app.models import Deal


def tell(deal: Deal, subject: str, line: str, *to: str) -> None:
    text = f"{line}\n\n{deal.title} (KES {deal.amount:,})\nOpen it: {FRONTEND_URL}/deals/{deal.id}\n\nKlip"
    for address in {a for a in to if a}:
        if IS_DEV:
            email.send(address, subject, text)  # in order, so tests can read it
        else:
            threading.Thread(target=email.send, args=(address, subject, text), daemon=True).start()


def tell_admin(deal: Deal, subject: str, line: str) -> None:
    tell(deal, subject, line, ADMIN_EMAIL)
