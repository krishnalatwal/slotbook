import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  Button,
  Card,
  ErrorBox,
  Field,
  Notice,
  Spinner,
  inputClass,
} from "../components/ui";
import { createBooking, getAvailability, getBusiness } from "../lib/api";
import { fmtDateTime, inr, shortDateLabel, slotLabel } from "../lib/format";

export default function BookingPage() {
  const { slug } = useParams();
  const [business, setBusiness] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [serviceId, setServiceId] = useState(null);
  const [staffId, setStaffId] = useState("");
  const [days, setDays] = useState([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [selectedDay, setSelectedDay] = useState(null);
  const [selectedSlot, setSelectedSlot] = useState(null);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [booking, setBooking] = useState(null);
  const [bookingBusy, setBookingBusy] = useState(false);

  useEffect(() => {
    setLoading(true);
    getBusiness(slug)
      .then((data) => {
        setBusiness(data);
        const first = data.services.find((s) => s.active);
        if (first) setServiceId(first.id);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [slug]);

  useEffect(() => {
    if (!business || !serviceId) return;
    setSlotsLoading(true);
    setSelectedDay(null);
    setSelectedSlot(null);
    getAvailability(slug, serviceId, 14, staffId || undefined)
      .then((data) => {
        setDays(data);
        const firstWithSlots = data.find((d) => d.slots.length > 0);
        if (firstWithSlots) setSelectedDay(firstWithSlots.date);
      })
      .catch((err) => setError(err.message))
      .finally(() => setSlotsLoading(false));
  }, [business, serviceId, staffId, slug]);

  if (loading) return <Spinner />;
  if (error || !business) {
    return (
      <Card className="p-6">
        <h1 className="text-xl font-bold text-slate-900">Business not found</h1>
        <p className="mt-2 text-sm text-slate-500">
          {error || "Check the link and try again — the address is /b/ followed by the business name."}
        </p>
        <div className="mt-4">
          <Link to="/" className="text-sm font-medium text-teal-700 underline">Back to home</Link>
        </div>
      </Card>
    );
  }

  const service = business.services.find((s) => s.id === serviceId);
  const daySlots = days.find((d) => d.date === selectedDay)?.slots || [];

  const confirmBooking = async (e) => {
    e.preventDefault();
    if (!selectedSlot) return;
    setError("");
    setBookingBusy(true);
    try {
      const created = await createBooking({
        business_slug: slug,
        service_id: serviceId,
        staff_id: staffId ? Number(staffId) : null,
        start_time: selectedSlot,
        customer_name: name.trim(),
        customer_phone: phone.trim(),
      });
      setBooking(created);
    } catch (err) {
      // 409 means someone else took the slot in the meantime — refresh slots.
      setError(err.message);
      if (err.status === 409) {
        const data = await getAvailability(slug, serviceId, 14, staffId || undefined).catch(() => null);
        if (data) {
          setDays(data);
          setSelectedSlot(null);
        }
      }
    } finally {
      setBookingBusy(false);
    }
  };

  if (booking) {
    return (
      <Card className="mx-auto max-w-lg p-6 text-center">
        <p className="text-3xl">✓</p>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">Booking requested</h1>
        <p className="mt-2 text-sm text-slate-600">
          {service?.name} at {business.name} — {fmtDateTime(booking.start_time)}.
          The business will confirm shortly.
        </p>
        <div className="mx-auto mt-4 max-w-xs rounded-lg bg-slate-50 px-4 py-3 text-left text-sm">
          <p><span className="text-slate-500">Reference:</span> <strong>{booking.reference}</strong></p>
          <p><span className="text-slate-500">Name:</span> {booking.customer_name}</p>
          <p><span className="text-slate-500">Phone:</span> {booking.customer_phone}</p>
          <p><span className="text-slate-500">Status:</span> Awaiting confirmation</p>
        </div>
        <p className="mt-4 text-sm text-slate-500">
          Keep your reference safe — you need it (with your phone number) to cancel or reschedule.
        </p>
        <div className="mt-5 flex justify-center gap-3">
          <Link to="/manage"><Button variant="outline">Manage booking</Button></Link>
          <Link to="/"><Button variant="outline">Back to home</Button></Link>
        </div>
      </Card>
    );
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">{business.name}</h1>
        <p className="mt-1 text-sm text-slate-500">
          {business.business_type === "salon" ? "Salon" : "Clinic"}
          {business.address ? ` · ${business.address}` : ""}
          {business.phone ? ` · ${business.phone}` : ""}
        </p>
        <p className="mt-1 text-xs text-slate-400">All times are in Indian Standard Time (IST).</p>
      </div>

      <ErrorBox message={error} />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="font-semibold text-slate-900">1. Choose a service</h2>
          {business.services.filter((s) => s.active).length === 0 ? (
            <p className="mt-2 text-sm text-slate-500">This business has no services listed yet.</p>
          ) : (
            <div className="mt-3 space-y-2">
              {business.services.filter((s) => s.active).map((s) => (
                <button
                  key={s.id}
                  onClick={() => setServiceId(s.id)}
                  className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-sm transition ${
                    serviceId === s.id
                      ? "border-teal-700 bg-teal-50 ring-1 ring-teal-700"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <span className="font-medium text-slate-900">{s.name}</span>
                  <span className="text-slate-500">{s.duration_min} min · {inr(s.price)}</span>
                </button>
              ))}
            </div>
          )}

          {business.staff.length > 0 ? (
            <div className="mt-5">
              <h2 className="font-semibold text-slate-900">2. Choose a person (optional)</h2>
              <select
                className={`${inputClass()} mt-2`}
                value={staffId}
                onChange={(e) => setStaffId(e.target.value)}
              >
                <option value="">Anyone available</option>
                {business.staff.map((m) => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
              </select>
            </div>
          ) : null}

          <div className="mt-5">
            <h2 className="font-semibold text-slate-900">{business.staff.length > 0 ? "3. Pick a day" : "2. Pick a day"}</h2>
            {slotsLoading ? (
              <Spinner label="Checking free slots…" />
            ) : (
              <div className="mt-2 flex flex-wrap gap-2">
                {days.map((d) => (
                  <button
                    key={d.date}
                    disabled={d.slots.length === 0}
                    onClick={() => { setSelectedDay(d.date); setSelectedSlot(null); }}
                    className={`rounded-lg border px-3 py-2 text-sm transition disabled:cursor-not-allowed disabled:opacity-40 ${
                      selectedDay === d.date
                        ? "border-teal-700 bg-teal-50 font-medium text-teal-800 ring-1 ring-teal-700"
                        : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                    }`}
                  >
                    {shortDateLabel(d.date)}
                    <span className="block text-xs text-slate-400">{d.slots.length} slots</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="font-semibold text-slate-900">
            {business.staff.length > 0 ? "4. Pick a time" : "3. Pick a time"}
          </h2>
          {!selectedDay ? (
            <p className="mt-2 text-sm text-slate-500">Choose a day first.</p>
          ) : daySlots.length === 0 ? (
            <p className="mt-2 text-sm text-slate-500">No free slots that day — try another day.</p>
          ) : (
            <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
              {daySlots.map((slot) => (
                <button
                  key={slot}
                  onClick={() => setSelectedSlot(slot)}
                  className={`rounded-lg border px-2 py-2 text-sm transition ${
                    selectedSlot === slot
                      ? "border-teal-700 bg-teal-700 font-medium text-white"
                      : "border-slate-200 bg-white text-slate-700 hover:border-teal-700"
                  }`}
                >
                  {slotLabel(slot)}
                </button>
              ))}
            </div>
          )}

          {selectedSlot ? (
            <form onSubmit={confirmBooking} className="mt-6 space-y-4 border-t border-slate-100 pt-5">
              <h2 className="font-semibold text-slate-900">Your details</h2>
              <p className="text-sm text-slate-500">
                Booking {service?.name} on {fmtDateTime(selectedSlot)}.
              </p>
              <Field label="Your name">
                <input className={inputClass()} value={name} onChange={(e) => setName(e.target.value)} required />
              </Field>
              <Field label="Phone number" hint="Used only to manage this booking — no account is created.">
                <input
                  className={inputClass()}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  required
                  minLength={6}
                  inputMode="tel"
                  placeholder="e.g. 9876543210"
                />
              </Field>
              <Button type="submit" disabled={bookingBusy} className="w-full">
                {bookingBusy ? "Booking…" : "Confirm booking"}
              </Button>
            </form>
          ) : null}
        </Card>
      </div>
    </div>
  );
}
