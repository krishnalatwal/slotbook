# SlotBook

Book appointments at clinics and salons online — no account needed to book.
A business sets up services and hours once, shares one link, and manages
bookings from a dashboard.

**Live demo:** frontend on Vercel, API on Render, Postgres + Auth on
Supabase — all free tiers, no card.

## How it works

- **Customer:** opens `/b/<business-name>`, picks a service, a day and a
  free time, enters name + phone, gets a booking reference. The reference
  (+ phone) cancels or reschedules the booking later — no account.
- **Business owner:** signs up with email + password (Supabase Auth), adds
  services, working hours and staff, and confirms / cancels / completes
  bookings from the dashboard.

## The engineering that matters

- **Slots are generated server-side** from working hours, service duration,
  buffers and live bookings. The client never decides what is free.
- **No double-bookings:** creating a booking locks the business row inside
  one transaction and re-checks the slot, so two simultaneous requests for
  the same time cannot both succeed — the loser gets a 409 ("slot just
  taken"). A partial unique index is a second line of defence.
- **Multi-staff calendars:** pick a person, or "any available" — the slot
  is free when at least one staff member is free, and the booking is
  assigned to a free staff member automatically.
- **Times:** v1 assumes Indian Standard Time for everyone (stated in the
  UI). Working hours are IST wall-clock times; bookings are stored as UTC.

## Repo layout

```
slotbook/
├── backend/        FastAPI + SQLAlchemy API (see backend/README.md)
│   ├── main.py, database.py, models.py, schemas.py
│   ├── auth.py     Supabase JWT verification via JWKS
│   ├── slots.py    slot generation + overlap rules
│   ├── routes_public.py   business pages, availability, bookings
│   ├── routes_owner.py    setup + dashboard
│   ├── schema.sql  same schema for the Supabase SQL Editor
│   └── seed.py     fictional demo business for local dev
├── frontend/       React 19 + Vite + Tailwind v4 (see frontend/README.md)
│   └── src/pages/  Home, Auth, Booking, Manage, Setup, Dashboard
├── render.yaml     Render Blueprint (free-tier web service)
└── README.md
```

## Run it locally

```bash
# Backend (needs Python 3.11+)
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # fill in SUPABASE_URL + DATABASE_URL
uvicorn main:app --reload   # http://localhost:8000

# Frontend (needs Node 20+)
cd ../frontend
npm install
cp .env.example .env   # fill in VITE_API_URL + Supabase values
npm run dev            # http://localhost:5173
```

With no `.env` files at all, the backend falls back to a local SQLite file
and the frontend loads but reports that Supabase is unconfigured — enough
to look at the UI, not enough to sign in or book.

## Deploy

- **Database + Auth:** create a Supabase project (free tier), enable
  email/password sign-in, copy the project URL + Postgres connection
  string. Optionally run `backend/schema.sql` in the SQL Editor (the API
  creates the tables itself on startup if you skip this).
- **Backend:** Render free tier, from `render.yaml` or manually
  (build `pip install -r backend/requirements.txt`, start `cd backend &&
  uvicorn main:app --host 0.0.0.0 --port $PORT`). Set `SUPABASE_URL` and
  `DATABASE_URL` in Render. Use the Supabase pooler string (port 6543).
- **Frontend:** Vercel, Root Directory `frontend`. Set `VITE_API_URL`,
  `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.

## Known limits (v1, honest)

- Render free services sleep after 15 idle minutes; the first request
  takes ~30–60s to wake the API. Supabase free projects pause after a
  week of inactivity. Both are free-tier limits, not bugs.
- No email/SMS reminders, no payments — Phase 2.
- One business per owner account; one timezone (IST).
