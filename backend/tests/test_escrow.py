"""Run from the backend folder:  python tests/test_escrow.py"""
import os
import sys
import tempfile

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.update(ENVIRONMENT="development", PAYMENTS_MODE="test", ADMIN_EMAIL="admin@ex.com",
                  RESEND_API_KEY="", RATE_LIMIT="off", FRONTEND_URL="http://localhost:3000", CRON_SECRET="cron-test")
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
    token = c.post(P + "/auth/verify", json={"email": address, "code": code, "password": "password123"}).json()["token"]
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

# the admin cannot create deals, and nobody can start a deal with the admin
mine = {"title": "Admin deal", "terms": "Ten characters or more", "amount": 100, "my_role": "buyer", "other_email": "seller@ex.com"}
check("admin cannot create deals", post("/deals", admin, mine).status_code, 403)
check("cannot start a deal with the admin", post("/deals", seller, {**mine, "other_email": "admin@ex.com"}).status_code, 400)

# admin tools and hardening
boss = {"Authorization": "Bearer " + signup("boss2@ex.com")["Authorization"].split()[1]}
check("normal user blocked from admin", c.get(P + "/admin/overview", headers=seller).status_code, 403)
o = c.get(P + "/admin/overview", headers=admin).json()
check("fees counted", o["fees_earned"], 300)
check("search deals", len(c.get(P + "/admin/all-deals?q=laptop", headers=admin).json()), 2)
check("payments listed", len(c.get(P + "/admin/payments", headers=admin).json()), 2)
uid = [u for u in c.get(P + "/admin/users?q=stranger", headers=admin).json()], 
uid = c.get(P + "/admin/users?q=x@ex", headers=admin).json()[0]["id"]
post(f"/admin/users/{uid}/block", admin, {"blocked": True})
check("blocked user is out", c.get(P + "/auth/me", headers=stranger).status_code, 401)
post("/admin/settings", admin, {"signups_open": False, "deals_open": False, "announcement": "Back soon"})
check("signups paused", c.post(P + "/auth/register", json={"name": "New", "email": "n@ex.com", "password": "password123"}).status_code, 503)
check("new deals paused", post("/deals", seller, {"title": "Chair", "terms": "A wooden chair please", "amount": 500, "my_role": "seller", "other_email": "x@ex.com", "phone": "0712345678"}).status_code, 503)
check("announcement shown", c.get(P + "/site").json()["announcement"], "Back soon")
check("admin log kept", len(c.get(P + "/admin/log", headers=admin).json()) >= 4, True)
post("/admin/settings", admin, {"signups_open": True, "deals_open": True, "announcement": ""})

# pre-registration takeover: an attacker overwrites the password before the owner verifies
c.post(P + "/auth/register", json={"name": "Owner", "email": "v@ex.com", "password": "ownerpass123"})
app.auth.cooling_down = lambda account: False
c.post(P + "/auth/register", json={"name": "Evil", "email": "v@ex.com", "password": "attackerpass1"})
code = sent[-1][1].split("code is ")[1][:6]
check("code with other password refused", c.post(P + "/auth/verify", json={"email": "v@ex.com", "code": code, "password": "ownerpass123"}).status_code, 400)

r = c.post(P + "/auth/change-password", headers=seller, json={"current": "password123", "password": "changed12345"})
check("change password", r.status_code, 200)
check("other sessions end", c.get(P + "/auth/me", headers=seller).status_code, 401)
check("security headers", c.get("/health").headers["x-frame-options"], "DENY")

# two-step sign-in
import app.security  # noqa: E402
from app import totp  # noqa: E402
r = post("/auth/2fa/setup", admin).json()
secret = r["secret"]
check("setup gives an authenticator link", r["uri"].startswith("otpauth://totp/Klip:"), True)
check("wrong code refused", post("/auth/2fa/enable", admin, {"code": "000000"}).status_code, 400)
step = int(__import__("time").time()) // 30
check("right code turns it on", post("/auth/2fa/enable", admin, {"code": totp._code(secret, step)}).json()["two_step"], True)
check("login asks for the code", c.post(P + "/auth/login", json={"email": "admin@ex.com", "password": "password123"}).json(), {"needs_code": True})
check("wrong login code", c.post(P + "/auth/login", json={"email": "admin@ex.com", "password": "password123", "code": "123456"}).status_code, 401)
check("used code refused (replay)", c.post(P + "/auth/login", json={"email": "admin@ex.com", "password": "password123", "code": totp._code(secret, step)}).status_code, 401)
nxt = c.post(P + "/auth/login", json={"email": "admin@ex.com", "password": "password123", "code": totp._code(secret, step + 1)})
check("next code signs in", nxt.status_code, 200)
app.security.REQUIRE_ADMIN_2FA = True
check("admin with 2FA allowed", c.get(P + "/admin/overview", headers=admin).status_code, 200)
app.security.REQUIRE_ADMIN_2FA = False

