"""Create a verified account, or set a new password for one, without any email.

From the backend folder:  python create_user.py you@example.com "Your Name"
It asks for the database connection string and the password, and stores neither in a file.
"""
import getpass
import os
import sys

# This script only touches the database, so it does not need the server's secret key
os.environ["ENVIRONMENT"] = "development"

if len(sys.argv) < 2 or "@" not in sys.argv[1]:
    sys.exit('Usage: python create_user.py you@example.com "Your Name"')

if not os.getenv("DATABASE_URL"):
    url = input("Database connection string (from Neon): ").strip().strip("'\"")
    if not url.startswith(("postgres://", "postgresql://")):
        sys.exit("That is not a PostgreSQL connection string.")
    os.environ["DATABASE_URL"] = url

from app.db import Base, SessionLocal, engine  # noqa: E402
from app.models import Account  # noqa: E402
from app.security import passwords  # noqa: E402

password = getpass.getpass("New password (8+ characters, typing is hidden): ")
if len(password) < 8:
    sys.exit("Password must be at least 8 characters.")

Base.metadata.create_all(engine)
email = sys.argv[1].strip().lower()

with SessionLocal() as db:
    account = db.query(Account).filter(Account.email == email).first()
    action = "Updated" if account else "Created"
    if not account:
        account = Account(email=email, name=sys.argv[2] if len(sys.argv) > 2 else "Test User")
        db.add(account)
    account.password_hash = passwords.hash(password)
    account.is_verified = True
    account.is_blocked = False
    account.code = None
    account.failed_attempts = 0
    account.locked_until = None
    db.commit()

print(f"{action} {email}. You can sign in now.")
