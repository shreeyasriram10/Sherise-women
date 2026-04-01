import express from "express";
import cors from "cors";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const app = express();
const PORT = 4000;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dbPath = path.join(__dirname, "data", "store.json");

app.use(cors());
app.use(express.json());

async function readStore() {
  const raw = await fs.readFile(dbPath, "utf-8");
  return JSON.parse(raw);
}

async function writeStore(store) {
  await fs.writeFile(dbPath, JSON.stringify(store, null, 2), "utf-8");
}

function nextCaseId(cases) {
  const max = cases.reduce((acc, item) => {
    const number = Number(String(item.id).replace("C-", ""));
    return Number.isFinite(number) ? Math.max(acc, number) : acc;
  }, 100);

  return `C-${max + 1}`;
}

function nextGovernmentCaseId(cases) {
  const max = cases.reduce((acc, item) => {
    const number = Number(String(item.govCaseId || "").replace("G-", ""));
    return Number.isFinite(number) ? Math.max(acc, number) : acc;
  }, 1000);

  return `G-${max + 1}`;
}

function detectGovernmentIssueType(text = "") {
  const normalized = text.toLowerCase();

  if (normalized.includes("dowry")) return "Dowry";
  if (normalized.includes("violence") || normalized.includes("danger")) return "Violence";
  if (normalized.includes("abuse") || normalized.includes("harassment")) return "Abuse";
  if (normalized.includes("legal") || normalized.includes("law")) return "Legal";
  return "Other";
}

function shouldEscalateHighPriority(text = "") {
  const normalized = text.toLowerCase();
  const urgentSignals = ["help", "abuse", "danger", "violence", "emergency", "unsafe"];
  return urgentSignals.some((word) => normalized.includes(word));
}

function addHours(dateIso, hours) {
  const parsed = new Date(dateIso);
  parsed.setHours(parsed.getHours() + hours);
  return parsed.toISOString();
}

function getEscalationReason(payload, issueType, urgent) {
  if (payload.escalationReason) {
    return String(payload.escalationReason);
  }

  if (urgent) {
    return "Immediate safety risk";
  }

  if (issueType === "Legal") {
    return "Legal intervention required";
  }

  if (issueType === "Abuse" || issueType === "Violence") {
    return "Severe abuse";
  }

  return "Volunteer unable to resolve";
}

function normalizeGovernmentStatus(status = "") {
  const normalized = String(status).toLowerCase();

  if (normalized === "new" || normalized === "received") return "Escalated";
  if (normalized === "assigned to authority") return "Assigned";
  if (normalized === "under review" || normalized === "action taken") return "Under Investigation";
  if (normalized === "resolved") return "Resolved";
  if (normalized === "closed") return "Closed";

  return status || "Escalated";
}

function timelineEvent(label, at) {
  return {
    label,
    at: at || new Date().toISOString()
  };
}

function activityEvent(action, details = "") {
  return {
    action,
    details,
    at: new Date().toISOString()
  };
}

function toGovernmentCaseView(caseItem) {
  const status = normalizeGovernmentStatus(caseItem.govStatus || "Escalated");
  const deadlineAt = caseItem.govDeadlineAt || addHours(caseItem.createdAt || new Date().toISOString(), 24);
  const overdue = !["Resolved", "Closed"].includes(status) && new Date(deadlineAt) < new Date();

  return {
    govCaseId: caseItem.govCaseId,
    type: caseItem.govType || caseItem.issueType || "Other",
    description: caseItem.govDescription || caseItem.description || "No details provided.",
    location: caseItem.govLocation || caseItem.location || caseItem.area || "Location not provided",
    priority: caseItem.govPriority || caseItem.priority || "Medium",
    status,
    source: caseItem.govSource || caseItem.source || "User",
    escalated: Boolean(caseItem.govEscalated),
    urgent: Boolean(caseItem.govUrgent),
    createdAt: caseItem.createdAt || null,
    authorityNotes: caseItem.govAuthorityNotes || "",
    resolutionNotes: caseItem.govResolutionNotes || "",
    volunteerNotes: caseItem.notes || caseItem.govVolunteerNotes || "",
    escalationReason: caseItem.govEscalationReason || "Volunteer unable to resolve",
    assignedAuthority: caseItem.govAssignedAuthority || "Not Assigned",
    confidence: caseItem.govConfidence || caseItem.confidenceTag || "Needs Review",
    deadlineAt,
    overdue,
    timeline: Array.isArray(caseItem.govTimeline) ? caseItem.govTimeline : [],
    activityLog: Array.isArray(caseItem.govActivityLog) ? caseItem.govActivityLog : []
  };
}

