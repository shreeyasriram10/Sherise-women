import { getDeskKey, getDeskName } from "./session";

// Same address as the site by default. Set VITE_API_URL at build time if the API is hosted elsewhere.
const API_BASE = (import.meta.env.VITE_API_URL || "/api").replace(/\/$/, "");

export class RequestError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

async function send(method, path, { body, headers = {}, file } = {}) {
  let response;
  try {
    response = await fetch(API_BASE + path, {
      method, credentials: import.meta.env.VITE_API_URL ? "include" : "same-origin",
      headers: { ...(body ? { "Content-Type": "application/json" } : {}), ...(file ? { "Content-Type": "application/octet-stream" } : {}), ...headers },
      body: file ?? (body && JSON.stringify(body))
    });
  } catch {
    throw new RequestError("offline", 0);
  }
  return response;
}
async function request(method, path, body, headers) {
  const response = await send(method, path, { body, headers });
  return read(response);
}
async function read(response) {
  const data = await response.json().catch(() => null);
  // A host that serves only the site answers with a web page instead of data.
  if (response.ok && data === null) throw new RequestError("offline", 0);
  if (!response.ok) throw new RequestError(data?.message || "offline", data ? response.status : 0);
  return data;
}

const get = (path) => request("GET", path);
const post = (path, body = {}) => request("POST", path, body);
const deskHeaders = (key = getDeskKey(), name = getDeskName()) => ({ "X-Desk-Key": key, "X-Desk-Name": encodeURIComponent(name) });

export const api = {
  config: () => get("/config"),
  stats: () => get("/stats"),

  me: () => get("/auth/me"),
  register: (body) => post("/auth/register", body),
  login: (body) => post("/auth/login", body),
  demoLogin: (role) => post("/auth/demo", { role }),
  logout: () => post("/auth/logout"),
  reset: (body) => post("/auth/reset", body),
  updateMe: (body) => request("PATCH", "/auth/me", body),
  deleteMe: (password) => post("/auth/delete", { password }),

  createRequest: (body) => post("/requests", body),
  trackRequest: (code) => post("/requests/track", { code }),
  sendAsRequester: (code, text) => post("/requests/messages", { code, text }),
  setConsent: (code, escalationConsent) => post("/requests/consent", { code, escalationConsent }),
  deleteRequest: (code) => post("/requests/delete", { code }),

  myRequests: () => get("/me/requests"),
  createMyRequest: (body) => post("/me/requests", body),
  myRequestAction: (id, action, body) => post(`/me/requests/${id}/${action}`, body),

  applyVolunteer: (body) => post("/volunteers", body),
  uploadDocument: async (kind, file) => read(await send("POST", `/volunteers/documents/${kind}`, { file })),
  cases: () => get("/cases"),
  caseAction: (id, action, body) => post(`/cases/${id}/${action}`, body),
  saveNotes: (id, body) => request("PUT", `/cases/${id}/notes`, body),

  notifications: () => get("/notifications"),
  markRead: (id) => post("/notifications/read", id ? { id } : {}),
  safety: () => get("/safety"),
  saveContact: (body) => request("PUT", "/safety/contact", body),
  startCheckin: (body) => post("/safety/checkin", body),
  endCheckin: () => post("/safety/checkin/safe"),

  companionSession: (body) => post("/companion/session", body),
  companionTurn: (body) => post("/companion/turn", body),

  desk: (key, name) => request("GET", "/desk", undefined, deskHeaders(key, name)),
  deskPost: (path, body = {}) => request("POST", `/desk/${path}`, body, deskHeaders()),
  deskDocument: async (id) => {
    const response = await send("GET", `/desk/documents/${id}`, { headers: deskHeaders() });
    if (!response.ok) return read(response);
    return response.blob();
  }
};
