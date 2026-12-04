import { supabase } from "./supabase";

const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:8000").replace(/\/$/, "");

/** Low-level fetch against the SlotBook API. Throws an Error carrying the
 *  server's detail message (and a `status` property) on failure. */
export async function api(path, { method = "GET", body, token } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  let res;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (e) {
    // Render free tier sleeps after 15 idle minutes; the first request wakes
    // it and can take ~30-60s. A network error here usually means the API
    // is still waking up or unreachable.
    const err = new Error(
      "Could not reach the SlotBook API. If it just woke from sleep, wait a few seconds and try again."
    );
    err.status = 0;
    throw err;
  }
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (!res.ok) {
    const err = new Error(data?.detail || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

/** The caller's Supabase access token, or null when signed out. */
export async function accessToken() {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data?.session?.access_token || null;
}

export async function apiAuth(path, opts = {}) {
  const token = await accessToken();
  if (!token) {
    const err = new Error("Please sign in first.");
    err.status = 401;
    throw err;
  }
  return api(path, { ...opts, token });
}

// ---------- public ----------

export const getBusiness = (slug) => api(`/api/businesses/${slug}`);

export const getAvailability = (slug, serviceId, days = 14, staffId) => {
  const q = new URLSearchParams({ service_id: String(serviceId), days: String(days) });
  if (staffId) q.set("staff_id", String(staffId));
  return api(`/api/businesses/${slug}/availability?${q}`);
};

export const createBooking = (payload) =>
  api("/api/bookings", { method: "POST", body: payload });

export const lookupBooking = (reference, phone) =>
  api(`/api/bookings/lookup?reference=${encodeURIComponent(reference)}&phone=${encodeURIComponent(phone)}`);

export const cancelBooking = (reference, phone) =>
  api(`/api/bookings/${encodeURIComponent(reference)}/cancel`, {
    method: "POST",
    body: { reference, phone },
  });

export const rescheduleBooking = (reference, phone, startTime) =>
  api(`/api/bookings/${encodeURIComponent(reference)}/reschedule`, {
    method: "POST",
    body: { reference, phone, start_time: startTime },
  });

// ---------- owner ----------

export const getMyBusiness = () => apiAuth("/api/owner/me");

export const createBusiness = (payload) =>
  apiAuth("/api/owner/businesses", { method: "POST", body: payload });

export const updateBusiness = (payload) =>
  apiAuth("/api/owner/businesses/me", { method: "PUT", body: payload });

export const createService = (payload) =>
  apiAuth("/api/owner/services", { method: "POST", body: payload });

export const updateService = (id, payload) =>
  apiAuth(`/api/owner/services/${id}`, { method: "PUT", body: payload });

export const deleteService = (id) =>
  apiAuth(`/api/owner/services/${id}`, { method: "DELETE" });

export const createStaff = (payload) =>
  apiAuth("/api/owner/staff", { method: "POST", body: payload });

export const deleteStaff = (id) =>
  apiAuth(`/api/owner/staff/${id}`, { method: "DELETE" });

export const setWorkingHours = (payload) =>
  apiAuth("/api/owner/working-hours", { method: "PUT", body: payload });

export const listOwnerBookings = (on, days = 7, status) => {
  const q = new URLSearchParams({ days: String(days) });
  if (on) q.set("on", on);
  if (status) q.set("status", status);
  return apiAuth(`/api/owner/bookings?${q}`);
};

export const setBookingStatus = (id, status) =>
  apiAuth(`/api/owner/bookings/${id}`, { method: "PATCH", body: { status } });
