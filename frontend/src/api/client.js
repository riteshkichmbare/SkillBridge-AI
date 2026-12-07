// Small fetch wrapper for the FastAPI backend.
// Auth uses httpOnly cookies, so every request sends credentials.

const BASE = import.meta.env.VITE_API_URL || "http://localhost:8000";

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

let onUnauthorized = null;
export function setUnauthorizedHandler(fn) {
  onUnauthorized = fn;
}

// FastAPI returns {detail: "text"} or {detail: [{msg: "..."}]} for validation errors.
function extractMessage(data, fallback) {
  if (!data || !data.detail) return fallback;
  if (typeof data.detail === "string") return data.detail;
  if (Array.isArray(data.detail)) {
    return data.detail.map((d) => d.msg || String(d)).join(". ");
  }
  return fallback;
}

async function request(path, { method = "GET", body, skipAuthRedirect = false } = {}) {
  let res;
  try {
    res = await fetch(BASE + path, {
      method,
      credentials: "include",
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, "Cannot reach the server. Check your connection and try again.");
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    /* empty or non-JSON body */
  }

  if (!res.ok) {
    if (res.status === 401 && !skipAuthRedirect && onUnauthorized) onUnauthorized();
    throw new ApiError(res.status, extractMessage(data, `Request failed (${res.status})`));
  }
  return data;
}

export const api = {
  // S1 - S3
  signup: (email, password) => request("/auth/signup", { method: "POST", body: { email, password } }),
  login: (email, password) =>
    request("/auth/login", { method: "POST", body: { email, password }, skipAuthRedirect: true }),
  logout: () => request("/auth/logout", { method: "POST" }),
  me: () => request("/auth/me", { skipAuthRedirect: true }),
  forgotPassword: (email) => request("/auth/forgot-password", { method: "POST", body: { email } }),
  resetPassword: (token, new_password) =>
    request("/auth/reset-password", { method: "POST", body: { token, new_password } }),

  // S4
  deleteAccount: (password) => request("/account", { method: "DELETE", body: { password } }),

  // S5
  getPreferences: () => request("/me/preferences"),
  savePreferences: (prefs) => request("/me/preferences", { method: "PUT", body: prefs }),

  // Module 4 hand-off: ranked skill gaps (rank 1 = most important)
  getGaps: () => request("/gaps"),
  saveGaps: (gaps) => request("/gaps", { method: "PUT", body: { gaps } }),

  // Module 5: roadmap (S6 to S10)
  getRoadmap: async () => {
    try {
      return await request("/roadmaps/current");
    } catch (err) {
      if (err.status === 404) return null; // no roadmap yet
      throw err;
    }
  },
  createRoadmap: (payload) => request("/roadmaps", { method: "POST", body: payload }),
  rebuildRoadmap: (payload) => request("/roadmaps/current", { method: "PUT", body: payload }),
  deleteRoadmap: () => request("/roadmaps/current", { method: "DELETE" }),
  setItemDone: (itemId, completed) =>
    request(`/roadmaps/items/${itemId}`, { method: "PATCH", body: { completed } }),
};