function getConfidenceTag(caseItem) {
  const combined = `${caseItem.issueType || ""} ${caseItem.description || ""}`.toLowerCase();

  const likelyGenuineWords = ["abuse", "harassment", "violence", "dowry", "injury", "threat", "emergency"];
  const reviewWords = ["fear", "unsafe", "stress", "pressure", "mental", "help"];

  if (likelyGenuineWords.some((word) => combined.includes(word))) {
    return "Likely Genuine";
  }

  if (reviewWords.some((word) => combined.includes(word))) {
    return "Needs Review";
  }

  return "Low Confidence";
}

function isVerifiedVolunteer(volunteer) {
  return String(volunteer?.status || "").toLowerCase() === "verified";
}

function toCaseView(caseItem) {
  return {
    id: caseItem.id,
    issueType: caseItem.issueType,
    description: caseItem.description || "No description provided.",
    location: caseItem.location || caseItem.area || "Location not provided",
    priority: caseItem.priority || "Medium",
    status: caseItem.status || "Open",
    source: caseItem.source || "Voice",
    confidenceTag: caseItem.confidenceTag || getConfidenceTag(caseItem),
    isNew: Boolean(caseItem.isNew),
    assignedVolunteerId: caseItem.assignedVolunteerId || null,
    createdAt: caseItem.createdAt || null,
    assignedAt: caseItem.assignedAt || null,
    resolvedAt: caseItem.resolvedAt || null,
    notes: caseItem.notes || "",
    flaggedSuspicious: Boolean(caseItem.flaggedSuspicious)
  };
}

function validateVolunteerPayload(payload = {}) {
  return { ok: true };
}

function normalizeVolunteerStatus(status) {
  const normalized = String(status || "").trim().toLowerCase();

  if (normalized === "approved" || normalized === "verified") {
    return "Approved";
  }

  if (normalized === "rejected") {
    return "Rejected";
  }

  return "Pending";
}

function applyVolunteerReviewRules(volunteer) {
  const normalizedStatus = normalizeVolunteerStatus(volunteer.status);

  if (normalizedStatus !== "Pending") {
    return volunteer;
  }

  if (!volunteer.reviewAt) {
    return volunteer;
  }

  if (new Date(volunteer.reviewAt).getTime() > Date.now()) {
    return volunteer;
  }

  const shouldApprove = volunteer.role !== "Student Volunteer";
  volunteer.status = shouldApprove ? "Approved" : "Rejected";
  volunteer.reviewedAt = new Date().toISOString();
  volunteer.reviewDecision = shouldApprove ? "Approved" : "Rejected";

  if (shouldApprove) {
    volunteer.verifiedAt = volunteer.reviewedAt;
  } else {
    volunteer.rejectedAt = volunteer.reviewedAt;
  }

  return volunteer;
}

function hydrateVolunteerStore(store) {
  store.volunteers = (store.volunteers || []).map((volunteer) => applyVolunteerReviewRules(volunteer));
  return store;
}

function toVolunteerView(volunteer) {
  return {
    ...volunteer,
    status: normalizeVolunteerStatus(volunteer.status)
  };
}

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "SheRise API" });
});

app.get("/api/volunteers", async (_req, res) => {
  const store = await readStore();
  await writeStore(store);
  res.json(store.volunteers.map(toVolunteerView));
});

