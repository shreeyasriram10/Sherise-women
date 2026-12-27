import express from "express";
import { CATEGORIES, LANGUAGES, VOLUNTEER_ROLES } from "../catalog.js";
import {
  ApiError, currentUser, hashPassword, newId, now, oneOf, passwordMatches, readSessionToken, releaseAll,
  requireUser, selfView, setSessionCookie, someOf, startSession, text
} from "../core.js";
import { detectType } from "../documents.js";
import { createTrackingCode, hashSecret, normalizeTrackingCode } from "../security.js";

const MAX_FILE = 3 * 1024 * 1024;

function username(value) {
  const name = text(value, { field: "Username", min: 3, max: 30 }).toLowerCase();
  if (!/^[\p{L}\p{M}\p{N}._-]+$/u.test(name)) throw new ApiError(400, "Use only letters, numbers, dots and dashes in the username.");
  return name;
}
function newPassword(value) {
  if (typeof value !== "string" || value.length < 8) throw new ApiError(400, "Password needs at least 8 characters.");
  if (value.length > 200) throw new ApiError(400, "Password is too long.");
  return value;
}
const volunteerFields = (body) => ({
  role: oneOf(body.role, VOLUNTEER_ROLES, "Volunteer type"),
  categories: someOf(body.categories, CATEGORIES, "help you can give"),
  experience: text(body.experience, { field: "Experience", min: 20, max: 1000 }),
  intro: text(body.intro, { field: "Short introduction", min: 10, max: 300 }),
  qualifications: text(body.qualifications, { field: "Qualifications", max: 300 }),
  organization: text(body.organization, { field: "Organisation", max: 120 }),
  location: text(body.location, { field: "Location", min: 2, max: 80 }),
  languages: text(body.languages, { field: "Languages", min: 2, max: 120 }),
  availability: text(body.availability, { field: "Availability", min: 2, max: 120 })
});

