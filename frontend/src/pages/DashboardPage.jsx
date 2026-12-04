import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  BookingRow,
  Button,
  Card,
  ErrorBox,
  PageHeader,
  Spinner,
} from "../components/ui";
import { getMyBusiness, listOwnerBookings, setBookingStatus } from "../lib/api";

export default function DashboardPage() {
  const [business, setBusiness] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const [busyId, setBusyId] = useState(null);

  const load = async () => {
    setError("");
    try {
      const biz = await getMyBusiness();
      setBusiness(biz);
      if (biz) {
        const list = await listOwnerBookings(null, 7, filter === "all" ? undefined : filter);
        setBookings(list);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter]);

  const changeStatus = async (booking, status) => {
    setError("");
    setBusyId(booking.id);
    try {
      await setBookingStatus(booking.id, status);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  if (loading) return <Spinner />;

  if (!business) {
    return (
      <div>
        <PageHeader title="Dashboard" subtitle="You have not created a business yet." />
        <Card className="p-5">
          <p className="text-sm text-slate-600">
            Set up your business first — name, services and hours — and your
            bookings will show up here.
          </p>
          <div className="mt-4">
            <Link to="/setup">
              <Button>Set up your business</Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  const todayIso = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const dayOf = (b) => new Date(b.start_time).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const todayList = bookings.filter((b) => dayOf(b) === todayIso);
  const upcomingList = bookings.filter((b) => !todayList.includes(b));

  return (
    <div>
      <PageHeader
        title={`${business.name} — Dashboard`}
        subtitle={`Public link: ${window.location.origin}/b/${business.slug} · All times IST`}
        actions={
          <>
            <Link to={`/b/${business.slug}`}>
              <Button variant="outline">View booking page</Button>
            </Link>
            <Link to="/setup">
              <Button variant="outline">Edit setup</Button>
            </Link>
          </>
        }
      />
      <ErrorBox message={error} />

      <div className="mb-4 flex gap-2">
        {["all", "pending", "confirmed", "completed", "cancelled"].map((f) => (
          <Button
            key={f}
            variant={filter === f ? "primary" : "outline"}
            onClick={() => setFilter(f)}
          >
            {f === "all" ? "All" : f[0].toUpperCase() + f.slice(1)}
          </Button>
        ))}
      </div>

      <Card>
        <h2 className="border-b border-slate-100 px-4 py-3 font-semibold text-slate-900">
          Today ({todayList.length})
        </h2>
        {todayList.length === 0 ? (
          <p className="px-4 py-4 text-sm text-slate-500">No bookings today.</p>
        ) : (
          todayList.map((b) => (
            <BookingRow key={b.id} booking={b} actions={<RowActions booking={b} busy={busyId === b.id} onChange={changeStatus} />} />
          ))
        )}
      </Card>

      <Card className="mt-6">
        <h2 className="border-b border-slate-100 px-4 py-3 font-semibold text-slate-900">
          Upcoming — next 7 days ({upcomingList.length})
        </h2>
        {upcomingList.length === 0 ? (
          <p className="px-4 py-4 text-sm text-slate-500">Nothing booked for the next 7 days.</p>
        ) : (
          upcomingList.map((b) => (
            <BookingRow key={b.id} booking={b} actions={<RowActions booking={b} busy={busyId === b.id} onChange={changeStatus} />} />
          ))
        )}
      </Card>

      <p className="mt-4 text-xs text-slate-400">
        Bookings arrive as "Awaiting confirmation" — confirm them once you've
        spoken to the customer, or cancel if you can't take them. Completed
        marks a booking done after the appointment.
      </p>
    </div>
  );
}

function RowActions({ booking, busy, onChange }) {
  return (
    <span className="flex gap-1">
      {booking.status === "pending" ? (
        <Button variant="outline" disabled={busy} onClick={() => onChange(booking, "confirmed")}>
          Confirm
        </Button>
      ) : null}
      {booking.status === "confirmed" ? (
        <Button variant="outline" disabled={busy} onClick={() => onChange(booking, "completed")}>
          Complete
        </Button>
      ) : null}
      {booking.status !== "cancelled" && booking.status !== "completed" ? (
        <Button variant="danger" disabled={busy} onClick={() => onChange(booking, "cancelled")}>
          Cancel
        </Button>
      ) : null}
    </span>
  );
}