app.post("/api/volunteers", async (req, res) => {
  const store = await readStore();
  const payload = req.body ?? {};
  const validation = validateVolunteerPayload(payload);

  if (!validation.ok) {
    res.status(400).json({ message: validation.message });
    return;
  }

  const volunteer = {
    id: Date.now(),
    fullName: payload.fullName || "",
    email: payload.email || "",
    phone: payload.phone || "",
    role: payload.role || "",
    organization: payload.organization || "",
    idProofName: payload.idProofName || "",
    experience: payload.experience || "",
    area: payload.location || payload.area || "",
    location: payload.location || payload.area || "",
    languages: payload.languages || "",
    consent: Boolean(payload.consent),
    status: "Pending",
    createdAt: new Date().toISOString()
  };

  store.volunteers.unshift(volunteer);
  await writeStore(store);
  res.status(201).json(volunteer);
});

app.patch("/api/volunteers/:id/approve", async (req, res) => {
  const store = await readStore();
  const volunteerId = Number(req.params.id);
  const index = store.volunteers.findIndex((item) => Number(item.id) === volunteerId);

  if (index === -1) {
    res.status(404).json({ message: "Volunteer not found" });
    return;
  }

  store.volunteers[index].status = "Approved";
  store.volunteers[index].verifiedAt = new Date().toISOString();
  store.volunteers[index].reviewedAt = store.volunteers[index].verifiedAt;
  store.volunteers[index].reviewDecision = "Approved";
  await writeStore(store);

  res.json(toVolunteerView(store.volunteers[index]));
});

app.patch("/api/volunteers/:id/reject", async (req, res) => {
  const store = await readStore();
  const volunteerId = Number(req.params.id);
  const index = store.volunteers.findIndex((item) => Number(item.id) === volunteerId);

  if (index === -1) {
    res.status(404).json({ message: "Volunteer not found" });
    return;
  }

  store.volunteers[index].status = "Rejected";
  store.volunteers[index].rejectedAt = new Date().toISOString();
  store.volunteers[index].reviewedAt = store.volunteers[index].rejectedAt;
  store.volunteers[index].reviewDecision = "Rejected";
  await writeStore(store);

  res.json(toVolunteerView(store.volunteers[index]));
});

app.get("/api/volunteers/:id", async (req, res) => {
  const store = await readStore();
  const volunteerId = Number(req.params.id);
  const volunteer = store.volunteers.find((item) => Number(item.id) === volunteerId);

  if (!volunteer) {
    res.status(404).json({ message: "Volunteer not found" });
    return;
  }

  await writeStore(store);
  res.json(toVolunteerView(volunteer));
});

app.get("/api/cases", async (req, res) => {
  const store = await readStore();
  const volunteerId = req.query.volunteerId ? Number(req.query.volunteerId) : null;
  const statusFilter = String(req.query.status || "all").toLowerCase();

  let cases = [...store.cases];

  if (volunteerId && statusFilter === "open") {
    cases = cases.filter(
      (item) =>
        item.status === "Open" &&
        !item.assignedVolunteerId &&
        !(item.skippedBy || []).map((id) => Number(id)).includes(volunteerId)
    );
  } else if (volunteerId && statusFilter === "assigned") {
    cases = cases.filter(
      (item) => Number(item.assignedVolunteerId) === volunteerId && (item.status === "Assigned" || item.status === "In Progress")
    );
  } else if (volunteerId && statusFilter === "skipped") {
    cases = cases.filter((item) => (item.skippedBy || []).map((id) => Number(id)).includes(volunteerId));
  } else if (volunteerId && statusFilter === "resolved") {
    cases = cases.filter((item) => Number(item.assignedVolunteerId) === volunteerId && item.status === "Resolved");
  }

  res.json(cases.map(toCaseView));
});

app.get("/api/stats", async (_req, res) => {
  const store = await readStore();
  const verifiedVolunteers = store.volunteers.filter((item) => normalizeVolunteerStatus(item.status) === "Approved").length;
  const openCases = store.cases.filter((item) => item.status === "Open").length;
  const highPriorityOpen = store.cases.filter((item) => item.status === "Open" && item.priority === "High").length;

  res.json({
    verifiedVolunteers,
    totalVolunteers: store.volunteers.length,
    openCases,
    highPriorityOpen
  });
});

