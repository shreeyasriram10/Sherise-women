import { AUTHORITIES, LICENSED_ROLES, VOLUNTEER_STATUSES } from "../catalog.js";
import { addEvent, ApiError, audit, newId, notify, now, oneOf, queueView, releaseAll, text } from "../core.js";

const volunteerView = (user) => ({ id: user.id, fullName: user.displayName, username: user.username, createdAt: user.createdAt, licensed: LICENSED_ROLES.includes(user.volunteer.role), ...user.volunteer });

function caseView(item) {
  const { escalation } = item;
  return {
    ...queueView(item), govCaseId: escalation.id, reason: escalation.reason, status: escalation.status, authority: escalation.authority || "",
    resolutionNotes: escalation.resolutionNotes || "", volunteerNotes: item.notes || "", escalatedAt: escalation.at, deadlineAt: escalation.deadlineAt,
    overdue: !["Resolved", "Closed"].includes(escalation.status) && Date.parse(escalation.deadlineAt) < Date.now(), timeline: item.timeline ?? []
  };
}
const person = (data, id) => {
  const user = data.users.find((entry) => entry.id === id);
  return user ? { id: user.id, role: user.role, name: user.role === "volunteer" ? user.displayName : user.username, suspended: user.role === "volunteer" ? user.volunteer.status === "Suspended" : Boolean(user.suspended) } : null;
};

