"""Authenticator-app codes (RFC 6238), with no extra package."""
import base64
import hashlib
import hmac
import secrets
import struct
import time
from urllib.parse import quote


def new_secret() -> str:
    return base64.b32encode(secrets.token_bytes(20)).decode().rstrip("=")


def _code(secret: str, step: int) -> str:
    key = base64.b32decode(secret + "=" * (-len(secret) % 8))
    digest = hmac.new(key, struct.pack(">Q", step), hashlib.sha1).digest()
    offset = digest[-1] & 15
    number = struct.unpack(">I", digest[offset:offset + 4])[0] & 0x7FFFFFFF
    return f"{number % 1_000_000:06d}"


def check(secret: str, code: str, last_used: int | None) -> int | None:
    """The time step the code belongs to, or None. A step can be used only once."""
    code = code.strip().replace(" ", "")
    now_step = int(time.time()) // 30
    for step in (now_step - 1, now_step, now_step + 1):
        if hmac.compare_digest(_code(secret, step), code) and (last_used is None or step > last_used):
            return step
    return None


def uri(secret: str, email: str) -> str:
    return f"otpauth://totp/Klip:{quote(email)}?secret={secret}&issuer=Klip"
