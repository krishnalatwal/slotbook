# SlotBook frontend

React 19 + Vite + Tailwind CSS v4 + Supabase Auth. The public booking flow
needs no account; business owners sign in with Supabase Auth (email +
password) to reach the setup page and dashboard.

## Run locally

```bash
npm install
cp .env.example .env   # fill in VITE_API_URL + Supabase values
npm run dev            # http://localhost:5173
```

The API must be running too — see `../backend/README.md`. With no `.env`,
the app loads but sign-in and API calls will fail with a clear message.

## Build

```bash
npm run build    # output in dist/
npm run preview  # serve the production build locally
```

## Deploy (Vercel, free tier)

1. Import the repo in Vercel, set the Root Directory to `frontend`
   (the repo has the backend in `backend/` and the frontend in `frontend/`).
2. Framework: Vite. Build command `npm run build`, output directory `dist`.
3. Set environment variables in Vercel:
   - `VITE_API_URL` — the Render URL of the SlotBook API
   - `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` — from Supabase
4. Deploy. Because this is a single-page app with client-side routes
   (`/b/:slug`, `/manage`, `/dashboard`), add a Vercel rewrite so every
   path serves `index.html` (Vercel does this automatically for Vite
   projects when no `vercel.json` is present; if deep links 404, add a
   `vercel.json` with `{ "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }] }`).

## Pages

| Route | Page | Who |
| --- | --- | --- |
| `/` | Landing: find a business, how it works | Everyone |
| `/login` | Business sign in / sign up | Business owners |
| `/b/:slug` | Public booking page | Customers (no login) |
| `/manage` | Find a booking by reference + phone; cancel / reschedule | Customers (no login) |
| `/setup` | Business details, services, hours, staff | Owners (login) |
| `/dashboard` | Today's + upcoming bookings; confirm / cancel / complete | Owners (login) |

## Files

- `src/lib/api.js` — all API calls, including the sleep-aware error message
- `src/lib/supabase.js` — Supabase client from env (null when unconfigured)
- `src/lib/auth.jsx` — AuthProvider: session, sign in/up/out
- `src/lib/format.js` — IST date/time formatting
- `src/components/ui.jsx` — shared form controls, cards, booking rows
- `src/pages/` — one file per route
- `src/App.jsx` — header, footer, outlet
- `src/main.jsx` — router + auth gate for owner pages
