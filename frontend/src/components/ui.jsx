import { fmtDateTime, statusStyle, STATUS_LABELS } from "../lib/format";

export function Field({ label, hint, children }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-slate-700">{label}</span>
      {children}
      {hint ? <span className="mt-1 block text-xs text-slate-500">{hint}</span> : null}
    </label>
  );
}

export function inputClass(extra = "") {
  return `w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 ${extra}`;
}

export function Button({ children, variant = "primary", ...props }) {
  const styles =
    variant === "primary"
      ? "bg-teal-700 text-white hover:bg-teal-800"
      : variant === "danger"
        ? "bg-red-600 text-white hover:bg-red-700"
        : variant === "outline"
          ? "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
          : "text-teal-700 hover:bg-teal-50";
  const { className, ...rest } = props;
  return (
    <button
      className={`inline-flex items-center justify-center rounded-lg px-4 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${styles} ${className || ""}`}
      {...rest}
    >
      {children}
    </button>
  );
}

export function Card({ children, className = "" }) {
  return (
    <div className={`rounded-xl border border-slate-200 bg-white shadow-sm ${className}`}>
      {children}
    </div>
  );
}

export function ErrorBox({ message }) {
  if (!message) return null;
  return (
    <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
      {message}
    </div>
  );
}

export function Notice({ children }) {
  return (
    <div className="rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-sm text-teal-800">
      {children}
    </div>
  );
}

export function Spinner({ label = "Loading…" }) {
  return <p className="py-8 text-center text-sm text-slate-500">{label}</p>;
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
        {subtitle ? <p className="mt-1 text-sm text-slate-500">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex gap-2">{actions}</div> : null}
    </div>
  );
}

/** One booking shown as a row: service, customer, time, status, actions. */
export function BookingRow({ booking, actions, showBusiness = false }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3 last:border-b-0">
      <div className="min-w-0">
        <p className="text-sm font-medium text-slate-900">
          {booking.service_name}
          {booking.staff_name ? <span className="font-normal text-slate-500"> · {booking.staff_name}</span> : null}
        </p>
        <p className="text-sm text-slate-500">
          {booking.customer_name} · {booking.customer_phone}
          {showBusiness ? ` · ${booking.business_name}` : null}
        </p>
        <p className="text-xs text-slate-400">
          {fmtDateTime(booking.start_time)} · Ref {booking.reference}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ring-1 ${statusStyle(booking.status)}`}>
          {STATUS_LABELS[booking.status] || booking.status}
        </span>
        {actions}
      </div>
    </div>
  );
}
