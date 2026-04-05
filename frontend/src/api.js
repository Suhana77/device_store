// Base URL for API calls. Docker uses "/api" (proxied to gateway). Paths passed to
// apiFetch must NOT repeat this prefix (e.g. "/auth/login", not "/api/auth/login").
const API_BASE = import.meta.env.VITE_API_BASE ?? "/api";

async function parseError(res) {
  try {
    const j = await res.json();
    if (j.detail) {
      if (typeof j.detail === "string") return j.detail;
      if (Array.isArray(j.detail)) {
        return j.detail.map((d) => d.msg || JSON.stringify(d)).join("; ");
      }
      return JSON.stringify(j.detail);
    }
    return res.statusText || "Request failed";
  } catch {
    return res.statusText || "Request failed";
  }
}

export async function apiFetch(path, { method = "GET", token, body } = {}) {
  const headers = { Accept: "application/json" };
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    throw new Error(await parseError(res));
  }
  if (res.status === 204) return null;
  const text = await res.text();
  if (!text) return null;
  return JSON.parse(text);
}

export function getStoredSession() {
  try {
    const raw = localStorage.getItem("device_store_session");
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function setStoredSession(session) {
  if (session == null) {
    localStorage.removeItem("device_store_session");
    return;
  }
  localStorage.setItem("device_store_session", JSON.stringify(session));
}
