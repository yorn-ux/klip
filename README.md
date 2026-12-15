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
- Not yet in place: a second sign-in step for the admin. Add it before handling large sums.
