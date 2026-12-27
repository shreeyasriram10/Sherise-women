import { CATEGORIES, CONTACT_WAYS, LANGUAGES } from "../catalog.js";
import {
  addEvent, addMessage, ApiError, assignedView, HOUR, isEligible, newId, nextNumber, notify, notifyEligible, now, oneOf,
  queueView, requesterView, requireUser, requireVolunteer, returnToQueue, someOf, text
} from "../core.js";
import { createTrackingCode, hashSecret, normalizeTrackingCode } from "../security.js";

const RESPONSE_HOURS = 24;
const urgentThenOldest = (a, b) => Number(Boolean(b.urgent)) - Number(Boolean(a.urgent)) || Date.parse(a.createdAt) - Date.parse(b.createdAt);

function requestFields(body) {
  return {
    category: oneOf(body.category, CATEGORIES, "Type of help"),
    description: text(body.description, { field: "Description", min: 5, max: 2000 }),
    location: text(body.location, { field: "Area", max: 80 }),
    language: LANGUAGES.includes(body.language) ? body.language : "en",
    contactWays: body.contactWays === undefined ? ["chat"] : someOf(body.contactWays, CONTACT_WAYS, "how to reach you"),
    source: body.source === "Voice" ? "Voice" : "Form",
    urgent: body.urgent === true,
    escalationConsent: body.escalationConsent === true
  };
}
function createCase(data, fields, extra) {
  const item = {
    id: nextNumber(data.cases.map((entry) => entry.id), "C", 100), ...fields, ...extra, status: "Open",
    messages: [], notes: "", skippedBy: [], appointments: [], timeline: [], createdAt: now()
  };
  addEvent(item, "Request received");
  data.cases.push(item);
  notifyEligible(data, item);
  return item;
}
function changeConsent(item, value) {
  if (typeof value !== "boolean") throw new ApiError(400, "Choose yes or no.");
  if (item.escalation) throw new ApiError(409, "This has already been shared with the support desk.");
  item.escalationConsent = value;
  addEvent(item, value ? "You allowed sharing with authorities" : "You stopped sharing with authorities");
}
function removeCase(data, item) {
  if (item.escalation) throw new ApiError(409, "This has been shared with the support desk, so it cannot be deleted here.");
  data.cases = data.cases.filter((entry) => entry !== item);
  data.notifications = data.notifications.filter((entry) => entry.caseId !== item.id);
}
function writeAsRequester(data, item, body) {
  if (item.status === "Resolved") throw new ApiError(409, "This request is closed. You can make a new one.");
  addMessage(item, "requester", body);
  notify(data, item.assignedVolunteerId, "message", { caseId: item.id });
}