# admin must use two-step sign-in when it is required
app.security.REQUIRE_ADMIN_2FA = True
from app.db import SessionLocal  # noqa: E402
from app.models import Account  # noqa: E402
with SessionLocal() as s:
    acct = s.query(Account).filter_by(email="admin@ex.com").first()
    acct.totp_on = False
    s.commit()
check("admin without 2FA refused", c.get(P + "/admin/overview", headers=admin).status_code, 403)
app.security.REQUIRE_ADMIN_2FA = False

# notifications and automatic release
buyer, sell2 = signup("b2@ex.com"), signup("s2@ex.com")
sent.clear()
n = post("/deals", buyer, {"title": "Phone", "terms": "A used phone in good shape", "amount": 3000, "my_role": "buyer", "other_email": "s2@ex.com"}).json()
check("other side is emailed", any(m[0] == "s2@ex.com" for m in sent), True)
nu = f"/deals/{n['id']}"
import app.deals  # noqa: E402
from app.models import Deal  # noqa: E402
from datetime import timedelta  # noqa: E402
post(nu + "/accept", sell2, {"phone": "0112000111"})
post(nu + "/pay", buyer, {"phone": "254712345678"})
post(nu + "/check-payment", buyer)
check("delivered", post(nu + "/deliver", sell2).json()["status"], "delivered")
check("auto-release time shown", "auto_release_at" in c.get(P + nu, headers=buyer).json(), True)
check("not released early", c.get(P + nu, headers=buyer).json()["status"], "delivered")
with SessionLocal() as s:
    d = s.get(Deal, n["id"])
    d.updated_at = d.updated_at - timedelta(days=4)
    s.commit()
check("silent buyer: released", c.get(P + nu, headers=buyer).json()["status"], "release_due")
check("sweep needs the secret", c.post(P + "/internal/sweep").status_code, 404)
check("sweep works with it", c.post(P + "/internal/sweep", headers={"X-Cron-Secret": "cron-test"}).status_code, 200)

# photos
import base64  # noqa: E402
def funded_deal(title):
    deal = post("/deals", buyer, {"title": title, "terms": "Something real and specific", "amount": 3000, "my_role": "buyer", "other_email": "s2@ex.com"}).json()
    url = f"/deals/{deal['id']}"
    post(url + "/accept", sell2, {"phone": "0112000111"})
    post(url + "/pay", buyer, {"phone": "254712345678"})
    post(url + "/check-payment", buyer)
    return deal["id"], url

f1, u1 = funded_deal("Camera")
png = base64.b64encode(b"\x89PNG\r\n\x1a\n" + b"x" * 200).decode()
r = post(u1 + "/files", buyer, {"data": png})
check("photo added", r.status_code, 200)
fid = r.json()["id"]
check("photo is served back as an image", c.get(P + f"{u1}/files/{fid}", headers=buyer).headers["content-type"], "image/png")
check("admin can see it", c.get(P + f"{u1}/files/{fid}", headers=admin).status_code, 200)
check("outsider cannot see it", c.get(P + f"{u1}/files/{fid}", headers=signup("out@ex.com")).status_code, 404)
check("html pretending to be a photo refused", post(u1 + "/files", buyer, {"data": base64.b64encode(b"<script>alert(1)</script>").decode()}).status_code, 400)
check("not base64 refused", post(u1 + "/files", buyer, {"data": "%%%not-base64%%%"}).status_code, 400)
check("huge photo refused", post(u1 + "/files", buyer, {"data": base64.b64encode(b"\xff\xd8\xff" + b"0" * 1_520_000).decode()}).status_code, 413)
check("listed on the deal", len(c.get(P + u1, headers=buyer).json()["files"]), 1)
for _ in range(5):
    post(u1 + "/files", buyer, {"data": png})
