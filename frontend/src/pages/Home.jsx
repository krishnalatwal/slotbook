import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button, Card, ErrorBox, Field, inputClass } from "../components/ui";
import { useAuth } from "../lib/auth";

export default function Home() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [slug, setSlug] = useState("");
  const [slugError, setSlugError] = useState("");

  const openBusiness = (e) => {
    e.preventDefault();
    const clean = slug.trim().toLowerCase().replace(/^.*\/b\//, "").replace(/[^a-z0-9-]/g, "");
    if (!clean) {
      setSlugError("Enter a business link or name, e.g. smile-care-dental-clinic");
      return;
    }
    navigate(`/b/${clean}`);
  };

  return (
    <div>
      <section className="rounded-2xl bg-teal-700 px-6 py-12 text-white sm:px-10">
        <h1 className="max-w-2xl text-3xl font-bold leading-tight sm:text-4xl">
          Book appointments at clinics and salons, in under a minute.
        </h1>
        <p className="mt-3 max-w-xl text-teal-100">
          No account, no phone calls, no waiting. Pick a service, pick a time,
          get a booking reference. Businesses get a shareable link and a simple
          dashboard — free.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          {user ? (
            <Link to="/dashboard">
              <Button variant="outline" className="!border-white !bg-white !text-teal-800">
                Go to your dashboard
              </Button>
            </Link>
          ) : (
            <Link to="/login">
              <Button variant="outline" className="!border-white !bg-white !text-teal-800">
                List your business — it&apos;s free
              </Button>
            </Link>
          )}
          <Link to="/manage">
            <Button variant="outline" className="!border-teal-300 !bg-transparent !text-white hover:!bg-teal-600">
              Manage a booking
            </Button>
          </Link>
        </div>
      </section>

      <section className="mt-8">
        <Card className="p-5">
          <h2 className="text-base font-semibold text-slate-900">Visiting a business?</h2>
          <p className="mt-1 text-sm text-slate-500">
            Paste the business link or its name from the link (the part after /b/).
          </p>
          <form onSubmit={openBusiness} className="mt-3 flex flex-col gap-2 sm:flex-row">
            <input
              className={inputClass("flex-1")}
              placeholder="e.g. smile-care-dental-clinic"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
            />
            <Button type="submit">Open booking page</Button>
          </form>
          <ErrorBox message={slugError} />
          <p className="mt-3 text-xs text-slate-400">
            Trying the demo? After the backend is seeded, the demo clinic is at{" "}
            <Link className="text-teal-700 underline" to="/b/smile-care-dental-clinic">
              /b/smile-care-dental-clinic
            </Link>
            .
          </p>
        </Card>
      </section>

      <section className="mt-8 grid gap-4 sm:grid-cols-3">
        {[
          {
            title: "1. Pick a service",
            text: "See what the business offers, with duration and price up front. No surprises at the counter.",
          },
          {
            title: "2. Pick a free slot",
            text: "Only genuinely free times are shown — the server checks the live calendar, so a slot can't be double-booked.",
          },
          {
            title: "3. Get a reference",
            text: "Your booking is confirmed with a reference code. Use it to cancel or reschedule — no account needed.",
          },
        ].map((step) => (
          <Card key={step.title} className="p-5">
            <h3 className="font-semibold text-slate-900">{step.title}</h3>
            <p className="mt-1 text-sm text-slate-500">{step.text}</p>
          </Card>
        ))}
      </section>

      <section className="mt-8">
        <Card className="p-5">
          <h2 className="text-base font-semibold text-slate-900">For clinics and salons</h2>
          <p className="mt-1 text-sm text-slate-500">
            Set your services, working hours and staff once. Share one link — on
            WhatsApp, Google, or a printed QR code — and customers book
            themselves. You confirm or cancel from the dashboard. All times are
            shown in Indian Standard Time.
          </p>
          <div className="mt-4 flex flex-wrap gap-2 text-xs text-slate-500">
            <span className="rounded-full bg-slate-100 px-2 py-1">No card required</span>
            <span className="rounded-full bg-slate-100 px-2 py-1">No login for customers</span>
            <span className="rounded-full bg-slate-100 px-2 py-1">Double-booking protected</span>
          </div>
          <div className="mt-4">
            <Link to="/manage" className="text-sm font-medium text-teal-700 underline">
              Manage a booking
            </Link>
          </div>
        </Card>
      </section>
    </div>
  );
}
