import crypto from "node:crypto";
import express from "express";
import cors from "cors";
import {
  createToken,
  createTrackingCode,
  hashSecret,
  normalizeTrackingCode,
  rateLimit,
  secretsMatch
} from "./security.js";

export const CATEGORIES = [
  "Violence or abuse at home",
  "Harassment or stalking",
  "Dowry pressure",
  "Health or pregnancy",
  "Emotional support",
  "Legal help",
  "Something else"
];
export const ROLES = ["NGO", "Lawyer", "Social Worker", "Student"];
export const AUTHORITIES = ["Police", "Legal Aid", "Women Protection Cell", "One Stop Centre"];
const LANGUAGES = ["en", "ta", "te"];
const SOURCES = ["Form", "Voice"];
const RESPONSE_HOURS = 24;

class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function text(value, { field, max, min = 0 }) {
  const cleaned = typeof value === "string" ? value.trim() : "";
  if (cleaned.length < min) {
    throw new ApiError(400, min > 1 ? `${field} needs at least ${min} characters.` : `${field} is required.`);
  }
  if (cleaned.length > max) throw new ApiError(400, `${field} must be under ${max} characters.`);
  return cleaned;
}

function oneOf(value, options, field) {
  if (!options.includes(value)) throw new ApiError(400, `${field} is not valid.`);
  return value;
}

const now = () => new Date().toISOString();
const event = (label, detail = "") => ({ label, detail, at: now() });

function addEvent(item, label, detail) {
  item.timeline = [...(item.timeline ?? []), event(label, detail)];
}

function addMessage(item, from, body) {
  const message = { id: crypto.randomUUID(), from, text: text(body, { field: "Message", min: 1, max: 1000 }), at: now() };
  item.messages = [...(item.messages ?? []), message];
  if (item.messages.length > 500) throw new ApiError(409, "This conversation is full.");
}

function nextId(items, key, prefix, start) {
  const highest = items.reduce((max, item) => {
    const number = Number(String(item[key] ?? "").replace(`${prefix}-`, ""));
    return Number.isFinite(number) ? Math.max(max, number) : max;
  }, start);
  return `${prefix}-${highest + 1}`;
}

/* ---------- What each person is allowed to see ---------- */

// The woman who asked: her own request, without internal notes.
function requesterView(item) {
  return {
    id: item.id,
    category: item.category,
    description: item.description,
    location: item.location || "",
    urgent: Boolean(item.urgent),
    status: item.status,
    escalationConsent: Boolean(item.escalationConsent),
    escalation: item.escalation
      ? { status: item.escalation.status, authority: item.escalation.authority || "" }
      : null,
    volunteerRole: item.assignedVolunteerRole || "",
    messages: item.messages ?? [],
    timeline: (item.timeline ?? []).map(({ label, at }) => ({ label, at })),
    createdAt: item.createdAt
  };
}

// Volunteers browsing the queue: enough to decide, nothing more.
function queueView(item) {
  return {
    id: item.id,
    category: item.category,
    description: item.description,
    location: item.location || "",
    language: item.language || "en",
    urgent: Boolean(item.urgent),
    status: item.status,
    source: item.source,
    needsSecondLook: Boolean(item.needsSecondLook),
    createdAt: item.createdAt
  };
}

function assignedView(item) {
  return {
    ...queueView(item),
    notes: item.notes || "",
    messages: item.messages ?? [],
    escalationConsent: Boolean(item.escalationConsent),
    escalation: item.escalation ?? null,
    assignedAt: item.assignedAt || null,
    resolvedAt: item.resolvedAt || null
  };
}

function deskCaseView(item) {
  const { escalation } = item;
  const finished = ["Resolved", "Closed"].includes(escalation.status);
  return {
    ...queueView(item),
    govCaseId: escalation.id,
    reason: escalation.reason,
    status: escalation.status,
    authority: escalation.authority || "",
    resolutionNotes: escalation.resolutionNotes || "",
    volunteerNotes: item.notes || "",
    escalatedAt: escalation.at,
    deadlineAt: escalation.deadlineAt,
    overdue: !finished && Date.parse(escalation.deadlineAt) < Date.now(),
    timeline: item.timeline ?? []
  };
}