check("limit of 6 photos each", post(u1 + "/files", buyer, {"data": png}).status_code, 429)
f2, u2 = funded_deal("Lens")
check("file id of another deal not served", c.get(P + f"{u2}/files/{fid}", headers=buyer).status_code, 404)

# M-Pesa payouts, with a pretend Safaricom
import app.config as cfg  # noqa: E402
import app.payouts as payouts  # noqa: E402
from app.models import Payout  # noqa: E402
cfg.PAYOUTS_MODE, cfg.MPESA_B2C_INITIATOR, cfg.MPESA_B2C_CREDENTIAL = "b2c", "init", "cred"
cfg.MPESA_B2C_SHORTCODE, cfg.MPESA_B2C_TOKEN = "600000", "t" * 30
cfg.MPESA_CALLBACK_URL, cfg.MPESA_CONSUMER_KEY, cfg.MPESA_CONSUMER_SECRET = "https://api.ex.com/api/v1/mpesa/callback", "k", "s"
answers = [("sent", "Accepted by Safaricom")]
asked = []
payouts.ask_safaricom = lambda p: (asked.append(p.amount), answers[0])[1]
def result_body(originator, code=0, amount=2940, receipt="QWE1234567"):
    return {"Result": {"ResultCode": code, "ResultDesc": "ok", "OriginatorConversationID": originator,
                       "ResultParameters": {"ResultParameter": [{"Key": "TransactionReceipt", "Value": receipt}, {"Key": "TransactionAmount", "Value": amount}]}}}
def originator(deal_id):
    with SessionLocal() as s:
        return s.query(Payout).filter_by(deal_id=deal_id).first().originator_id
def payout_of(deal_id):
    return c.get(P + f"/admin/deals/{deal_id}", headers=admin).json() if False else c.get(P + "/admin/all-deals?q=Camera", headers=admin).json()

post(u1 + "/deliver", sell2)
post(u1 + "/release", buyer)
check("release is due", c.get(P + u1, headers=buyer).json()["status"], "release_due")
check("buyer cannot send payouts", post(f"/admin/deals/{f1}/send-payout", buyer).status_code, 403)
check("admin sends payout", post(f"/admin/deals/{f1}/send-payout", admin).json()["payout"]["status"], "sent")
check("fee taken from the seller's side", asked, [2940])
check("cannot send twice", post(f"/admin/deals/{f1}/send-payout", admin).status_code, 409)
check("manual record blocked while on its way", post(f"/admin/deals/{f1}/paid-out", admin, {"reference": "MANUAL12345"}).status_code, 409)
o1 = originator(f1)
bad = c.post(P + "/mpesa/b2c/wrong-token/result", json=result_body(o1))
check("wrong secret in address refused", bad.status_code, 404)
c.post(P + f"/mpesa/b2c/{'t' * 30}/result", json=result_body(o1, amount=1))
check("amount mismatch is not trusted", c.get(P + u1, headers=buyer).json()["status"], "release_due")
check("payout flagged unknown", post(f"/admin/deals/{f1}/retry-payout", admin).json()["payout"]["status"], "sent")
o1 = originator(f1)
c.post(P + f"/mpesa/b2c/{'t' * 30}/result", json=result_body("made-up-id"))
check("unknown payout id ignored", c.get(P + u1, headers=buyer).json()["status"], "release_due")
c.post(P + f"/mpesa/b2c/{'t' * 30}/result", json=result_body(o1))
done = c.get(P + u1, headers=buyer).json()
check("result closes the deal", done["status"], "released")
check("deal history has the receipt", "QWE1234567" in done["history"][-1]["note"], True)
c.post(P + f"/mpesa/b2c/{'t' * 30}/result", json=result_body(o1))
check("repeated result changes nothing", c.get(P + u1, headers=buyer).json()["status"], "released")
check("paid payout cannot be retried", post(f"/admin/deals/{f1}/retry-payout", admin).status_code, 409)

