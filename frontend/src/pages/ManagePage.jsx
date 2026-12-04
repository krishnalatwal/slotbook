import { useState } from "react";
import {
  Button,
  Card,
  ErrorBox,
  Field,
  Notice,
  Spinner,
  inputClass,
} from "../components/ui";
import {
  cancelBooking,
  getAvailability,
  lookupBooking,
  rescheduleBooking,
} from "../lib/api";
import { fmtDateTime, shortDateLabel, slotLabel } from "../lib/format";

export default function ManagePage() {
  const [reference, setReference] = useState("");
  const [phone, setPhone] = useState("");
  const [booking, setBooking] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [looking, setLooking] = useState(false);

  const [rescheduling, setRescheduling] = useState(false);
  const [days, setDays] = useState([]);
  const [selectedDay, setSelectedDay] = useState(null);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [busy, setBusy] = useState(false);

  const lookup = async (e) => {
    e.preventDefault();
    setError("");
    setNotice("");
    setBooking(null);
    setRescheduling(false);
    setLooking(true);
    try {
      const found = await lookupBooking(reference.trim().toUpperCase(), phone.trim());
      setBooking(found);
    } catch (err) {
      setError(err.message);
    } finally {
      setLooking(false);
    }
  };

  const cancel = async () => {
    if (!window.confirm("Cancel this booking? This cannot be undone.")) return;
    setError("");
    setBusy(true);
    try {
      const updated = await cancelBooking(booking.reference, phone.trim());
      setBooking(updated);
      setNotice("Booking cancelled.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const startReschedule = async () => {
    setError("");
    setSlotsLoading(true);
    setRescheduling(true);
    setSelectedDay(null);
    setSelectedSlot(null);
    try {
      const data = await getAvailability(booking.business_slug, booking.service_id, 14);
      setDays(data);
      const first = data.find((d) => d.slots.length > 0);
      if (first) setSelectedDay(first.date);
    } catch (err) {
      setError(err.message);
    } finally {
      setSlotsLoading(false);
    }
  };

  const confirmReschedule = async () => {
    if (!selectedSlot) return;
    setError("");
    setBusy(true);
    try {
      const updated = await rescheduleBooking(booking.reference, phone.trim(), selectedSlot);
      setBooking(updated);
      setRescheduling(false);
      setNotice(`Booking moved to ${fmtDateTime(updated.start_time)}.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-lg">
      <h1 className="text-2xl font-bold text-slate-900">Manage a booking</h1>
      <p className="mt-1 text-sm text-slate-500">
        Enter your booking reference and the phone number you booked with.
      </p>

      <Card className="mt-6 p-5">
        <form onSubmit={lookup} className="space-y-4">
          <Field label="Booking reference">
            <input
              className={inputClass()}
              value={reference}
              onChange={(e) => setReference(e.target.value.toUpperCase())}
              required
              placeholder="e.g. SB-4F8K2A"
            />
          </Field>
          <Field label="Phone number">
            <input
              className={inputClass()}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
              inputMode="tel"
            />
          </Field>
          <ErrorBox message={error} />
          <Button type="submit" disabled={looking} className="w-full">
            {looking ? "Looking up…" : "Find booking"}
          </Button>
        </form>
      </Card>

      {booking ? (
        <Card className="mt-6 p-5">
          {notice ? <div className="mb-4"><Notice>{notice}</Notice></div> : null}
          <h2 className="font-semibold text-slate-900">{booking.service_name}</h2>
          <p className="mt-1 text-sm text-slate-600">
            {booking.business_name} · {fmtDateTime(booking.start_time)}
          </p>
          <p className="mt-1 text-sm text-slate-600">
            {booking.customer_name} · {booking.customer_phone}
          </p>
          <p className="mt-1 text-sm">
            <span className="text-slate-500">Status: </span>
            <span className="font-medium text-slate-800">{booking.status}</span>
          </p>

          {booking.status !== "cancelled" && booking.status !== "completed" ? (
            <div className="mt-4 flex flex-wrap gap-2">
              <Button variant="outline" onClick={startReschedule} disabled={busy}>
                Reschedule
              </Button>
              <Button variant="danger" onClick={cancel} disabled={busy}>
                Cancel booking
              </Button>
            </div>
          ) : null}

          {rescheduling ? (
            <div className="mt-6 border-t border-slate-100 pt-5">
              <h3 className="font-semibold text-slate-900">Pick a new time</h3>
              {slotsLoading ? (
                <Spinner label="Checking free slots…" />
              ) : (
                <>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {days.map((d) => (
                      <button
                        key={d.date}
                        disabled={d.slots.length === 0}
                        onClick={() => { setSelectedDay(d.date); setSelectedSlot(null); }}
                        className={`rounded-lg border px-3 py-2 text-sm disabled:opacity-40 ${
                          selectedDay === d.date
                            ? "border-teal-700 bg-teal-50 font-medium text-teal-800 ring-1 ring-teal-700"
                            : "border-slate-200 bg-white text-slate-700"
                        }`}
                      >
                        {shortDateLabel(d.date)}
                        <span className="block text-xs text-slate-400">{d.slots.length} slots</span>
                      </button>
                    ))}
                  </div>
                  {selectedDay ? (
                    <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
                      {(days.find((d) => d.date === selectedDay)?.slots || []).map((slot) => (
                        <button
                          key={slot}
                          onClick={() => setSelectedSlot(slot)}
                          className={`rounded-lg border px-2 py-2 text-sm ${
                            selectedSlot === slot
                              ? "border-teal-700 bg-teal-700 font-medium text-white"
                              : "border-slate-200 bg-white text-slate-700"
                          }`}
                        >
                          {slotLabel(slot)}
                        </button>
                      ))}
                    </div>
                  ) : null}
                  <div className="mt-4">
                    <Button disabled={!selectedSlot || busy} onClick={confirmReschedule}>
                      {busy ? "Moving…" : "Move booking to this time"}
                    </Button>
                  </div>
                </>
              )}
            </div>
          ) : null}
        </Card>
      ) : null}
    </div>
  );
}
