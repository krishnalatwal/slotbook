import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Button,
  Card,
  ErrorBox,
  Field,
  Notice,
  PageHeader,
  Spinner,
  inputClass,
} from "../components/ui";
import {
  createBusiness,
  createService,
  createStaff,
  deleteService,
  deleteStaff,
  getMyBusiness,
  setWorkingHours,
  updateBusiness,
  updateService,
} from "../lib/api";
import { inr, weekdayName } from "../lib/format";

const DURATIONS = [15, 30, 45, 60];
const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export default function SetupPage() {
  const [business, setBusiness] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Business form state
  const [name, setName] = useState("");
  const [businessType, setBusinessType] = useState("clinic");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [bufferMin, setBufferMin] = useState(0);

  // Service form state
  const [svcName, setSvcName] = useState("");
  const [svcDuration, setSvcDuration] = useState(30);
  const [svcPrice, setSvcPrice] = useState("");

  // Staff form state
  const [staffName, setStaffName] = useState("");

  const [saving, setSaving] = useState(false);

  const load = async () => {
    setError("");
    try {
      const data = await getMyBusiness();
      setBusiness(data);
      if (data) {
        setName(data.name);
        setBusinessType(data.business_type);
        setAddress(data.address || "");
        setPhone(data.phone || "");
        setBufferMin(data.buffer_min || 0);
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
  }, []);

  const flash = (msg) => {
    setNotice(msg);
    setTimeout(() => setNotice(""), 5000);
  };

  const saveBusiness = async (e) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      if (!business) {
        const created = await createBusiness({
          name,
          business_type: businessType,
          address,
          phone,
          buffer_min: Number(bufferMin) || 0,
        });
        setBusiness(created);
        flash("Business created. Now add your services and hours below.");
      } else {
        const updated = await updateBusiness({
          name,
          business_type: businessType,
          address,
          phone,
          buffer_min: Number(bufferMin) || 0,
        });
        setBusiness(updated);
        flash("Business details saved.");
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const addService = async (e) => {
    e.preventDefault();
    setError("");
    try {
      await createService({
        name: svcName,
        duration_min: Number(svcDuration),
        price: Number(svcPrice) || 0,
      });
      setSvcName("");
      setSvcPrice("");
      await load();
      flash("Service added.");
    } catch (err) {
      setError(err.message);
    }
  };

  const toggleService = async (service) => {
    setError("");
    try {
      await updateService(service.id, { active: !service.active });
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const removeService = async (service) => {
    if (!window.confirm(`Delete the service "${service.name}"?`)) return;
    setError("");
    try {
      await deleteService(service.id);
      await load();
      flash("Service deleted.");
    } catch (err) {
      setError(err.message);
    }
  };

  const addStaff = async (e) => {
    e.preventDefault();
    setError("");
    try {
      await createStaff({ name: staffName });
      setStaffName("");
      await load();
      flash("Staff member added.");
    } catch (err) {
      setError(err.message);
    }
  };

  const removeStaff = async (member) => {
    if (!window.confirm(`Remove "${member.name}" from your staff?`)) return;
    setError("");
    try {
      await deleteStaff(member.id);
      await load();
      flash("Staff member removed.");
    } catch (err) {
      setError(err.message);
    }
  };

  const saveHours = async (weekday, open, close) => {
    setError("");
    try {
      await setWorkingHours({ weekday, open_time: open || null, close_time: close || null });
      await load();
      flash("Working hours saved.");
    } catch (err) {
      setError(err.message);
    }
  };

  if (loading) return <Spinner />;

  const publicUrl = business
    ? `${window.location.origin}/b/${business.slug}`
    : null;

  return (
    <div>
      <PageHeader
        title={business ? "Business setup" : "Set up your business"}
        subtitle={
          business
            ? "Edit your details, services, hours and staff. Changes go live immediately."
            : "Fill this in once — your public booking link is created from your business name."
        }
      />
      {notice ? <div className="mb-4"><Notice>{notice}</Notice></div> : null}
      <ErrorBox message={error} />

      <Card className="mt-4 p-5">
        <h2 className="font-semibold text-slate-900">Business details</h2>
        <form onSubmit={saveBusiness} className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Business name">
            <input className={inputClass()} value={name} onChange={(e) => setName(e.target.value)} required />
          </Field>
          <Field label="Type">
            <select className={inputClass()} value={businessType} onChange={(e) => setBusinessType(e.target.value)}>
              <option value="clinic">Clinic</option>
              <option value="salon">Salon</option>
            </select>
          </Field>
          <Field label="Address">
            <input className={inputClass()} value={address} onChange={(e) => setAddress(e.target.value)} />
          </Field>
          <Field label="Phone">
            <input className={inputClass()} value={phone} onChange={(e) => setPhone(e.target.value)} />
          </Field>
          <Field label="Gap between appointments (minutes)" hint="Buffer time the calendar keeps free after each booking. 0 means back-to-back.">
            <input
              type="number"
              min={0}
              max={60}
              className={inputClass()}
              value={bufferMin}
              onChange={(e) => setBufferMin(e.target.value)}
            />
          </Field>
          <div className="flex items-end">
            <Button type="submit" disabled={saving}>
              {saving ? "Saving…" : business ? "Save changes" : "Create business"}
            </Button>
          </div>
        </form>
        {publicUrl ? (
          <p className="mt-4 text-sm text-slate-600">
            Your public booking link:{" "}
            <a href={publicUrl} target="_blank" rel="noreferrer" className="font-medium text-teal-700 underline">
              {publicUrl}
            </a>{" "}
            <button
              className="ml-2 text-sm font-medium text-teal-700 underline"
              onClick={() => navigator.clipboard?.writeText(publicUrl)}
            >
              Copy
            </button>
          </p>
        ) : null}
      </Card>

      {business ? (
        <>
          <Card className="mt-6 p-5">
            <h2 className="font-semibold text-slate-900">Services</h2>
            <p className="mt-1 text-sm text-slate-500">
              What customers can book. Duration decides the slot size; price is shown on the booking page.
            </p>
            <form onSubmit={addService} className="mt-4 grid gap-3 sm:grid-cols-4">
              <Field label="Service name">
                <input className={inputClass()} value={svcName} onChange={(e) => setSvcName(e.target.value)} required placeholder="e.g. Dental Checkup" />
              </Field>
              <Field label="Duration">
                <select className={inputClass()} value={svcDuration} onChange={(e) => setSvcDuration(e.target.value)}>
                  {DURATIONS.map((d) => (
                    <option key={d} value={d}>{d} minutes</option>
                  ))}
                </select>
              </Field>
              <Field label="Price (₹)">
                <input type="number" min={0} className={inputClass()} value={svcPrice} onChange={(e) => setSvcPrice(e.target.value)} placeholder="0" />
              </Field>
              <div className="flex items-end">
                <Button type="submit">Add service</Button>
              </div>
            </form>
            <div className="mt-4 divide-y divide-slate-100">
              {business.services.length === 0 ? (
                <p className="py-2 text-sm text-slate-500">No services yet — add one above.</p>
              ) : (
                business.services.map((s) => (
                  <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <span className="text-sm text-slate-800">
                      {s.name} · {s.duration_min} min · {inr(s.price)}
                      {!s.active ? <span className="ml-2 text-xs text-slate-400">(hidden)</span> : null}
                    </span>
                    <span className="flex gap-2">
                      <Button variant="outline" onClick={() => toggleService(s)}>
                        {s.active ? "Hide" : "Show"}
                      </Button>
                      <Button variant="danger" onClick={() => removeService(s)}>Delete</Button>
                    </span>
                  </div>
                ))
              )}
            </div>
          </Card>

          <Card className="mt-6 p-5">
            <h2 className="font-semibold text-slate-900">Working hours</h2>
            <p className="mt-1 text-sm text-slate-500">
              Slots are generated from these hours, in Indian Standard Time. Leave a day blank to close it.
            </p>
            <div className="mt-4 space-y-2">
              {[0, 1, 2, 3, 4, 5, 6].map((weekday) => {
                const row = business.working_hours.find((h) => h.weekday === weekday) || {};
                return (
                  <HoursRow
                    key={weekday}
                    label={weekdayName(weekday)}
                    short={DAY_LABELS[weekday]}
                    open={row.open_time || ""}
                    close={row.close_time || ""}
                    onSave={(open, close) => saveHours(weekday, open, close)}
                  />
                );
              })}
            </div>
          </Card>

          <Card className="mt-6 p-5">
            <h2 className="font-semibold text-slate-900">Staff</h2>
            <p className="mt-1 text-sm text-slate-500">
              Optional. When a business has staff, customers can pick a person — or "any available" — and each
              person gets their own calendar. With no staff, all bookings share one calendar.
            </p>
            <form onSubmit={addStaff} className="mt-4 flex gap-2">
              <input
                className={inputClass()}
                value={staffName}
                onChange={(e) => setStaffName(e.target.value)}
                required
                placeholder="e.g. Dr. Ananya Sharma"
              />
              <Button type="submit">Add</Button>
            </form>
            <div className="mt-4 divide-y divide-slate-100">
              {business.staff.length === 0 ? (
                <p className="py-2 text-sm text-slate-500">No staff added yet.</p>
              ) : (
                business.staff.map((m) => (
                  <div key={m.id} className="flex items-center justify-between py-2">
                    <span className="text-sm text-slate-800">{m.name}</span>
                    <Button variant="danger" onClick={() => removeStaff(m)}>Remove</Button>
                  </div>
                ))
              )}
            </div>
          </Card>

          <p className="mt-6 text-sm text-slate-500">
            Done setting up? See it as a customer on your{" "}
            <Link className="font-medium text-teal-700 underline" to={`/b/${business.slug}`}>
              public booking page
            </Link>{" "}
            or open the <Link className="font-medium text-teal-700 underline" to="/dashboard">dashboard</Link>.
          </p>
        </>
      ) : null}
    </div>
  );
}

function HoursRow({ label, short, open, close, onSave }) {
  const [openVal, setOpenVal] = useState(open);
  const [closeVal, setCloseVal] = useState(close);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    setOpenVal(open);
    setCloseVal(close);
    setDirty(false);
  }, [open, close]);

  const closed = !openVal && !closeVal;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="w-24 text-sm font-medium text-slate-700">{label}</span>
      <input
        type="time"
        className={inputClass("w-32")}
        value={openVal}
        onChange={(e) => { setOpenVal(e.target.value); setDirty(true); }}
      />
      <span className="text-sm text-slate-400">to</span>
      <input
        type="time"
        className={inputClass("w-32")}
        value={closeVal}
        onChange={(e) => { setCloseVal(e.target.value); setDirty(true); }}
      />
      <Button
        variant="outline"
        disabled={!dirty || (!!openVal !== !!closeVal)}
        onClick={() => { onSave(openVal, closeVal); setDirty(false); }}
      >
        Save
      </Button>
      {!closed ? (
        <Button
          variant="ghost"
          onClick={() => { setOpenVal(""); setCloseVal(""); onSave("", ""); }}
        >
          Close day
        </Button>
      ) : (
        <span className="text-xs text-slate-400">Closed</span>
      )}
    </div>
  );
}
