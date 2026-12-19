"""Create a verified account, or set a new password for one, without any email.

Works on Termux, Windows and Linux. Needs only:  pip install passlib pg8000
From the backend folder:  python create_user.py you@example.com "Your Name"
It asks for the database connection string and the password, and stores neither in a file.
The app must have started once, so that its tables exist.
"""
import getpass
import os
import ssl
import sys
from datetime import datetime, timezone
from urllib.parse import parse_qs, unquote, urlparse

try:
    import pg8000.native
    from passlib.hash import pbkdf2_sha256
except ImportError:
    sys.exit("First run:  pip install passlib pg8000")


def connect(url: str):
    parts = urlparse(url)
    if parts.scheme.split("+")[0] not in ("postgres", "postgresql") or not parts.hostname:
        sys.exit("That is not a PostgreSQL connection string.")
    local = parts.hostname in ("localhost", "127.0.0.1")
    use_ssl = not local and parse_qs(parts.query).get("sslmode") != ["disable"]
    return pg8000.native.Connection(
        user=unquote(parts.username or ""),
        password=unquote(parts.password or ""),
        host=parts.hostname,
        port=parts.port or 5432,
        database=parts.path.lstrip("/"),
        ssl_context=ssl.create_default_context() if use_ssl else None,
    )


def main() -> None:
    if len(sys.argv) < 2 or "@" not in sys.argv[1]:
        sys.exit('Usage: python create_user.py you@example.com "Your Name"')
    email = sys.argv[1].strip().lower()
    name = sys.argv[2] if len(sys.argv) > 2 else "Test User"

    url = os.getenv("DATABASE_URL") or input("Database connection string (from Neon): ")
    db = connect(url.strip().strip("'\""))

    password = getpass.getpass("New password (8+ characters, typing is hidden): ")
    if len(password) < 8:
        sys.exit("Password must be at least 8 characters.")
    # Same format and strength as app/security.py
    hashed = pbkdf2_sha256.using(rounds=300_000).hash(password)

    if db.run("SELECT id FROM accounts WHERE email = :email", email=email):
        db.run(
            "UPDATE accounts SET password_hash = :hashed, is_verified = TRUE, is_blocked = FALSE, "
            "code = NULL, failed_attempts = 0, locked_until = NULL WHERE email = :email",
            hashed=hashed, email=email,
        )
        # Lost your phone? Running this also turns off two-step sign-in, so you can set it up again
        try:
            db.run("UPDATE accounts SET totp_on = FALSE, totp_secret = NULL, totp_last = NULL WHERE email = :email",
                   email=email)
        except Exception:
            pass  # the app has not been updated yet, so there is nothing to turn off
        action = "Updated"
    else:
        db.run(
            "INSERT INTO accounts (email, name, password_hash, is_verified, is_blocked, "
            "failed_attempts, created_at) VALUES (:email, :name, :hashed, TRUE, FALSE, 0, :now)",
            email=email, name=name, hashed=hashed,
            now=datetime.now(timezone.utc).replace(tzinfo=None),
        )
        action = "Created"

    db.close()
    print(f"{action} {email}. You can sign in now.")


if __name__ == "__main__":
    main()