export function requestRoutes(app, { store, submitLimit, messageLimit, guessLimit }) {
  /* ----- Without an account: a private code opens the request ----- */

  function findByCode(data, code) {
    const normalized = normalizeTrackingCode(code);
    const item = normalized && data.cases.find((entry) => entry.codeHash && entry.codeHash === hashSecret(normalized));
    if (!item) throw new ApiError(404, "We could not find a request with that code.");
    return item;
  }

  app.post("/api/requests", submitLimit, async (req, res) => {
    const code = createTrackingCode();
    const fields = requestFields(req.body ?? {});
    const request = await store.update((data) => requesterView(data, createCase(data, fields, { codeHash: hashSecret(normalizeTrackingCode(code)), anonymous: true })));
    // The code is shown once. Only its hash is stored.
    res.status(201).json({ code, request });
  });
  // The code travels in the body, never in the address, so it stays out of history and logs.
  app.post("/api/requests/track", guessLimit, async (req, res) => {
    res.json(await store.read((data) => requesterView(data, findByCode(data, req.body?.code))));
  });
  const withCode = (path, limits, change) =>
    app.post(path, guessLimit, ...limits, async (req, res) => {
      res.json(await store.update((data) => { const item = findByCode(data, req.body?.code); change(data, item, req.body); return requesterView(data, item); }));
    });
  withCode("/api/requests/messages", [messageLimit], (data, item, body) => writeAsRequester(data, item, body.text));
  withCode("/api/requests/consent", [], (_data, item, body) => changeConsent(item, body.escalationConsent));
  app.post("/api/requests/delete", guessLimit, async (req, res) => {
    await store.update((data) => removeCase(data, findByCode(data, req.body?.code)));
    res.json({ ok: true });
  });

  /* ----- Members ----- */

  function findMemberCase(data, req) {
    const user = requireUser(data, req, "member");
    const item = data.cases.find((entry) => entry.id === req.params.id && entry.memberId === user.id);
    // The same answer for "not yours" and "does not exist".
    if (!item) throw new ApiError(404, "Request not found.");
    return { user, item };
  }
  app.get("/api/me/requests", async (req, res) => {
    res.json(await store.read((data) => { const user = requireUser(data, req, "member"); return data.cases.filter((item) => item.memberId === user.id).map((item) => requesterView(data, item)).reverse(); }));
  });
  app.post("/api/me/requests", submitLimit, async (req, res) => {
    const fields = requestFields(req.body ?? {});
    res.status(201).json(
      await store.update((data) => {
        const user = requireUser(data, req, "member");
        return requesterView(data, createCase(data, fields, { memberId: user.id, demo: Boolean(user.demo), anonymous: req.body.anonymous !== false, blockedVolunteers: [...(user.blockedVolunteers ?? [])] }));
      })
    );
  });
  const forMember = (action, change) =>
    app.post(`/api/me/requests/:id/${action}`, async (req, res) => {
      res.json(await store.update((data) => { const { item } = findMemberCase(data, req); change(data, item, req.body ?? {}); return requesterView(data, item); }));
    });
  forMember("consent", (_data, item, body) => changeConsent(item, body.escalationConsent));
  forMember("feedback", (_data, item, body) => {
    if (item.status !== "Resolved" || !item.assignedVolunteerId) throw new ApiError(409, "You can give feedback once the request is closed.");
    if (item.feedback) throw new ApiError(409, "You have already given feedback.");
    if (!Number.isInteger(body.rating) || body.rating < 1 || body.rating > 5) throw new ApiError(400, "Choose from 1 to 5.");
    item.feedback = { rating: body.rating, comment: text(body.comment, { field: "Comment", max: 500 }), status: "Waiting", at: now() };
  });
  app.post("/api/me/requests/:id/delete", async (req, res) => {
    await store.update((data) => removeCase(data, findMemberCase(data, req).item));
    res.json({ ok: true });
  });

  /* ----- Either side of one conversation ----- */

  function findConversation(data, req, { closed = false } = {}) {
    const user = requireUser(data, req);
    let found;
    if (user.role === "member") found = { user, side: "requester", other: "volunteer", ...findMemberCase(data, req) };
    else {
      requireVolunteer(data, req);
      const item = data.cases.find((entry) => entry.id === req.params.id);
      if (!item || item.assignedVolunteerId !== user.id) throw new ApiError(403, "This request is not assigned to you.");
      found = { user, side: "volunteer", other: "requester", item };
    }
    if (!closed && found.item.status === "Resolved") throw new ApiError(409, "This request is already resolved.");
    found.otherId = found.side === "volunteer" ? found.item.memberId : found.item.assignedVolunteerId;
    return found;
  }
  const view = (data, { side, item }) => (side === "volunteer" ? assignedView(data, item) : requesterView(data, item));

  app.post("/api/cases/:id/messages", messageLimit, async (req, res) => {
    res.json(
      await store.update((data) => {
        const found = findConversation(data, req);
        if (found.side === "requester") writeAsRequester(data, found.item, req.body?.text);
        else {
          addMessage(found.item, "volunteer", req.body?.text);
          if (found.item.status === "Assigned") found.item.status = "In Progress";
          notify(data, found.item.memberId, "message", { caseId: found.item.id });
        }
        return view(data, found);
      })
    );
  });
  app.post("/api/cases/:id/read", async (req, res) => {
    await store.update((data) => {
      const { user, side, item } = findConversation(data, req, { closed: true });
      item.readAt = { ...item.readAt, [side]: now() };
      for (const entry of data.notifications) if (entry.userId === user.id && entry.caseId === item.id && entry.type === "message") entry.readAt ??= now();
    });
    res.json({ ok: true });
  });

  app.post("/api/cases/:id/appointments", async (req, res) => {
    res.json(
      await store.update((data) => {
        const found = findConversation(data, req);
        if (!found.item.assignedVolunteerId) throw new ApiError(409, "Wait for a volunteer before choosing a time.");
        if (!found.item.memberId) throw new ApiError(409, "She has no account, so agree on a time in messages.");
        const time = Date.parse(req.body?.at);
        if (!(time > Date.now() && time < Date.now() + 90 * 24 * HOUR)) throw new ApiError(400, "Choose a time within the next 90 days.");
        const open = found.item.appointments.filter((entry) => ["Proposed", "Confirmed"].includes(entry.status));
        if (open.length >= 5) throw new ApiError(409, "There are already 5 appointments planned.");
        found.item.appointments.push({ id: newId(), at: new Date(time).toISOString(), way: oneOf(req.body.way, CONTACT_WAYS, "How to meet"), by: found.side, status: "Proposed" });
        notify(data, found.otherId, "appointment", { caseId: found.item.id });
        return view(data, found);
      })
    );
  });
  app.post("/api/cases/:id/appointments/:appointment/:decision", async (req, res) => {
    res.json(
      await store.update((data) => {
        const found = findConversation(data, req);
        const decision = oneOf(req.params.decision, ["confirm", "cancel"], "Decision");
        const entry = found.item.appointments.find((one) => one.id === req.params.appointment);
        if (!entry || !["Proposed", "Confirmed"].includes(entry.status)) throw new ApiError(404, "Appointment not found.");
        if (decision === "confirm" && (entry.status !== "Proposed" || entry.by === found.side)) throw new ApiError(409, "The other person needs to accept this.");
        entry.status = decision === "confirm" ? "Confirmed" : "Cancelled";
        notify(data, found.otherId, "appointment", { caseId: found.item.id });
        return view(data, found);
      })
    );
  });

  // Reports go only to the support desk. The other person is not told.
  app.post("/api/cases/:id/report", submitLimit, async (req, res) => {
    await store.update((data) => {
      const { user, side, item, otherId } = findConversation(data, req, { closed: true });
      if (side === "requester" && !otherId) throw new ApiError(409, "There is no volunteer on this request.");
      data.incidents.push({
        id: nextNumber(data.incidents.map((entry) => entry.id), "R", 0), caseId: item.id, reporterId: user.id, reporterRole: user.role,
        reportedId: otherId ?? null, details: text(req.body?.details, { field: "What happened", min: 5, max: 1000 }), status: "New", notes: "", at: now()
      });
    });
    res.status(201).json({ ok: true });
  });
  // Ends the contact at once, and the volunteer never sees this request again.
  app.post("/api/cases/:id/block", async (req, res) => {
    await store.update((data) => {
      const { side, item } = findConversation(data, req, { closed: true });
      if (!item.assignedVolunteerId) throw new ApiError(409, "There is no volunteer on this request.");
      item.blockedVolunteers = [...new Set([...(item.blockedVolunteers ?? []), item.assignedVolunteerId])];
      if (side === "requester") {
        // Remembered on her account, so it also covers requests she makes later.
        const she = data.users.find((user) => user.id === item.memberId);
        if (she) she.blockedVolunteers = [...new Set([...(she.blockedVolunteers ?? []), item.assignedVolunteerId])];
        for (const other of data.cases) if (other.memberId && other.memberId === item.memberId) other.blockedVolunteers = [...new Set([...(other.blockedVolunteers ?? []), item.assignedVolunteerId])];
      }
      if (item.status !== "Resolved") returnToQueue(data, item);
    });
    res.json({ ok: true });
  });

  /* ----- Volunteers ----- */

  app.get("/api/cases", async (req, res) => {
    res.json(
      await store.read((data) => {
        const user = requireVolunteer(data, req);
        const mine = data.cases.filter((item) => item.assignedVolunteerId === user.id);
        const open = data.cases.filter((item) => item.status === "Open" && isEligible(user, item));
        const skipped = (item) => (item.skippedBy ?? []).includes(user.id);
        return {
          open: open.filter((item) => !skipped(item)).sort(urgentThenOldest).map(queueView),
          skipped: open.filter(skipped).map(queueView),
          active: mine.filter((item) => item.status !== "Resolved").sort(urgentThenOldest).map((item) => assignedView(data, item)),
          resolved: mine.filter((item) => item.status === "Resolved").map((item) => assignedView(data, item))
        };
      })
    );
  });

  function findOpen(data, req) {
    const user = requireVolunteer(data, req);
    const item = data.cases.find((entry) => entry.id === req.params.id);
    if (!item || (item.status === "Open" && !isEligible(user, item))) throw new ApiError(404, "Request not found.");
    if (item.status !== "Open") throw new ApiError(409, "Another volunteer has already taken this request.");
    return { user, item };
  }
  app.post("/api/cases/:id/accept", async (req, res) => {
    res.json(
      await store.update((data) => {
        const { user, item } = findOpen(data, req);
        Object.assign(item, { status: "Assigned", assignedVolunteerId: user.id, assignedAt: now() });
        addEvent(item, "A volunteer accepted your request");
        notify(data, item.memberId, "accepted", { caseId: item.id });
        // Nobody else needs to be told about it any more.
        data.notifications = data.notifications.filter((entry) => !(entry.type === "new-request" && entry.caseId === item.id));
        return assignedView(data, item);
      })
    );
  });
  app.post("/api/cases/:id/skip", async (req, res) => {
    await store.update((data) => {
      const { user, item } = findOpen(data, req);
      const skipped = new Set(item.skippedBy ?? []);
      if (req.body?.undo === true) skipped.delete(user.id);
      else skipped.add(user.id);
      item.skippedBy = [...skipped];
    });
    res.json({ ok: true });
  });
  app.post("/api/cases/:id/second-look", async (req, res) => {
    res.json(await store.update((data) => { const { item } = findOpen(data, req); item.needsSecondLook = true; return queueView(item); }));
  });

  const forVolunteer = (method, action, change) =>
    app[method](`/api/cases/:id/${action}`, async (req, res) => {
      res.json(
        await store.update((data) => {
          requireVolunteer(data, req);
          const found = findConversation(data, req);
          change(data, found.item, req.body ?? {});
          return found.item.assignedVolunteerId ? assignedView(data, found.item) : { ok: true };
        })
      );
    });
  forVolunteer("put", "notes", (_data, item, body) => {
    item.notes = text(body.notes, { field: "Notes", max: 2000 });
    if (body.followUpAt !== undefined) {
      const time = body.followUpAt ? Date.parse(body.followUpAt) : null;
      if (Number.isNaN(time)) throw new ApiError(400, "Choose a valid reminder time.");
      const next = time ? new Date(time).toISOString() : null;
      if (next !== (item.followUpAt ?? null)) Object.assign(item, { followUpAt: next, followUpSent: false });
    }
  });
  forVolunteer("post", "release", (data, item) => {
    if (item.escalation) throw new ApiError(409, "This request is with the support desk, so it cannot be handed back.");
    returnToQueue(data, item);
  });
  forVolunteer("post", "resolve", (data, item) => {
    Object.assign(item, { status: "Resolved", resolvedAt: now() });
    addEvent(item, "Request marked as resolved");
    notify(data, item.memberId, "resolved", { caseId: item.id });
  });
  // Nothing reaches the authorities' desk unless the woman who asked said yes.
  forVolunteer("post", "escalate", (data, item, body) => {
    if (!item.escalationConsent) throw new ApiError(403, "She has not agreed to share this with authorities. Ask her in a message first.");
    if (item.escalation) throw new ApiError(409, "This request has already been escalated.");
    const at = now();
    item.escalation = {
      id: nextNumber(data.cases.map((entry) => entry.escalation?.id), "G", 1000), reason: text(body.reason, { field: "Reason", min: 5, max: 500 }),
      status: "Escalated", at, deadlineAt: new Date(Date.parse(at) + RESPONSE_HOURS * HOUR).toISOString()
    };
    addEvent(item, "Shared with the support desk");
    notify(data, item.memberId, "escalated", { caseId: item.id });
  });
}
