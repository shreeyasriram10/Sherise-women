import crypto from "node:crypto";
import { createToken, hashSecret } from "./security.js";
import { LICENSED_ROLES, RETENTION_DAYS } from "./catalog.js";

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function text(value, { field, max, min = 0 }) {
  const cleaned = typeof value === "string" ? value.trim() : "";
  if (cleaned.length < min) throw new ApiError(400, min > 1 ? `${field} needs at least ${min} characters.` : `${field} is required.`);
  if (cleaned.length > max) throw new ApiError(400, `${field} must be under ${max} characters.`);
  return cleaned;
}
export function oneOf(value, options, field) {
  if (!options.includes(value)) throw new ApiError(400, `${field} is not valid.`);
  return value;
}
export function someOf(value, options, field) {
  if (!Array.isArray(value) || !value.length || value.some((item) => !options.includes(item))) throw new ApiError(400, `Choose at least one: ${field}.`);
  return [...new Set(value)];
}

export const now = () => new Date().toISOString();
export const newId = () => crypto.randomUUID();
export const HOUR = 60 * 60 * 1000;

export function addEvent(item, label, detail = "") {
  item.timeline = [...(item.timeline ?? []), { label, detail, at: now() }];
}
export function addMessage(item, from, body) {
  if ((item.messages ?? []).length >= 500) throw new ApiError(409, "This conversation is full.");
  item.messages = [...(item.messages ?? []), { id: newId(), from, text: text(body, { field: "Message", min: 1, max: 1000 }), at: now() }];
  item.readAt = { ...item.readAt, [from]: now() };
}
export function nextNumber(items, prefix, start) {
  const highest = items.reduce((max, id) => {
    const number = Number(String(id ?? "").replace(`${prefix}-`, ""));
    return Number.isFinite(number) ? Math.max(max, number) : max;
  }, start);
  return `${prefix}-${highest + 1}`;
}

/* ---------- Passwords ---------- */

const scrypt = (password, salt) =>
  new Promise((resolve, reject) => crypto.scrypt(password, salt, 32, { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (error, key) => (error ? reject(error) : resolve(key))));

export async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  return `${salt.toString("base64")}.${(await scrypt(password.normalize("NFKC"), salt)).toString("base64")}`;
}
// Compares against a dummy when the account does not exist, so timing does not reveal who has one.
const DUMMY = `${Buffer.alloc(16).toString("base64")}.${Buffer.alloc(32).toString("base64")}`;
export async function passwordMatches(password, stored = DUMMY) {
  const [salt, key] = stored.split(".").map((part) => Buffer.from(part, "base64"));
  return crypto.timingSafeEqual(await scrypt(String(password ?? "").normalize("NFKC"), salt), key);
}

/* ---------- Sessions: an HttpOnly cookie the page's own scripts cannot read ---------- */

const COOKIE = "sherise_session";
const SESSION_DAYS = 7;

export function readSessionToken(req) {
  return (req.get("cookie") ?? "").split(/;\s*/).find((part) => part.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1) ?? "";
}
export function setSessionCookie(req, res, token) {
  res.cookie(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: req.secure, path: "/api", ...(token ? { maxAge: SESSION_DAYS * 24 * HOUR } : { maxAge: 0 }) });
}
export function startSession(data, userId) {
  const token = createToken();
  data.sessions.push({ id: hashSecret(token), userId, expiresAt: new Date(Date.now() + SESSION_DAYS * 24 * HOUR).toISOString() });
  return token;
}
export function currentUser(data, req) {
  const token = readSessionToken(req);
  const session = token && data.sessions.find((entry) => entry.id === hashSecret(token));
  if (!session || Date.parse(session.expiresAt) < Date.now()) return null;
  return data.users.find((user) => user.id === session.userId) ?? null;
}
export function requireUser(data, req, role) {
  const user = currentUser(data, req);
  if (!user) throw new ApiError(401, "Please sign in.");
  if (user.role === "member" && user.suspended) throw new ApiError(403, "This account is suspended.");
  if (role && user.role !== role) throw new ApiError(403, "This is not available for your account.");
  return user;
}
// Checked on every request, so suspending someone takes effect at once.
export function requireVolunteer(data, req) {
  const user = requireUser(data, req, "volunteer");
  if (user.volunteer.status !== "Approved") throw new ApiError(403, "Only approved volunteers can do this.");
  return user;
}