app.post("/api/cases", async (req, res) => {
  const store = await readStore();
  const payload = req.body ?? {};

  const newCase = {
    id: nextCaseId(store.cases),
    location: payload.location || payload.area || "Unknown area",
    issueType: payload.issueType || "General Support",
    description: payload.description || "A woman requested support and guidance.",
    priority: payload.priority || "Medium",
    status: "Open",
    source: payload.source || "Voice",
    isNew: true,
    skippedBy: [],
    notes: "",
    flaggedSuspicious: false,
    createdAt: new Date().toISOString()
  };

  newCase.confidenceTag = getConfidenceTag(newCase);

  store.cases.unshift(newCase);
  await writeStore(store);
  res.status(201).json(toCaseView(newCase));
});

app.get("/api/government/cases", async (req, res) => {
  const store = await readStore();
  const sourceFilter = String(req.query.source || "").toLowerCase();
  const statusFilter = String(req.query.status || "").toLowerCase();

  let governmentCases = store.cases
    .filter((item) => item.govCaseId)
    .map(toGovernmentCaseView);

  if (sourceFilter) {
    governmentCases = governmentCases.filter((item) => String(item.source || "").toLowerCase() === sourceFilter);
  }

  if (statusFilter) {
    governmentCases = governmentCases.filter((item) => String(item.status || "").toLowerCase() === statusFilter);
  }

  governmentCases = governmentCases.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

  res.json(governmentCases);
});

app.post("/api/government/cases", async (req, res) => {
  const store = await readStore();
  const payload = req.body ?? {};

  const description = String(payload.problem || payload.description || "").trim() || "Government assistance requested.";
  const autoHighPriority = shouldEscalateHighPriority(description);
  const urgent = Boolean(payload.urgent) || autoHighPriority || payload.source === "Emergency";
  const priority = urgent ? "High" : payload.priority || "Medium";
  const issueType = payload.type || detectGovernmentIssueType(description);
  const createdAt = new Date().toISOString();
  const govSource = payload.source || "User";
  const escalationReason = getEscalationReason(payload, issueType, urgent);
  const govStatus = govSource === "Volunteer" ? "Escalated" : payload.status || "Escalated";
  const govTimeline = [timelineEvent("Case Created", createdAt), timelineEvent("Escalated to Government", createdAt)];

  if (govSource === "Volunteer") {
    govTimeline.splice(1, 0, timelineEvent("Volunteer Assigned", createdAt));
  }

  const governmentCase = {
    id: nextCaseId(store.cases),
    govCaseId: nextGovernmentCaseId(store.cases),
    govType: issueType,
    govDescription: description,
    govLocation: payload.location || "Location not provided",
    govPriority: priority,
    govStatus,
    govSource,
    govEscalated: Boolean(payload.escalated) || payload.source === "Volunteer" || urgent,
    govUrgent: urgent,
    govEscalationReason: escalationReason,
    govConfidence: payload.confidence || getConfidenceTag({ issueType, description }),
    govAuthorityNotes: "",
    govResolutionNotes: "",
    govAssignedAuthority: "",
    govTimeline,
    govActivityLog: [
      activityEvent("Case Created", "Government case record created"),
      activityEvent("Escalated", `Source: ${govSource}`)
    ],
    govDeadlineAt: addHours(createdAt, 24),
    issueType,
    description,
    location: payload.location || "Location not provided",
    priority,
    status: "Open",
    source: payload.source || "Government",
    confidenceTag: getConfidenceTag({ issueType, description }),
    isNew: true,
    skippedBy: [],
    notes: "",
    flaggedSuspicious: false,
    createdAt
  };

  store.cases.unshift(governmentCase);
  await writeStore(store);
  res.status(201).json(toGovernmentCaseView(governmentCase));
});