# refused request can be retried; automatic mode starts by itself
answers[0] = ("failed", "Insufficient funds")
check("nothing to send before it is due", post(f"/admin/deals/{f2}/send-payout", admin).status_code, 409)
post(u2 + "/deliver", sell2)
cfg.PAYOUTS_AUTO = True
post(u2 + "/release", buyer)
check("automatic mode starts the payout", c.get(P + "/admin/all-deals?q=Lens", headers=admin).json()[0]["payout"]["status"], "failed")
answers[0] = ("sent", "Accepted by Safaricom")
check("retry after a refusal", post(f"/admin/deals/{f2}/retry-payout", admin).json()["payout"]["status"], "sent")
c.post(P + f"/mpesa/b2c/{'t' * 30}/result", json=result_body(originator(f2), receipt="ZZZ9999999"))
check("second deal closes", c.get(P + u2, headers=buyer).json()["status"], "released")
cfg.PAYOUTS_AUTO, cfg.PAYOUTS_MODE = False, "manual"
check("switched off: nothing to send", post(f"/admin/deals/{f1}/send-payout", admin).status_code, 409)

# payment checks cope with Safaricom's bad moments
import app.mpesa as mpesa_mod  # noqa: E402
from app.models import Payment, now  # noqa: E402
bb, ss = signup("b5@ex.com"), signup("s5@ex.com")
dd = post("/deals", bb, {"title": "Bike", "terms": "A blue bicycle with a bell", "amount": 4000, "my_role": "buyer", "other_email": "s5@ex.com"}).json()
du = f"/deals/{dd['id']}"
post(du + "/accept", ss, {"phone": "0112000111"})
real = mpesa_mod.payment_result
with SessionLocal() as s:
    s.add(Payment(deal_id=dd["id"], checkout_id="OLD-ONE", phone="254712345678", created_at=now() - timedelta(minutes=40)))
    s.add(Payment(deal_id=dd["id"], checkout_id="NEW-ONE", phone="254712345678"))
    s.commit()
answers_q = {"OLD-ONE": "missing", "NEW-ONE": "pending"}
mpesa_mod.payment_result = lambda cid: answers_q[cid]
r = post(du + "/check-payment", bb)
check("still waiting says so", "Not confirmed yet" in r.json().get("message", ""), True)
with SessionLocal() as s:
    check("old unanswered prompt is dropped", s.query(Payment).filter_by(checkout_id="OLD-ONE").first().status, "failed")
    check("new prompt keeps waiting", s.query(Payment).filter_by(checkout_id="NEW-ONE").first().status, "pending")
answers_q["NEW-ONE"] = "paid"
check("then the paid one counts", post(du + "/check-payment", bb).json()["status"], "funded")
mpesa_mod.payment_result = real
dd2 = post("/deals", bb, {"title": "Pump", "terms": "A floor pump for bicycle tyres", "amount": 500, "my_role": "buyer", "other_email": "s5@ex.com"}).json()
post(f"/deals/{dd2['id']}/accept", ss, {"phone": "0112000111"})
with SessionLocal() as s:
    s.add(Payment(deal_id=dd2["id"], checkout_id="TIMED-OUT", phone="254712345678", status="failed"))
    s.commit()
check("failed prompt explained", "Press Pay to try again" in post(f"/deals/{dd2['id']}/check-payment", bb).json().get("message", ""), True)

# a firewall page instead of data is treated as "try later", not as an error
cfg.PAYMENTS_MODE = "mpesa"
cfg.MPESA_CONSUMER_KEY, cfg.MPESA_CONSUMER_SECRET = "k", "s"
cfg.MPESA_SHORTCODE, cfg.MPESA_PASSKEY, cfg.MPESA_CALLBACK_URL = "174379", "p", "https://x.example/api/v1/mpesa/callback"
class Page:
    status_code, text = 403, "<html>blocked</html>"
    def json(self):
        raise ValueError
mpesa_mod._token["https://sandbox.safaricom.co.ke"] = ("t", __import__("time").monotonic() + 100)
mpesa_mod.httpx.post = lambda *a, **k: Page()
check("firewall page means pending", mpesa_mod.payment_result("X"), "pending")
cfg.PAYMENTS_MODE = "test"

from app import ratelimit  # noqa: E402
ratelimit.ENABLED = True
codes = [c.post(P + "/auth/login", json={"email": "no@ex.com", "password": "x"}).status_code for _ in range(17)]
check("rate limited", codes[-1], 429)

print(f"{len(failures)} failures")
sys.exit(1 if failures else 0)