/* ---------- Notifications: never contain what someone wrote ---------- */

export function notify(data, userId, type, { caseId = "", key = "" } = {}) {
  if (!userId) return;
  if (key && data.notifications.some((entry) => entry.userId === userId && entry.key === key)) return;
  // Several unread messages in one conversation are one notification.
  if (type === "message") data.notifications = data.notifications.filter((entry) => !(entry.userId === userId && entry.type === type && entry.caseId === caseId && !entry.readAt));
  data.notifications.push({ id: newId(), userId, type, caseId, key, at: now(), readAt: null });
}

/* ---------- Who may see which request ---------- */

export function isEligible(user, item) {
  const { volunteer } = user;
  return (
    volunteer.status === "Approved" &&
    volunteer.available &&
    volunteer.categories.includes(item.category) &&
    Boolean(item.demo) === Boolean(user.demo) &&
    !(item.blockedVolunteers ?? []).includes(user.id)
  );
}
export function notifyEligible(data, item) {
  for (const user of data.users) if (user.role === "volunteer" && isEligible(user, item)) notify(data, user.id, "new-request", { caseId: item.id });
}
export function returnToQueue(data, item) {
  item.status = "Open";
  for (const field of ["assignedVolunteerId", "assignedAt"]) delete item[field];
  item.appointments = (item.appointments ?? []).map((entry) => (["Proposed", "Confirmed"].includes(entry.status) ? { ...entry, status: "Cancelled" } : entry));
  addEvent(item, "Waiting for another volunteer");
  notify(data, item.memberId, "request-waiting", { caseId: item.id });
  notifyEligible(data, item);
}
export function releaseAll(data, volunteerId) {
  for (const item of data.cases) if (item.assignedVolunteerId === volunteerId && item.status !== "Resolved") returnToQueue(data, item);
}
export function audit(data, req, action, subject) {
  data.audit.push({ id: newId(), at: now(), by: text(req.get("x-desk-name") ? decodeURIComponent(req.get("x-desk-name")) : "", { field: "Staff name", max: 60 }) || "Unnamed", action, subject });
}

/* ---------- What each person is allowed to see ---------- */

export function volunteerPublicView(data, id) {
  const user = data.users.find((entry) => entry.id === id);
  if (!user) return null;
  const { role, qualificationCheck } = user.volunteer;
  const checked = qualificationCheck === "Passed";
  return { name: user.displayName.split(/\s+/)[0], role: LICENSED_ROLES.includes(role) && !checked ? "General volunteer" : role, qualificationChecked: checked };
}

const appointmentsView = (item) => (item.appointments ?? []).map(({ id, at, way, by, status }) => ({ id, at, way, by, status }));