export function deskRoutes(app, { store, documents }) {
  app.get("/api/desk", async (_req, res) => {
    res.json(
      await store.read((data) => ({
        volunteers: data.users.filter((user) => user.role === "volunteer" && !user.demo).map(volunteerView).reverse(),
        cases: data.cases.filter((item) => item.escalation && !item.demo).map(caseView).sort((a, b) => Number(b.urgent) - Number(a.urgent) || Date.parse(a.deadlineAt) - Date.parse(b.deadlineAt)),
        incidents: data.incidents.map((entry) => ({ ...entry, reporter: person(data, entry.reporterId), reported: person(data, entry.reportedId) })).reverse(),
        checkins: data.checkins.filter((entry) => entry.status === "Missed" && !entry.demo && !entry.handledAt).map((entry) => {
          const user = data.users.find((one) => one.id === entry.userId);
          return { id: entry.id, username: user?.username, dueAt: entry.dueAt, note: entry.note, contact: user?.trustedContact?.shareWithDesk ? { name: user.trustedContact.name, phone: user.trustedContact.phone } : null };
        }),
        feedback: data.cases.filter((item) => item.feedback?.status === "Waiting" && !item.demo).map((item) => ({ caseId: item.id, rating: item.feedback.rating, comment: item.feedback.comment, volunteer: person(data, item.assignedVolunteerId) })),
        earlier: data.volunteers.map(({ id, fullName, email, phone, role, location, languages, createdAt }) => ({ id, fullName, email, phone, role, location, languages, createdAt })).reverse(),
        waiting: data.cases.filter((item) => item.status === "Open" && !item.demo).length,
        audit: data.audit.slice(-100).reverse()
      }))
    );
  });

  const action = (path, change) =>
    app.post(`/api/desk/${path}`, async (req, res) => {
      await store.update((data) => change(data, req, req.body ?? {}));
      res.json({ ok: true });
    });

  action("volunteers/:id/review", (data, req, body) => {
    const user = data.users.find((entry) => entry.id === req.params.id && entry.role === "volunteer" && !entry.demo);
    if (!user) throw new ApiError(404, "Volunteer not found.");
    const { volunteer } = user;
    for (const [field, kind] of [["identityCheck", "identity"], ["qualificationCheck", "qualification"]]) {
      if (body[field] === undefined) continue;
      volunteer[field] = oneOf(body[field], ["Not checked", "Passed", "Failed"], "Check");
      if (volunteer[field] === "Passed" && !volunteer.documents.some((file) => file.kind === kind)) throw new ApiError(409, `There is no ${kind} document to check.`);
      audit(data, req, `${kind} check: ${volunteer[field]}`, user.displayName);
    }
    if (body.note !== undefined) volunteer.reviewNote = text(body.note, { field: "Note", max: 300 });
    if (body.status !== undefined) {
      const status = oneOf(body.status, VOLUNTEER_STATUSES, "Decision");
      if (status === "Approved" && volunteer.identityCheck !== "Passed") throw new ApiError(409, "Check the identity document before approving.");
      volunteer.status = status;
      volunteer.reviewedAt = now();
      // Anyone who loses approval must not leave a woman waiting.
      if (status !== "Approved") releaseAll(data, user.id);
      audit(data, req, `Volunteer: ${status}`, user.displayName);
      notify(data, user.id, "application");
    } else if (volunteer.status === "Approved" && volunteer.identityCheck !== "Passed") {
      volunteer.status = "Under review";
      releaseAll(data, user.id);
    }
  });

  app.get("/api/desk/documents/:id", async (req, res) => {
    const file = await store.update((data) => {
      for (const user of data.users) {
        const found = user.volunteer?.documents.find((entry) => entry.id === req.params.id);
        if (found) { audit(data, req, `Opened ${found.kind} document`, user.displayName); return found; }
      }
      throw new ApiError(404, "Document not found.");
    });
    res.set({ "Content-Type": file.type, "Content-Disposition": "inline", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "sandbox" });
    res.send(await documents.read(file.id));
  });

  const ACTIONS = {
    assign: { from: ["Escalated", "Assigned"], to: "Assigned", label: "Assigned to an authority" },
    investigate: { from: ["Assigned"], to: "Under Investigation", label: "Investigation started" },
    resolve: { from: ["Assigned", "Under Investigation"], to: "Resolved", label: "Authority took action" },
    close: { from: ["Resolved"], to: "Closed", label: "Closed by the support desk" }
  };
  action("cases/:id/action", (data, req, body) => {
    const step = ACTIONS[oneOf(body.action, Object.keys(ACTIONS), "Action")];
    const item = data.cases.find((entry) => entry.escalation?.id === req.params.id);
    if (!item) throw new ApiError(404, "Case not found.");
    const { escalation } = item;
    if (!step.from.includes(escalation.status)) throw new ApiError(409, `This case is ${escalation.status.toLowerCase()}, so that step is not available.`);
    if (body.action === "assign") escalation.authority = oneOf(body.authority, AUTHORITIES, "Authority");
    if (body.action === "resolve") escalation.resolutionNotes = text(body.resolutionNotes, { field: "Resolution notes", min: 5, max: 1000 });
    escalation.status = step.to;
    addEvent(item, step.label, body.action === "assign" ? escalation.authority : "");
    for (const id of [item.memberId, item.assignedVolunteerId]) notify(data, id, "escalated", { caseId: item.id });
    audit(data, req, step.label, escalation.id);
  });

  action("incidents/:id", (data, req, body) => {
    const entry = data.incidents.find((one) => one.id === req.params.id);
    if (!entry) throw new ApiError(404, "Report not found.");
    entry.status = oneOf(body.status, ["New", "Looking into it", "Closed"], "Status");
    entry.notes = text(body.notes, { field: "Notes", max: 1000 });
    audit(data, req, `Report: ${entry.status}`, entry.id);
  });
  action("users/:id/suspend", (data, req, body) => {
    const user = data.users.find((entry) => entry.id === req.params.id && !entry.demo);
    if (!user) throw new ApiError(404, "Account not found.");
    if (typeof body.suspended !== "boolean") throw new ApiError(400, "Choose yes or no.");
    if (user.role === "volunteer") {
      user.volunteer.status = body.suspended ? "Suspended" : "Under review";
      releaseAll(data, user.id);
      notify(data, user.id, "application");
    } else {
      user.suspended = body.suspended;
      if (body.suspended) data.sessions = data.sessions.filter((entry) => entry.userId !== user.id);
    }
    audit(data, req, body.suspended ? "Suspended account" : "Lifted suspension", user.username);
  });
  action("feedback/:id", (data, req, body) => {
    const item = data.cases.find((entry) => entry.id === req.params.id && entry.feedback);
    if (!item) throw new ApiError(404, "Feedback not found.");
    item.feedback.status = oneOf(body.status, ["Published", "Hidden"], "Decision");
    if (body.status === "Published") notify(data, item.assignedVolunteerId, "feedback", { caseId: item.id });
    audit(data, req, `Feedback: ${body.status}`, item.id);
  });
  action("checkins/:id/handled", (data, req) => {
    const entry = data.checkins.find((one) => one.id === req.params.id);
    if (!entry) throw new ApiError(404, "Check-in not found.");
    entry.handledAt = now();
    audit(data, req, "Followed up a missed check-in", entry.id);
  });
  action("announcements", (data, req, body) => {
    const message = text(body.text, { field: "Announcement", min: 5, max: 300 });
    const audience = oneOf(body.audience, ["member", "volunteer", "everyone"], "Audience");
    for (const user of data.users) if (!user.demo && (audience === "everyone" || user.role === audience)) data.notifications.push({ id: newId(), userId: user.id, type: "announcement", text: message, caseId: "", key: "", at: now(), readAt: null });
    audit(data, req, `Announcement to ${audience}`, message.slice(0, 60));
  });
}