function volunteerSelfView(volunteer) {
  return { id: volunteer.id, fullName: volunteer.fullName, role: volunteer.role, status: volunteer.status };
}

function volunteerDeskView({ tokenHash, ...volunteer }) {
  return volunteer;
}

/* ---------- App ---------- */

export function createApp({ store, deskKey, allowedOrigin = "", limits = {} }) {
  if (!deskKey || deskKey.length < 12) throw new Error("DESK_KEY must be at least 12 characters.");

  const app = express();
  app.disable("x-powered-by");
  if (allowedOrigin) app.use("/api", cors({ origin: allowedOrigin }));
  app.use("/api", (_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });
  app.use("/api", express.json({ limit: "20kb" }));

  const minutes = (n) => n * 60 * 1000;
  const submitLimit = rateLimit({ windowMs: minutes(15), max: limits.submit ?? 10 });
  const messageLimit = rateLimit({ windowMs: minutes(5), max: limits.message ?? 30 });
  const guessLimit = rateLimit({ windowMs: minutes(15), max: limits.guess ?? 20, countOnlyFailures: true });

  function requireDesk(req, _res, next) {
    if (!secretsMatch(req.get("x-desk-key") ?? "", deskKey)) throw new ApiError(401, "That desk key is not correct.");
    next();
  }

  const bearer = (req) => (req.get("authorization") ?? "").replace(/^Bearer /, "");

  function findVolunteer(data, req) {
    const token = bearer(req);
    const volunteer = token && data.volunteers.find((entry) => entry.tokenHash === hashSecret(token));
    if (!volunteer) throw new ApiError(401, "Please register as a volunteer first.");
    return volunteer;
  }

  // Checked again on every request, so removing approval takes effect at once.
  function findApprovedVolunteer(data, req) {
    const volunteer = findVolunteer(data, req);
    if (volunteer.status !== "Approved") throw new ApiError(403, "Only approved volunteers can do this.");
    return volunteer;
  }

  function findCase(data, id) {
    const item = data.cases.find((entry) => entry.id === id);
    if (!item) throw new ApiError(404, "Request not found.");
    return item;
  }

  function findOwnCase(data, req, { active = true } = {}) {
    const volunteer = findApprovedVolunteer(data, req);
    const item = findCase(data, req.params.id);
    if (item.assignedVolunteerId !== volunteer.id) throw new ApiError(403, "This request is not assigned to you.");
    if (active && item.status === "Resolved") throw new ApiError(409, "This request is already resolved.");
    return item;
  }

  function findByCode(data, code) {
    const normalized = normalizeTrackingCode(code);
    const item = normalized && data.cases.find((entry) => entry.codeHash && entry.codeHash === hashSecret(normalized));
    if (!item) throw new ApiError(404, "We could not find a request with that code.");
    return item;
  }

  /* Public */

  app.get("/api/health", (_req, res) => res.json({ ok: true, service: "SheRise API" }));

  app.get("/api/stats", async (_req, res) => {
    res.json(
      await store.read((data) => ({
        approvedVolunteers: data.volunteers.filter((entry) => entry.status === "Approved").length,
        openRequests: data.cases.filter((entry) => entry.status === "Open").length,
        resolvedRequests: data.cases.filter((entry) => entry.status === "Resolved").length
      }))
    );
  });

  /* Asking for help, with no name, phone number or account */

  app.post("/api/requests", submitLimit, async (req, res) => {
    const body = req.body ?? {};
    const code = createTrackingCode();
    const fields = {
      category: oneOf(body.category, CATEGORIES, "Type of help"),
      description: text(body.description, { field: "Description", min: 5, max: 2000 }),
      location: text(body.location, { field: "Area", max: 80 }),
      language: LANGUAGES.includes(body.language) ? body.language : "en",
      source: SOURCES.includes(body.source) ? body.source : "Form",
      urgent: body.urgent === true,
      escalationConsent: body.escalationConsent === true
    };

    const created = await store.update((data) => {
      const item = {
        id: nextId(data.cases, "id", "C", 100),
        codeHash: hashSecret(normalizeTrackingCode(code)),
        ...fields,
        status: "Open",
        messages: [],
        notes: "",
        skippedBy: [],
        timeline: [event("Request received")],
        createdAt: now()
      };
      data.cases.push(item);
      return requesterView(item);
    });

    // The code is shown once. Only its hash is stored.
    res.status(201).json({ code, request: created });
  });

  // The code travels in the body, never in the address, so it stays out of history and logs.
  app.post("/api/requests/track", guessLimit, async (req, res) => {
    res.json(await store.read((data) => requesterView(findByCode(data, req.body?.code))));
  });

  app.post("/api/requests/messages", guessLimit, messageLimit, async (req, res) => {
    res.json(
      await store.update((data) => {
        const item = findByCode(data, req.body?.code);
        if (item.status === "Resolved") throw new ApiError(409, "This request is closed. You can make a new one.");
        addMessage(item, "requester", req.body?.text);
        return requesterView(item);
      })
    );
  });

  app.post("/api/requests/consent", guessLimit, async (req, res) => {
    res.json(
      await store.update((data) => {
        const item = findByCode(data, req.body?.code);
        if (typeof req.body?.escalationConsent !== "boolean") throw new ApiError(400, "Choose yes or no.");
        if (item.escalation) throw new ApiError(409, "This has already been shared with the support desk.");
        item.escalationConsent = req.body.escalationConsent;
        addEvent(item, item.escalationConsent ? "You allowed sharing with authorities" : "You stopped sharing with authorities");
        return requesterView(item);
      })
    );
  });

  // Deletes everything about the request, for someone who no longer feels safe having it here.
  app.post("/api/requests/delete", guessLimit, async (req, res) => {
    await store.update((data) => {
      const item = findByCode(data, req.body?.code);
      if (item.escalation) {
        throw new ApiError(409, "This has been shared with the support desk, so it cannot be deleted here.");
      }
      data.cases = data.cases.filter((entry) => entry !== item);
    });
    res.json({ ok: true });
  });

  /* Volunteers */

  app.post("/api/volunteers", submitLimit, async (req, res) => {
    const body = req.body ?? {};
    const email = text(body.email, { field: "Email", min: 1, max: 120 });
    const phone = text(body.phone, { field: "Phone number", min: 1, max: 20 }).replace(/[\s-]/g, "");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ApiError(400, "Enter a valid email address.");
    if (!/^(\+91)?[6-9]\d{9}$/.test(phone)) throw new ApiError(400, "Enter a valid 10-digit Indian mobile number.");
    if (body.consent !== true) throw new ApiError(400, "Please agree to the volunteer promise.");

    const token = createToken();
    const volunteer = {
      id: crypto.randomUUID(),
      fullName: text(body.fullName, { field: "Full name", min: 2, max: 80 }),
      email,
      phone,
      role: oneOf(body.role, ROLES, "Role"),
      organization: text(body.organization, { field: "Organization", max: 120 }),
      experience: text(body.experience, { field: "Experience", min: 20, max: 1000 }),
      location: text(body.location, { field: "Location", min: 2, max: 80 }),
      languages: text(body.languages, { field: "Languages", min: 2, max: 120 }),
      status: "Pending",
      tokenHash: hashSecret(token),
      createdAt: now()
    };

    await store.update((data) => {
      data.volunteers.push(volunteer);
    });
    res.status(201).json({ token, volunteer: volunteerSelfView(volunteer) });
  });

  app.get("/api/volunteers/me", async (req, res) => {
    res.json(await store.read((data) => volunteerSelfView(findVolunteer(data, req))));
  });

  app.get("/api/cases", async (req, res) => {
    res.json(
      await store.read((data) => {
        const { id } = findApprovedVolunteer(data, req);
        const mine = data.cases.filter((item) => item.assignedVolunteerId === id);
        const open = data.cases.filter((item) => item.status === "Open");
        const urgentThenOldest = (a, b) =>
          Number(Boolean(b.urgent)) - Number(Boolean(a.urgent)) || Date.parse(a.createdAt) - Date.parse(b.createdAt);
        return {
          open: open.filter((item) => !(item.skippedBy ?? []).includes(id)).sort(urgentThenOldest).map(queueView),
          skipped: open.filter((item) => (item.skippedBy ?? []).includes(id)).map(queueView),
          active: mine.filter((item) => item.status !== "Resolved").sort(urgentThenOldest).map(assignedView),
          resolved: mine.filter((item) => item.status === "Resolved").map(assignedView)
        };
      })
    );
  });

  app.post("/api/cases/:id/accept", async (req, res) => {
    res.json(
      await store.update((data) => {
        const volunteer = findApprovedVolunteer(data, req);
        const item = findCase(data, req.params.id);
        if (item.status !== "Open") throw new ApiError(409, "Another volunteer has already taken this request.");
        Object.assign(item, {
          status: "Assigned",
          assignedVolunteerId: volunteer.id,
          assignedVolunteerRole: volunteer.role,
          assignedAt: now()
        });
        addEvent(item, "A volunteer accepted your request");
        return assignedView(item);
      })
    );
  });

  app.post("/api/cases/:id/skip", async (req, res) => {
    await store.update((data) => {
      const { id } = findApprovedVolunteer(data, req);
      const item = findCase(data, req.params.id);
      if (item.status !== "Open") throw new ApiError(409, "This request is no longer open.");
      const skipped = new Set(item.skippedBy ?? []);
      if (req.body?.undo === true) skipped.delete(id);
      else skipped.add(id);
      item.skippedBy = [...skipped];
    });
    res.json({ ok: true });
  });

  app.post("/api/cases/:id/second-look", async (req, res) => {
    res.json(
      await store.update((data) => {
        findApprovedVolunteer(data, req);
        const item = findCase(data, req.params.id);
        if (item.status !== "Open") throw new ApiError(409, "This request is no longer open.");
        item.needsSecondLook = true;
        return queueView(item);
      })
    );
  });

  app.post("/api/cases/:id/messages", messageLimit, async (req, res) => {
    res.json(
      await store.update((data) => {
        const item = findOwnCase(data, req);
        addMessage(item, "volunteer", req.body?.text);
        item.status = "In Progress";
        return assignedView(item);
      })
    );
  });

  app.put("/api/cases/:id/notes", async (req, res) => {
    res.json(
      await store.update((data) => {
        const item = findOwnCase(data, req);
        item.notes = text(req.body?.notes, { field: "Notes", max: 2000 });
        return assignedView(item);
      })
    );
  });

  app.post("/api/cases/:id/release", async (req, res) => {
    await store.update((data) => {
      const item = findOwnCase(data, req);
      if (item.escalation) throw new ApiError(409, "This request is with the support desk, so it cannot be handed back.");
      item.status = "Open";
      delete item.assignedVolunteerId;
      delete item.assignedVolunteerRole;
      delete item.assignedAt;
      addEvent(item, "Waiting for another volunteer");
    });
    res.json({ ok: true });
  });

  app.post("/api/cases/:id/resolve", async (req, res) => {
    res.json(
      await store.update((data) => {
        const item = findOwnCase(data, req);
        item.status = "Resolved";
        item.resolvedAt = now();
        addEvent(item, "Request marked as resolved");
        return assignedView(item);
      })
    );
  });

  // Nothing reaches the authorities' desk unless the woman who asked said yes.
  app.post("/api/cases/:id/escalate", async (req, res) => {
    res.json(
      await store.update((data) => {
        const item = findOwnCase(data, req);
        if (!item.escalationConsent) {
          throw new ApiError(403, "She has not agreed to share this with authorities. Ask her in a message first.");
        }
        if (item.escalation) throw new ApiError(409, "This request has already been escalated.");
        const at = now();
        item.escalation = {
          id: nextId(data.cases.flatMap((entry) => entry.escalation ?? []), "id", "G", 1000),
          reason: text(req.body?.reason, { field: "Reason", min: 5, max: 500 }),
          status: "Escalated",
          at,
          deadlineAt: new Date(Date.parse(at) + RESPONSE_HOURS * 60 * 60 * 1000).toISOString()
        };
        addEvent(item, "Shared with the support desk");
        return assignedView(item);
      })
    );
  });

  /* Support desk */

  app.use("/api/desk", guessLimit, requireDesk);

  app.get("/api/desk/volunteers", async (_req, res) => {
    res.json(await store.read((data) => data.volunteers.map(volunteerDeskView).reverse()));
  });

  app.post("/api/desk/volunteers/:id/review", async (req, res) => {
    res.json(
      await store.update((data) => {
        const status = oneOf(req.body?.status, ["Approved", "Rejected"], "Decision");
        const volunteer = data.volunteers.find((entry) => entry.id === req.params.id);
        if (!volunteer) throw new ApiError(404, "Volunteer not found.");
        volunteer.status = status;
        volunteer.reviewedAt = now();
        // A volunteer who loses approval must not leave anyone waiting.
        if (status === "Rejected") {
          for (const item of data.cases) {
            if (item.assignedVolunteerId !== volunteer.id || item.status === "Resolved") continue;
            item.status = "Open";
            delete item.assignedVolunteerId;
            delete item.assignedVolunteerRole;
            delete item.assignedAt;
            addEvent(item, "Waiting for another volunteer");
          }
        }
        return volunteerDeskView(volunteer);
      })
    );
  });

  app.get("/api/desk/cases", async (_req, res) => {
    res.json(
      await store.read((data) =>
        data.cases
          .filter((item) => item.escalation)
          .map(deskCaseView)
          .sort((a, b) => Number(b.urgent) - Number(a.urgent) || Date.parse(a.deadlineAt) - Date.parse(b.deadlineAt))
      )
    );
  });

  const DESK_ACTIONS = {
    assign: { from: ["Escalated", "Assigned"], to: "Assigned", label: "Assigned to an authority" },
    investigate: { from: ["Assigned"], to: "Under Investigation", label: "Investigation started" },
    resolve: { from: ["Assigned", "Under Investigation"], to: "Resolved", label: "Authority took action" },
    close: { from: ["Resolved"], to: "Closed", label: "Closed by the support desk" }
  };

  app.post("/api/desk/cases/:id/action", async (req, res) => {
    res.json(
      await store.update((data) => {
        const action = DESK_ACTIONS[oneOf(req.body?.action, Object.keys(DESK_ACTIONS), "Action")];
        const item = data.cases.find((entry) => entry.escalation?.id === req.params.id);
        if (!item) throw new ApiError(404, "Case not found.");
        const { escalation } = item;
        if (!action.from.includes(escalation.status)) {
          throw new ApiError(409, `This case is ${escalation.status.toLowerCase()}, so that step is not available.`);
        }
        if (req.body.action === "assign") escalation.authority = oneOf(req.body.authority, AUTHORITIES, "Authority");
        if (req.body.action === "resolve") {
          escalation.resolutionNotes = text(req.body.resolutionNotes, { field: "Resolution notes", min: 5, max: 1000 });
        }
        escalation.status = action.to;
        addEvent(item, action.label, req.body.action === "assign" ? escalation.authority : "");
        return deskCaseView(item);
      })
    );
  });

  app.use("/api", (_req, _res, next) => next(new ApiError(404, "Not found.")));

  app.use((error, _req, res, _next) => {
    const status = error.status ?? 500;
    // Log the fault, never the request body: it can hold someone's story.
    if (status >= 500) console.error("SheRise API error:", error.stack);
    const message = error instanceof ApiError ? error.message : status < 500 ? "That request could not be read." : "Something went wrong. Please try again.";
    res.status(status).json({ message });
  });

  return app;
}