app.patch("/api/government/cases/:govCaseId/status", async (req, res) => {
  const store = await readStore();
  const payload = req.body ?? {};
  const action = String(payload.action || "").toLowerCase();

  const index = store.cases.findIndex((item) => item.govCaseId === req.params.govCaseId);
  if (index === -1) {
    res.status(404).json({ message: "Government case not found" });
    return;
  }

  const current = normalizeGovernmentStatus(store.cases[index].govStatus || "Escalated");
  const timeline = Array.isArray(store.cases[index].govTimeline) ? store.cases[index].govTimeline : [];
  const activityLog = Array.isArray(store.cases[index].govActivityLog) ? store.cases[index].govActivityLog : [];

  if (action === "assign") {
    store.cases[index].govStatus = "Assigned";
    store.cases[index].govAssignedAuthority = String(payload.authority || "").trim() || store.cases[index].govAssignedAuthority || "Not Assigned";
    timeline.push(timelineEvent("Assigned to Authority"));
    activityLog.push(activityEvent("Assign Case", `Authority: ${store.cases[index].govAssignedAuthority}`));
  } else if (action === "under-investigation") {
    store.cases[index].govStatus = "Under Investigation";
    timeline.push(timelineEvent("Investigation Started"));
    activityLog.push(activityEvent("Under Investigation", "Case marked under investigation"));
  } else if (action === "investigate") {
    store.cases[index].govStatus = current === "Under Investigation" ? "Resolved" : "Under Investigation";
    timeline.push(timelineEvent(current === "Under Investigation" ? "Action Taken" : "Investigation Started"));
    activityLog.push(activityEvent("Investigate", "Investigation status updated"));
  } else if (action === "resolve") {
    store.cases[index].govStatus = "Resolved";
    timeline.push(timelineEvent("Action Taken"));
    store.cases[index].resolvedAt = new Date().toISOString();
    activityLog.push(activityEvent("Resolve Case", "Case marked resolved"));
  } else if (action === "close") {
    store.cases[index].govStatus = "Closed";
    store.cases[index].status = "Resolved";
    store.cases[index].resolvedAt = new Date().toISOString();
    timeline.push(timelineEvent("Case Closed"));
    activityLog.push(activityEvent("Close Case", "Case closed by authority"));
  } else if (action === "receive") {
    store.cases[index].govStatus = "Escalated";
    activityLog.push(activityEvent("Received", "Escalation received by government desk"));
  } else {
    res.status(400).json({ message: "Invalid action" });
    return;
  }

  if (payload.authorityNotes) {
    store.cases[index].govAuthorityNotes = String(payload.authorityNotes).trim();
  }

  if (payload.resolutionNotes) {
    store.cases[index].govResolutionNotes = String(payload.resolutionNotes).trim();
    activityLog.push(activityEvent("Resolution Notes Updated", "Resolution notes added"));
  }

  if (payload.escalationReason) {
    store.cases[index].govEscalationReason = String(payload.escalationReason).trim();
  }

  store.cases[index].govTimeline = timeline;
  store.cases[index].govActivityLog = activityLog;

  await writeStore(store);
  res.json(toGovernmentCaseView(store.cases[index]));
});

app.patch("/api/cases/:id/accept", async (req, res) => {
  const store = await readStore();
  const payload = req.body ?? {};
  const volunteerId = Number(payload.volunteerId);
  const volunteer = store.volunteers.find((item) => Number(item.id) === volunteerId);

  if (!volunteer || !isVerifiedVolunteer(volunteer)) {
    res.status(403).json({ message: "Only verified volunteers can accept cases." });
    return;
  }

  const index = store.cases.findIndex((item) => item.id === req.params.id);

  if (index === -1) {
    res.status(404).json({ message: "Case not found" });
    return;
  }

  if (store.cases[index].status !== "Open" || store.cases[index].assignedVolunteerId) {
    res.status(409).json({ message: "Case already assigned" });
    return;
  }

  store.cases[index].status = "Assigned";
  store.cases[index].assignedVolunteerId = volunteerId;
  store.cases[index].assignedVolunteerName = volunteer.fullName || volunteer.name || "Verified Volunteer";
  store.cases[index].assignedAt = new Date().toISOString();
  store.cases[index].isNew = false;
  await writeStore(store);
  res.json(toCaseView(store.cases[index]));
});

