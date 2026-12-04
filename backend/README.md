# SlotBook API

FastAPI + SQLAlchemy backend for SlotBook (clinic/salon bookings). Postgres
runs on Supabase; auth is Supabase Auth, verified server-side via JWKS.
No secrets live in this repo — everything comes from environment variables.

## Run locally

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # fill in SUPABASE_URL and DATABASE_URL
uvicorn main:app --reload
```

With no `.env` at all, the API falls back to a local SQLite file
(`slotbook.db`) so the public endpoints can be tried without any cloud
account. Owner routes need `SUPABASE_URL` set and a real Supabase token.

Seed a fictional demo business (public page only, no sign-in needed):

```bash
python seed.py
```

## Endpoints

Public (no login):

| Method | Path | What it does |
| --- | --- | --- |
| GET | `/` | Health check |
| GET | `/api/businesses/{slug}` | Public business profile + services, staff, hours |
| GET | `/api/businesses/{slug}/availability?service_id=&days=14&staff_id=` | Free slots for the next N days (server-generated) |
| POST | `/api/bookings` | Create a booking (409 if the slot was just taken) |
| GET | `/api/bookings/lookup?reference=&phone=` | Find a booking by reference + phone |
| POST | `/api/bookings/{reference}/cancel` | Cancel a booking |
| POST | `/api/bookings/{reference}/reschedule` | Move a booking to a free slot |

Owner (Supabase JWT as `Authorization: Bearer <token>`):

| Method | Path | What it does |
| --- | --- | --- |
| GET | `/api/owner/me` | The caller's business, or null |
| POST | `/api/owner/businesses` | Create a business (one per account, v1) |
| PUT | `/api/owner/businesses/me` | Update business details |
| POST/PUT/DELETE | `/api/owner/services[/...]` | Manage services |
| POST/DELETE | `/api/owner/staff[/...]` | Manage staff |
| PUT | `/api/owner/working-hours` | Set one weekday's hours (null = closed) |
| GET | `/api/owner/bookings?on=&days=7&status=` | Dashboard list, from a date |
| PATCH | `/api/owner/bookings/{id}` | Set status: confirmed / cancelled / completed |

Booking statuses: `pending` → `confirmed` → `completed`, or → `cancelled`.
Pending and confirmed both block a slot; cancelled frees it.

## Concurrency

Creating a booking locks the business row (`SELECT ... FOR UPDATE` on
Postgres) inside one transaction, re-checks the requested slot against
every blocking booking, and only then inserts. Two simultaneous requests
for the same slot cannot both succeed — the loser gets a 409. A partial
unique index on `(business_id, staff_id, start_time)` is a second line of
defence for the staff-assigned case; the general overlap rule (any staff,
any duration) lives in the transaction, where a unique index cannot
express it.

## Timezones

v1 assumes Asia/Kolkata for the business and the customer (stated in the
UI). Working hours are IST wall-clock times; booking datetimes are stored
as UTC and returned as ISO 8601 with an offset.

## Deploy (Render free tier)

1. Create the Supabase project (Auth enabled, email + password) and copy
   the project URL + Postgres connection string.
2. In Render, create a Web Service from this repo (or use `render.yaml` as
   a Blueprint): Python, free plan, build `pip install -r
   backend/requirements.txt`, start `cd backend && uvicorn main:app
   --host 0.0.0.0 --port $PORT`.
3. Set `SUPABASE_URL` and `DATABASE_URL` in Render's environment variables.
   (Use the Supabase pooler connection string, port 6543, on the free tier.)
4. Render free services sleep after 15 minutes idle; the first request
   after that takes ~30–60s to wake the API. The frontend shows a
   "waking up" state for that case.

## Files

- `main.py` — app, CORS, table creation on startup
- `database.py` — engine/session from `DATABASE_URL` (SQLite fallback)
- `models.py` — Business, Service, Staff, WorkingHours, Booking
- `schemas.py` — Pydantic request/response models
- `auth.py` — Supabase JWT verification via JWKS
- `slots.py` — slot generation + overlap rules
- `routes_public.py` — business pages, availability, customer bookings
- `routes_owner.py` — setup + dashboard
- `schema.sql` — the same schema for the Supabase SQL Editor
- `seed.py` — fictional demo business for local development