export function accountRoutes(app, { store, documents, submitLimit, guessLimit, demoLimit, demo }) {
  async function createUser(req, res, role, extra) {
    const body = req.body ?? {};
    const name = username(body.username);
    const passwordHash = await hashPassword(newPassword(body.password));
    const recoveryCode = createTrackingCode();
    const user = {
      id: newId(), role, username: name, passwordHash, recoveryHash: hashSecret(normalizeTrackingCode(recoveryCode)),
      displayName: text(body.displayName, { field: "Name", min: 2, max: 60 }),
      language: LANGUAGES.includes(body.language) ? body.language : "en", createdAt: now(), ...extra
    };
    const token = await store.update((data) => {
      if (data.users.some((entry) => entry.username === name)) throw new ApiError(409, "That username is taken. Please choose another.");
      data.users.push(user);
      return startSession(data, user.id);
    });
    setSessionCookie(req, res, token);
    res.status(201).json({ user: selfView(user), recoveryCode });
  }

  app.post("/api/auth/register", submitLimit, (req, res) => createUser(req, res, "member", { location: "", alwaysAnonymous: false }));

  app.post("/api/volunteers", submitLimit, async (req, res) => {
    const body = req.body ?? {};
    const email = text(body.email, { field: "Email", min: 1, max: 120 });
    const phone = text(body.phone, { field: "Phone number", min: 1, max: 20 }).replace(/[\s-]/g, "");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ApiError(400, "Enter a valid email address.");
    if (!/^(\+91)?[6-9]\d{9}$/.test(phone)) throw new ApiError(400, "Enter a valid 10-digit Indian mobile number.");
    if (body.consent !== true) throw new ApiError(400, "Please agree to the volunteer promise.");
    await createUser(req, res, "volunteer", {
      volunteer: { ...volunteerFields(body), email, phone, available: true, status: "Pending", identityCheck: "Not checked", qualificationCheck: "Not checked", documents: [] }
    });
  });

  app.post("/api/auth/login", guessLimit, async (req, res) => {
    const name = String(req.body?.username ?? "").trim().toLowerCase();
    const user = await store.read((data) => data.users.find((entry) => entry.username === name));
    if (!(await passwordMatches(req.body?.password, user?.passwordHash)) || !user) throw new ApiError(401, "The username or password is not correct.");
    if (user.role === "member" && user.suspended) throw new ApiError(403, "This account is suspended.");
    setSessionCookie(req, res, await store.update((data) => startSession(data, user.id)));
    res.json({ user: selfView(user) });
  });

  // One tap opens a demo account, so its password never has to be shown to anyone.
  app.post("/api/auth/demo", demoLimit, async (req, res) => {
    if (!demo) throw new ApiError(404, "Demo accounts are not switched on.");
    const role = oneOf(req.body?.role, ["member", "volunteer"], "Demo account");
    const { user, token } = await store.update((data) => {
      const found = data.users.find((entry) => entry.demo && entry.role === role);
      if (!found) throw new ApiError(404, "Demo accounts are not switched on.");
      return { user: selfView(found), token: startSession(data, found.id) };
    });
    setSessionCookie(req, res, token);
    res.json({ user });
  });

  app.post("/api/auth/logout", async (req, res) => {
    const id = hashSecret(readSessionToken(req));
    await store.update((data) => { data.sessions = data.sessions.filter((entry) => entry.id !== id); });
    setSessionCookie(req, res, "");
    res.json({ ok: true });
  });

  // There is no email to reset by: many women share a phone, or have no email address.
  app.post("/api/auth/reset", guessLimit, async (req, res) => {
    const name = String(req.body?.username ?? "").trim().toLowerCase();
    const recoveryHash = hashSecret(normalizeTrackingCode(req.body?.recoveryCode));
    const passwordHash = await hashPassword(newPassword(req.body?.password));
    const recoveryCode = createTrackingCode();
    await store.update((data) => {
      const user = data.users.find((entry) => entry.username === name && !entry.demo);
      if (!user || user.recoveryHash !== recoveryHash) throw new ApiError(401, "The username or recovery code is not correct.");
      Object.assign(user, { passwordHash, recoveryHash: hashSecret(normalizeTrackingCode(recoveryCode)) });
      data.sessions = data.sessions.filter((entry) => entry.userId !== user.id);
    });
    res.json({ recoveryCode });
  });

  app.get("/api/auth/me", async (req, res) => {
    const user = await store.read((data) => currentUser(data, req));
    res.json({ user: user && !user.suspended ? selfView(user) : null });
  });

  app.patch("/api/auth/me", async (req, res) => {
    const body = req.body ?? {};
    res.json({
      user: await store.update((data) => {
        const user = requireUser(data, req);
        // Everyone who tries the demo shares it, so it keeps no personal words.
        if (user.demo && ["displayName", "location", "intro", "availability"].some((name) => body[name] !== undefined && body[name] !== (user[name] ?? user.volunteer?.[name]))) throw new ApiError(403, "This is off for the demo account.");
        if (body.displayName !== undefined) {
          // A checked name must stay the checked name.
          if (user.role === "volunteer" && user.volunteer.identityCheck === "Passed") throw new ApiError(409, "Your name has been checked. Ask the support desk to change it.");
          user.displayName = text(body.displayName, { field: "Name", min: 2, max: 60 });
        }
        if (body.language !== undefined) user.language = oneOf(body.language, LANGUAGES, "Language");
        if (user.role === "member") {
          if (body.location !== undefined) user.location = text(body.location, { field: "Area", max: 80 });
          if (typeof body.alwaysAnonymous === "boolean") user.alwaysAnonymous = body.alwaysAnonymous;
        } else {
          if (typeof body.available === "boolean") user.volunteer.available = body.available;
          if (body.categories !== undefined) user.volunteer.categories = someOf(body.categories, CATEGORIES, "help you can give");
          if (body.availability !== undefined) user.volunteer.availability = text(body.availability, { field: "Availability", min: 2, max: 120 });
          if (body.intro !== undefined) user.volunteer.intro = text(body.intro, { field: "Short introduction", min: 10, max: 300 });
        }
        return selfView(user);
      })
    });
  });

  app.post("/api/auth/delete", guessLimit, async (req, res) => {
    const user = await store.read((data) => requireUser(data, req));
    if (user.demo) throw new ApiError(403, "The demo account cannot be deleted.");
    if (!(await passwordMatches(req.body?.password, user.passwordHash))) throw new ApiError(401, "The password is not correct.");
    await store.update((data) => {
      if (user.role === "volunteer") releaseAll(data, user.id);
      // Requests already with the support desk stay there, but no longer point to her account.
      data.cases = data.cases.filter((item) => item.memberId !== user.id || item.escalation);
      for (const item of data.cases) if (item.memberId === user.id) { delete item.memberId; item.anonymous = true; }
      data.users = data.users.filter((entry) => entry.id !== user.id);
      for (const name of ["sessions", "notifications", "checkins"]) data[name] = data[name].filter((entry) => entry.userId !== user.id);
    });
    for (const file of user.volunteer?.documents ?? []) await documents.remove(file.id);
    setSessionCookie(req, res, "");
    res.json({ ok: true });
  });

  // Uploading never verifies anyone: a person at the desk has to look at it.
  app.post("/api/volunteers/documents/:kind", submitLimit, express.raw({ type: () => true, limit: MAX_FILE }), async (req, res) => {
    const kind = oneOf(req.params.kind, ["identity", "qualification"], "Document type");
    const user = await store.read((data) => requireUser(data, req, "volunteer"));
    if (user.demo) throw new ApiError(403, "Uploads are off for the demo account.");
    const type = Buffer.isBuffer(req.body) && detectType(req.body);
    if (!type) throw new ApiError(400, "Upload a PDF, JPG or PNG file.");
    const id = newId();
    await documents.save(id, req.body, type);
    const { updated, old } = await store.update((data) => {
      const fresh = requireUser(data, req, "volunteer");
      const previous = fresh.volunteer.documents.filter((file) => file.kind === kind);
      fresh.volunteer.documents = [...fresh.volunteer.documents.filter((file) => file.kind !== kind), { id, kind, type, at: now() }];
      // A new document has not been checked yet.
      fresh.volunteer[kind === "identity" ? "identityCheck" : "qualificationCheck"] = "Not checked";
      if (kind === "identity" && fresh.volunteer.status === "Approved") {
        fresh.volunteer.status = "Under review";
        releaseAll(data, fresh.id);
      }
      return { updated: selfView(fresh), old: previous };
    });
    for (const file of old) await documents.remove(file.id);
    res.status(201).json({ user: updated });
  });
}