export function requesterView(data, item) {
  return {
    id: item.id, category: item.category, description: item.description, location: item.location || "", urgent: Boolean(item.urgent),
    status: item.status, anonymous: Boolean(item.anonymous), escalationConsent: Boolean(item.escalationConsent),
    escalation: item.escalation ? { status: item.escalation.status, authority: item.escalation.authority || "" } : null,
    volunteer: item.assignedVolunteerId ? volunteerPublicView(data, item.assignedVolunteerId) : null,
    messages: item.messages ?? [], readByOther: item.readAt?.volunteer ?? null, unread: unreadCount(item, "requester"),
    appointments: appointmentsView(item), feedback: item.feedback ? { rating: item.feedback.rating } : null,
    timeline: (item.timeline ?? []).map(({ label, at }) => ({ label, at })), createdAt: item.createdAt
  };
}
export function unreadCount(item, side) {
  const since = Date.parse(item.readAt?.[side] ?? 0) || 0;
  return (item.messages ?? []).filter((message) => message.from !== side && Date.parse(message.at) > since).length;
}
export function queueView(item) {
  return {
    id: item.id, category: item.category, description: item.description, location: item.location || "", language: item.language || "en",
    urgent: Boolean(item.urgent), status: item.status, source: item.source, contactWays: item.contactWays ?? ["chat"],
    needsSecondLook: Boolean(item.needsSecondLook), createdAt: item.createdAt
  };
}
export function assignedView(data, item) {
  const member = item.memberId && !item.anonymous ? data.users.find((user) => user.id === item.memberId) : null;
  return {
    ...queueView(item), memberName: member?.displayName ?? "", hasAccount: Boolean(item.memberId), notes: item.notes || "",
    messages: item.messages ?? [], readByOther: item.readAt?.requester ?? null, unread: unreadCount(item, "volunteer"),
    appointments: appointmentsView(item), escalationConsent: Boolean(item.escalationConsent), escalation: item.escalation ?? null,
    followUpAt: item.followUpAt ?? null, assignedAt: item.assignedAt || null, resolvedAt: item.resolvedAt || null,
    feedback: item.feedback?.status === "Published" ? { rating: item.feedback.rating, comment: item.feedback.comment } : null
  };
}
export function selfView(user) {
  const base = { id: user.id, role: user.role, username: user.username, displayName: user.displayName, language: user.language, demo: Boolean(user.demo) };
  if (user.role === "member") return { ...base, location: user.location ?? "", alwaysAnonymous: Boolean(user.alwaysAnonymous) };
  const { status, role, categories, available, intro, location, languages, experience, availability, identityCheck, qualificationCheck, documents, reviewNote } = user.volunteer;
  return { ...base, volunteer: { status, role, categories, available, intro, location, languages, experience, availability, identityCheck, qualificationCheck, reviewNote: reviewNote ?? "", documents: (documents ?? []).map(({ kind, at }) => ({ kind, at })) } };
}

/* ---------- Things that fall due. Runs when anyone uses the site. ---------- */

// What people type into the shared demo is cleared after a day.
const oldDemo = (item, time) => item.demo && item.memberId && Date.parse(item.createdAt) < time - 24 * HOUR;

export function hasDueWork(data) {
  const time = Date.now();
  return (
    data.checkins.some((entry) => entry.status === "Running" && Date.parse(entry.dueAt) <= time) ||
    data.sessions.some((entry) => Date.parse(entry.expiresAt) < time) ||
    data.cases.some(
      (item) =>
        oldDemo(item, time) ||
        (item.status === "Resolved" && !item.escalation && Date.parse(item.resolvedAt) < time - RETENTION_DAYS * 24 * HOUR) ||
        (item.followUpAt && !item.followUpSent && Date.parse(item.followUpAt) <= time) ||
        (item.appointments ?? []).some((entry) => entry.status === "Confirmed" && !entry.reminded && Date.parse(entry.at) - time < 24 * HOUR && Date.parse(entry.at) > time)
    )
  );
}
export function runDueWork(data) {
  const time = Date.now();
  for (const entry of data.checkins) {
    if (entry.status !== "Running" || Date.parse(entry.dueAt) > time) continue;
    entry.status = "Missed";
    notify(data, entry.userId, "checkin-missed", { key: `missed-${entry.id}` });
    for (const item of data.cases) if (item.memberId === entry.userId && item.assignedVolunteerId && item.status !== "Resolved") notify(data, item.assignedVolunteerId, "member-checkin-missed", { caseId: item.id, key: `missed-${entry.id}` });
  }
  for (const item of data.cases) {
    for (const entry of item.appointments ?? []) {
      if (entry.status !== "Confirmed" || entry.reminded || Date.parse(entry.at) <= time || Date.parse(entry.at) - time >= 24 * HOUR) continue;
      entry.reminded = true;
      for (const id of [item.memberId, item.assignedVolunteerId]) notify(data, id, "appointment-soon", { caseId: item.id, key: `soon-${entry.id}` });
    }
    if (item.followUpAt && !item.followUpSent && Date.parse(item.followUpAt) <= time) {
      item.followUpSent = true;
      notify(data, item.assignedVolunteerId, "follow-up", { caseId: item.id });
    }
  }
  data.sessions = data.sessions.filter((entry) => Date.parse(entry.expiresAt) >= time);
  data.cases = data.cases.filter((item) => !oldDemo(item, time) && (item.status !== "Resolved" || item.escalation || Date.parse(item.resolvedAt) >= time - RETENTION_DAYS * 24 * HOUR));
}
