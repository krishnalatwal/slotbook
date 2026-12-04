// IST display helpers. v1 assumes Asia/Kolkata for the business and the
// customer; the API stores UTC and returns ISO 8601 with an offset.

const IST = "Asia/Kolkata";

export function fmtTime(iso) {
  return new Date(iso).toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: IST,
  });
}

export function fmtDate(iso) {
  return new Date(iso).toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: IST,
  });
}

export function fmtDateTime(iso) {
  return `${fmtDate(iso)}, ${fmtTime(iso)}`;
}

const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export function weekdayName(weekday) {
  return WEEKDAYS[weekday] || "";
}

export function shortDateLabel(isoDate) {
  // isoDate is "YYYY-MM-DD" (an IST calendar date from the API).
  const d = new Date(`${isoDate}T12:00:00+05:30`);
  const today = new Date();
  const todayIst = new Date(today.toLocaleString("en-US", { timeZone: IST }));
  const day = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const t = new Date(todayIst.getFullYear(), todayIst.getMonth(), todayIst.getDate());
  const diffDays = Math.round((day - t) / 86400000);
  const label = d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: IST });
  if (diffDays === 0) return `Today, ${label}`;
  if (diffDays === 1) return `Tomorrow, ${label}`;
  return label;
}

/** "2026-12-05T09:30:00.000Z" -> "09:30" in IST, for the slot buttons. */
export function slotLabel(iso) {
  return fmtTime(iso);
}

export function inr(price) {
  return `₹${Number(price || 0).toLocaleString("en-IN")}`;
}

export const STATUS_LABELS = {
  pending: "Awaiting confirmation",
  confirmed: "Confirmed",
  cancelled: "Cancelled",
  completed: "Completed",
};

export function statusStyle(status) {
  switch (status) {
    case "confirmed":
      return "bg-emerald-50 text-emerald-700 ring-emerald-200";
    case "pending":
      return "bg-amber-50 text-amber-700 ring-amber-200";
    case "cancelled":
      return "bg-red-50 text-red-700 ring-red-200";
    case "completed":
      return "bg-slate-100 text-slate-600 ring-slate-200";
    default:
      return "bg-slate-100 text-slate-600 ring-slate-200";
  }
}
