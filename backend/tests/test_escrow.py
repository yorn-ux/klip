"""Run from the backend folder:  python tests/test_escrow.py"""
import os
import sys
import tempfile

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.update(ENVIRONMENT="development", PAYMENTS_MODE="test", ADMIN_EMAIL="admin@ex.com",
                  RESEND_API_KEY="", FRONTEND_URL="http://localhost:3000")
os.environ.setdefault("DATABASE_URL", f"sqlite:///{tempfile.mkdtemp()}/test.db")

from fastapi.testclient import TestClient  # noqa: E402

import main  # noqa: E402
from app import email  # noqa: E402

sent = []
email.send = lambda to, subject, text: sent.append((to, text))
failures = []


def check(name, got, want):
    ok = got == want
    print("PASS" if ok else "FAIL", name, "" if ok else f"(got {got!r}, want {want!r})")
    if not ok:
        failures.append(name)


c = TestClient(main.app)
P = "/api/v1"


def signup(address):
    c.post(P + "/auth/register", json={"name": "Test User", "email": address, "password": "password123"})
    code = sent[-1][1].split("code is ")[1][:6]
    token = c.post(P + "/auth/verify", json={"email": address, "code": code}).json()["token"]
    return {"Authorization": f"Bearer {token}"}


buyer, seller, stranger, admin = (signup(a) for a in
                                  ("buyer@ex.com", "seller@ex.com", "x@ex.com", "admin@ex.com"))


def post(path, who, body=None):
    return c.post(P + path, headers=who, json=body or {})


def new_deal():
    r = post("/deals", buyer, {"title": "Used laptop", "terms": "Dell, working, with charger",
                               "amount": 15000, "my_role": "buyer", "other_email": "seller@ex.com"})
    return r.json()


d = new_deal()
u = f"/deals/{d['id']}"
check("fee is 2 percent", (d["fee"], d["seller_gets"]), (300, 14700))
check("stranger cannot see it", c.get(P + u, headers=stranger).status_code, 404)
check("cannot pay before acceptance", post(u + "/pay", buyer, {"phone": "0712345678"}).status_code, 409)
check("creator cannot accept own deal", post(u + "/accept", buyer).status_code, 403)
check("seller must give a number", post(u + "/accept", seller).status_code, 400)
check("seller accepts", post(u + "/accept", seller, {"phone": "0712 000 111"}).json()["status"], "accepted")
check("seller cannot pay", post(u + "/pay", seller, {"phone": "0712345678"}).status_code, 403)
check("buyer pays", post(u + "/pay", buyer, {"phone": "0712345678"}).status_code, 200)
check("money held", post(u + "/check-payment", buyer).json()["status"], "funded")
check("cannot cancel once funded", post(u + "/cancel", buyer).status_code, 409)
check("seller cannot release to self", post(u + "/release", seller).status_code, 403)
check("seller delivers", post(u + "/deliver", seller).json()["status"], "delivered")
check("buyer releases", post(u + "/release", buyer).json()["status"], "release_due")
check("cannot release twice", post(u + "/release", buyer).status_code, 409)
check("cannot dispute after release", post(u + "/dispute", buyer, {"reason": "changed my mind now"}).status_code, 409)
a = "/admin" + u
check("user cannot mark paid", post(a + "/paid-out", seller, {"reference": "ABC12345XY"}).status_code, 403)
check("admin queue", len(c.get(P + "/admin/deals", headers=admin).json()), 1)
check("admin records payout", post(a + "/paid-out", admin, {"reference": "abc12345xy"}).json()["status"], "released")
check("cannot pay out twice", post(a + "/paid-out", admin, {"reference": "ABC12345XY"}).status_code, 409)

d = new_deal()
u, a = f"/deals/{d['id']}", f"/admin/deals/{d['id']}"
post(u + "/accept", seller, {"phone": "0112000111"})
post(u + "/pay", buyer, {"phone": "254712345678"})
c.post(P + "/mpesa/callback", json={"Body": {"stkCallback": {"CheckoutRequestID": "made-up"}}})
check("fake callback ignored", c.get(P + u, headers=buyer).json()["status"], "accepted")
post(u + "/check-payment", buyer)
check("dispute", post(u + "/dispute", buyer, {"reason": "Nothing was delivered"}).json()["status"], "disputed")
check("buyer cannot release a dispute", post(u + "/release", buyer).status_code, 409)
check("admin refunds", post(a + "/resolve", admin, {"outcome": "refund", "note": "No proof of delivery"}).json()["status"], "refund_due")
check("refund recorded", post(a + "/paid-out", admin, {"reference": "XYZ98765AB"}).json()["status"], "refunded")

sent.clear()
import app.auth  # noqa: E402
app.auth.cooling_down = lambda account: False
c.post(P + "/auth/forgot", json={"email": "buyer@ex.com"})
token = sent[-1][1].split("token=")[1]
check("reset password", c.post(P + "/auth/reset", json={"token": token, "password": "newpassword1"}).status_code, 200)
check("old login ends", c.get(P + "/auth/me", headers=buyer).status_code, 401)
check("reset link works once", c.post(P + "/auth/reset", json={"token": token, "password": "newpassword2"}).status_code, 400)
for _ in range(5):
    c.post(P + "/auth/login", json={"email": "buyer@ex.com", "password": "wrong"})
check("guessing gets locked", c.post(P + "/auth/login", json={"email": "buyer@ex.com", "password": "newpassword1"}).status_code, 429)

print(f"{len(failures)} failures")
sys.exit(1 if failures else 0)