app.patch("/api/cases/:id/reject", async (req, res) => {
  const store = await readStore();
  const payload = req.body ?? {};
  const volunteerId = Number(payload.volunteerId);
  const volunteer = store.volunteers.find((item) => Number(item.id) === volunteerId);

  if (!volunteer || !isVerifiedVolunteer(volunteer)) {
    res.status(403).json({ message: "Only verified volunteers can reject cases." });
    return;
  }

  const index = store.cases.findIndex((item) => item.id === req.params.id);

  if (index === -1) {
    res.status(404).json({ message: "Case not found" });
    return;
  }

  if (store.cases[index].status !== "Open") {
    res.status(409).json({ message: "Only open cases can be rejected." });
    return;
  }

  const skippedBy = new Set((store.cases[index].skippedBy || []).map((id) => Number(id)));
  skippedBy.add(volunteerId);
  store.cases[index].skippedBy = [...skippedBy];
  await writeStore(store);

  res.json({ ok: true, case: toCaseView(store.cases[index]) });
});

app.patch("/api/cases/:id/flag-suspicious", async (req, res) => {
  const store = await readStore();
  const payload = req.body ?? {};
  const volunteerId = Number(payload.volunteerId);
  const volunteer = store.volunteers.find((item) => Number(item.id) === volunteerId);

  if (!volunteer || !isVerifiedVolunteer(volunteer)) {
    res.status(403).json({ message: "Only verified volunteers can flag cases." });
    return;
  }

  const index = store.cases.findIndex((item) => item.id === req.params.id);

  if (index === -1) {
    res.status(404).json({ message: "Case not found" });
    return;
  }

  store.cases[index].confidenceTag = "Suspicious";
  store.cases[index].flaggedSuspicious = true;
  await writeStore(store);

  res.json(toCaseView(store.cases[index]));
});

app.patch("/api/cases/:id/in-progress", async (req, res) => {
  const store = await readStore();
  const payload = req.body ?? {};
  const volunteerId = Number(payload.volunteerId);

  const index = store.cases.findIndex((item) => item.id === req.params.id);

  if (index === -1) {
    res.status(404).json({ message: "Case not found" });
    return;
  }

  if (Number(store.cases[index].assignedVolunteerId) !== volunteerId) {
    res.status(403).json({ message: "This case is not assigned to the current volunteer." });
    return;
  }

  store.cases[index].status = "In Progress";
  await writeStore(store);

  res.json(toCaseView(store.cases[index]));
});

app.patch("/api/cases/:id/notes", async (req, res) => {
  const store = await readStore();
  const payload = req.body ?? {};
  const volunteerId = Number(payload.volunteerId);

  const index = store.cases.findIndex((item) => item.id === req.params.id);

  if (index === -1) {
    res.status(404).json({ message: "Case not found" });
    return;
  }

  if (Number(store.cases[index].assignedVolunteerId) !== volunteerId) {
    res.status(403).json({ message: "This case is not assigned to the current volunteer." });
    return;
  }

  store.cases[index].notes = String(payload.notes || "").trim();
  await writeStore(store);

  res.json(toCaseView(store.cases[index]));
});

app.patch("/api/cases/:id/resolve", async (req, res) => {
  const store = await readStore();
  const payload = req.body ?? {};
  const volunteerId = Number(payload.volunteerId);

  const index = store.cases.findIndex((item) => item.id === req.params.id);

  if (index === -1) {
    res.status(404).json({ message: "Case not found" });
    return;
  }

  if (Number(store.cases[index].assignedVolunteerId) !== volunteerId) {
    res.status(403).json({ message: "This case is not assigned to the current volunteer." });
    return;
  }

  store.cases[index].status = "Resolved";
  store.cases[index].resolvedAt = new Date().toISOString();
  await writeStore(store);

  res.json(toCaseView(store.cases[index]));
});

app.listen(PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`SheRise API running on http://localhost:${PORT}`);
});
