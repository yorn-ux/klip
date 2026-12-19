# Klip

Escrow for two people who do not yet trust each other.

1. One person writes down the deal and price. The other accepts.
2. The buyer pays by M-Pesa. Klip holds the money.
3. The seller delivers.
4. The buyer releases the money. If they disagree, either side opens a dispute and the admin decides.

Money comes in automatically (M-Pesa STK push, confirmed with Safaricom).
**Money goes out by hand:** the admin page lists who to pay and how much; send it by M-Pesa, then record the confirmation code.

## Run locally

```bash
cd backend
pip install -r requirements.txt
cp .env.example .env        # test payments, SQLite
uvicorn main:app --reload
```

```bash
cd frontend
npm install
npm run dev
```

With no email service set, verification codes are printed in the backend log.
Run the tests with `python tests/test_escrow.py` from `backend/`.

## Accounts without email

To create a verified account or set a password (for testing, or before you have a domain):

```bash
cd backend
pip install passlib pg8000
python create_user.py you@example.com "Your Name"
```

## Deploy

Backend (Render), from `backend/`: `gunicorn -k uvicorn.workers.UvicornWorker main:app`

| Variable | Purpose |
|---|---|
| `SECRET_KEY` | 32+ random characters (required) |
| `DATABASE_URL` | PostgreSQL connection string |
| `FRONTEND_URL` | Your site, no trailing slash |
| `CORS_ALLOWED_ORIGINS` | Only if different from `FRONTEND_URL` |
| `ADMIN_EMAIL` | The account with this email is the admin |
| `REQUIRE_ADMIN_2FA` | `1` (default): the admin area stays locked until the admin turns on two-step sign-in in Account |
| `AUTO_RELEASE_DAYS` | `3` (default). Days of buyer silence after delivery before the money is released to the seller. `0` turns it off |
| `CRON_SECRET` | Long random text. Lets a free timer call the sweep (see below). Leave empty to switch off |
| `RATE_LIMIT` | Leave unset. `off` disables the request limit (for tests only) |
| `FEE_PERCENT` | Klip's fee, default 2 |
| `RESEND_API_KEY`, `RESEND_FROM_EMAIL` | Email (needs a verified domain to reach other people) |
| `MPESA_ENVIRONMENT` | `sandbox` or `production` |
| `MPESA_CONSUMER_KEY`, `MPESA_CONSUMER_SECRET`, `MPESA_SHORTCODE`, `MPESA_PASSKEY` | From the Daraja portal |
| `MPESA_CALLBACK_URL` | `https://<backend>/api/v1/mpesa/callback` |

Remove `PAYMENTS_MODE` in production. Frontend (Vercel), from `frontend/`: set `NEXT_PUBLIC_API_URL` to the backend address. Optional: `NEXT_PUBLIC_SUPPORT_EMAIL` (shown in the footer) and `NEXT_PUBLIC_FEE_PERCENT` (must match `FEE_PERCENT`).

## Before taking real money

- Get legal advice on whether holding customers' money needs Central Bank of Kenya authorisation.
- Test deposits in the Safaricom sandbox.
- Write terms of use, a privacy policy and your dispute rules.

## Admin pages

Sign in with the admin email and open `/admin`.

| Page | What you do there |
|---|---|
| Overview | Money held, fees earned, and which services are set up |
| Queue | Decide disputes and record payouts and refunds |
| Deals | Search every deal; cancel one that has not been paid |
| Users | Search clients; block or unblock |
| Payments | Every M-Pesa prompt and its result |
| Activity | What the admin has done |
| Settings | Pause sign-ups or new deals, show an announcement |

## Security

- Admin sessions last 2 hours, others 1 day. Changing the password ends other sessions.
- Repeated requests from one address are refused for a minute. Each server worker counts separately, so this slows abuse rather than stopping it.
- The admin must use an authenticator app (Account page). Lost your phone? Run `python create_user.py <admin email>` and set a password: it also turns two-step sign-in off, so you can set it up again.
- People get emails when a deal needs them (invite, accepted, money held, delivered, released, dispute, payout due). They only arrive once a domain is verified in Resend.

## Automatic release

If a buyer says nothing for `AUTO_RELEASE_DAYS` after the seller marks a deal delivered, the deal moves to "release due" and an email asks the admin to send the money. This runs whenever a deal, the dashboard or the admin queue is opened. To make it run on its own, set `CRON_SECRET` on Render and add a free timer at cron-job.org: every hour, `POST https://YOUR-API/api/v1/internal/sweep`, with the header `X-Cron-Secret: <the same secret>`.
