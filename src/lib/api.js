import { getDeskKey, getVolunteerToken } from "./session";

// Same address as the site by default. Set VITE_API_URL at build time if the API is hosted elsewhere.
const API_BASE = (import.meta.env.VITE_API_URL || "/api").replace(/\/$/, "");

export class RequestError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

async function request(method, path, body, headers = {}) {
  let response;
  try {
    response = await fetch(API_BASE + path, {
      method,
      headers: { ...(body ? { "Content-Type": "application/json" } : {}), ...headers },
      body: body && JSON.stringify(body)
    });
  } catch {
    throw new RequestError("offline", 0);
  }

  const data = await response.json().catch(() => null);
  // A host that serves only the site answers with a web page instead of data.
  if (response.ok && data === null) throw new RequestError("offline", 0);
  if (!response.ok) throw new RequestError(data?.message || "offline", data ? response.status : 0);
  return data;
}

const asVolunteer = () => ({ Authorization: `Bearer ${getVolunteerToken()}` });
const asDesk = (key = getDeskKey()) => ({ "X-Desk-Key": key });
const volunteer = (method, path, body) => request(method, path, body, asVolunteer());

export const api = {
  stats: () => request("GET", "/stats"),

  createRequest: (payload) => request("POST", "/requests", payload),
  trackRequest: (code) => request("POST", "/requests/track", { code }),
  sendAsRequester: (code, text) => request("POST", "/requests/messages", { code, text }),
  setConsent: (code, escalationConsent) => request("POST", "/requests/consent", { code, escalationConsent }),
  deleteRequest: (code) => request("POST", "/requests/delete", { code }),

  registerVolunteer: (payload) => request("POST", "/volunteers", payload),
  me: () => volunteer("GET", "/volunteers/me"),
  cases: () => volunteer("GET", "/cases"),
  caseAction: (id, action, body = {}) => volunteer("POST", `/cases/${id}/${action}`, body),
  saveNotes: (id, notes) => volunteer("PUT", `/cases/${id}/notes`, { notes }),

  deskVolunteers: (key) => request("GET", "/desk/volunteers", undefined, asDesk(key)),
  deskCases: (key) => request("GET", "/desk/cases", undefined, asDesk(key)),
  reviewVolunteer: (id, status) => request("POST", `/desk/volunteers/${id}/review`, { status }, asDesk()),
  deskAction: (id, body) => request("POST", `/desk/cases/${id}/action`, body, asDesk())
};
