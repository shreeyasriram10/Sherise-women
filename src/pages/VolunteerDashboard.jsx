import { useEffect, useMemo, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import Card from "../components/Card";
import {
  acceptCase,
  addCaseNotes,
  flagCaseSuspicious,
  getMyCases,
  getOpenCases,
  getResolvedCases,
  getSkippedCases,
  getVolunteer,
  markCaseInProgress,
  rejectCase,
  resolveCase
} from "../lib/volunteerApi";
import ConfidenceScoreBadge from "../components/ConfidenceScoreBadge";
import VolunteerStatusBadge, { normalizeVolunteerStatus } from "../components/VolunteerStatusBadge";

function getSessionVolunteer() {
  try {
    const raw = window.localStorage.getItem("sheriseVolunteerSession");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function getStoredVolunteerStatus() {
  try {
    return window.localStorage.getItem("volunteerStatus") || "";
  } catch {
    return "";
  }
}

function VolunteerDashboard() {
  const sessionVolunteer = getSessionVolunteer();
  const storedVolunteerStatus = normalizeVolunteerStatus(getStoredVolunteerStatus() || sessionVolunteer?.status);
  const isApproved = storedVolunteerStatus === "Approved";
  const [volunteer, setVolunteer] = useState(sessionVolunteer);
  const [openCases, setOpenCases] = useState([]);
  const [myCases, setMyCases] = useState([]);
  const [resolvedCases, setResolvedCases] = useState([]);
  const [skippedCases, setSkippedCases] = useState([]);
  const [issueFilter, setIssueFilter] = useState("All");
  const [priorityFilter, setPriorityFilter] = useState("All");
  const [confidenceFilter, setConfidenceFilter] = useState("All");
  const [locationFilter, setLocationFilter] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [noteDrafts, setNoteDrafts] = useState({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(Boolean(sessionVolunteer?.id && isApproved));

  const toUiConfidence = (tag) => {
    if (tag === "Likely Genuine") {
      return "Genuine";
    }

    if (tag === "Low Confidence") {
      return "Suspicious";
    }

    return tag;
  };

  const formatTime = (isoString) => {
    if (!isoString) {
      return "Time not available";
    }

    const parsed = new Date(isoString);
    if (Number.isNaN(parsed.getTime())) {
      return "Time not available";
    }

    return parsed.toLocaleString();
  };

  const issueOptions = useMemo(() => {
    const values = new Set(openCases.map((item) => item.issueType));
    return ["All", ...values];
  }, [openCases]);

  const confidenceOptions = useMemo(() => {
    const values = new Set(openCases.map((item) => toUiConfidence(item.confidenceTag)));
    return ["All", ...values];
  }, [openCases]);

  const locationOptions = useMemo(() => {
    const values = new Set(openCases.map((item) => item.location));
    return ["All", ...values];
  }, [openCases]);

  const urgentCases = useMemo(() => openCases.filter((item) => item.priority === "High"), [openCases]);

  const filteredOpenCases = useMemo(() => {
    return openCases.filter((item) => {
      const issueMatch = issueFilter === "All" || item.issueType === issueFilter;
      const priorityMatch = priorityFilter === "All" || item.priority === priorityFilter;
      const confidenceLabel = toUiConfidence(item.confidenceTag);
      const confidenceMatch = confidenceFilter === "All" || confidenceLabel === confidenceFilter;
      const locationMatch = locationFilter === "All" || item.location === locationFilter;
      const normalizedQuery = searchQuery.trim().toLowerCase();
      const searchMatch =
        !normalizedQuery ||
        item.id.toLowerCase().includes(normalizedQuery) ||
        item.issueType.toLowerCase().includes(normalizedQuery) ||
        item.description.toLowerCase().includes(normalizedQuery);

      return issueMatch && priorityMatch && confidenceMatch && locationMatch && searchMatch;
    });
  }, [openCases, issueFilter, priorityFilter, confidenceFilter, locationFilter, searchQuery]);

  const overviewStats = useMemo(
    () => ({
      newCases: openCases.filter((item) => item.isNew).length,
      myCases: myCases.length,
      urgentCases: urgentCases.length,
      resolvedCases: resolvedCases.length
    }),
    [openCases, myCases, urgentCases, resolvedCases]
  );

  const fetchData = async () => {
    if (!sessionVolunteer?.id) {
      return;
    }

    setLoading(true);
    setError("");

    try {
      const volunteerProfile = await getVolunteer(sessionVolunteer.id);

      setVolunteer(volunteerProfile);

      const [open, mine, resolved, skipped] = await Promise.all([
        getOpenCases(sessionVolunteer.id),
        getMyCases(sessionVolunteer.id),
        getResolvedCases(sessionVolunteer.id),
        getSkippedCases(sessionVolunteer.id)
      ]);

      setOpenCases(open);
      setMyCases(mine);
      setResolvedCases(resolved);
      setSkippedCases(skipped);
    } catch (err) {
      setError(err.message || "Could not load dashboard data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!sessionVolunteer?.id || !isApproved) {
      setLoading(false);
      return;
    }

    fetchData();
  }, [sessionVolunteer?.id, isApproved]);

  if (!sessionVolunteer?.id) {
    return <Navigate to="/volunteer-register" replace />;
  }

  if (!isApproved) {
    return (
      <div className="space-y-4">
        <Card title="Verification Required" icon="🔒" description="Only verified volunteers can access this dashboard.">
          <div className="flex flex-wrap gap-2">
            <span className="rounded-full bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700">100% Anonymous</span>
            <span className="rounded-full bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700">End-to-End Encrypted</span>
            <span className="rounded-full bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700">Identity Protected</span>
          </div>
          <VolunteerStatusBadge status={storedVolunteerStatus} showVerifiedBadge />
          <p className="mt-3 rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-800">
            {storedVolunteerStatus === "Rejected"
              ? "Your application was not approved. Please contact support."
              : "Your account is under verification. Our team will review your details."}
          </p>
          <p className="mt-3 text-sm font-semibold text-slate-700">
            Access restricted: Only verified volunteers allowed.
          </p>
          <Link
            to="/volunteer-register"
            className="mt-3 inline-flex rounded-full bg-sherise-berry px-4 py-2 text-sm font-semibold text-white"
          >
            Back to Registration
          </Link>
        </Card>
      </div>
    );
  }

  if (loading) {
    return (
      <Card title="Checking Access" icon="🔒" description="Verifying approved volunteer status before loading sensitive cases.">
        <div className="flex flex-wrap gap-2">
          <span className="rounded-full bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700">100% Anonymous</span>
          <span className="rounded-full bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700">End-to-End Encrypted</span>
          <span className="rounded-full bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700">Identity Protected</span>
        </div>
        <p className="rounded-xl bg-slate-50 p-3 text-sm font-semibold text-slate-700">
          Access restricted: Only verified volunteers allowed.
        </p>
      </Card>
    );
  }

  const onAcceptCase = async (caseId) => {
    try {
      await acceptCase(caseId, sessionVolunteer.id);
      await fetchData();
    } catch (err) {
      setError(err.message || "Could not accept case.");
    }
  };

  const onRejectCase = async (caseId) => {
    try {
      await rejectCase(caseId, sessionVolunteer.id);
      await fetchData();
    } catch (err) {
      setError(err.message || "Could not reject case.");
    }
  };

  const onResolveCase = async (caseId) => {
    try {
      await resolveCase(caseId, sessionVolunteer.id);
      await fetchData();
    } catch (err) {
      setError(err.message || "Could not resolve case.");
    }
  };

  const onMarkInProgress = async (caseId) => {
    try {
      await markCaseInProgress(caseId, sessionVolunteer.id);
      await fetchData();
    } catch (err) {
      setError(err.message || "Could not update case status.");
    }
  };

  const onFlagSuspicious = async (caseId) => {
    try {
      await flagCaseSuspicious(caseId, sessionVolunteer.id);
      await fetchData();
    } catch (err) {
      setError(err.message || "Could not flag case.");
    }
  };

  const onSaveNotes = async (caseId) => {
    try {
      await addCaseNotes(caseId, sessionVolunteer.id, noteDrafts[caseId] || "");
      await fetchData();
    } catch (err) {
      setError(err.message || "Could not save notes.");
    }
  };

  const confidencePillClass = (confidenceTag) => {
    const value = toUiConfidence(confidenceTag);

    if (value === "Genuine") {
      return "bg-emerald-100 text-emerald-800";
    }

    if (value === "Needs Review") {
      return "bg-amber-100 text-amber-800";
    }

    return "bg-rose-100 text-rose-800";
  };

  const priorityPillClass = (priority) => {
    if (priority === "High") {
      return "bg-rose-100 text-rose-800";
    }

    if (priority === "Medium") {
      return "bg-amber-100 text-amber-800";
    }

    return "bg-slate-100 text-slate-700";
  };

  return (
    <div className="space-y-6">
      <Card
        title="Volunteer Dashboard"
        icon="🧭"
        description="Only verified volunteers can see and respond to anonymous support cases."
      >
        <div className="mb-3 flex flex-wrap gap-2">
          <span className="rounded-full bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700">100% Anonymous</span>
          <span className="rounded-full bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700">End-to-End Encrypted</span>
          <span className="rounded-full bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700">Identity Protected</span>
        </div>
        <div className="flex flex-wrap items-center gap-2 rounded-xl bg-indigo-50 p-3 text-sm font-semibold text-indigo-800">
          <span>Signed in as:</span>
          <span>{volunteer?.fullName || sessionVolunteer.fullName}</span>
          <VolunteerStatusBadge status={volunteer?.status || storedVolunteerStatus || sessionVolunteer.status} showVerifiedBadge />
        </div>

        <p className="mt-3 rounded-xl bg-slate-50 p-3 text-sm font-semibold text-slate-700">
          Only verified volunteers are allowed to handle sensitive cases to ensure safety.
        </p>

        {error ? <p className="mt-3 rounded-lg bg-rose-50 p-3 text-sm font-semibold text-rose-700">{error}</p> : null}

        <div className="mt-4 grid gap-3 md:grid-cols-4">
          <div className="rounded-2xl border border-indigo-100 bg-gradient-to-br from-indigo-50 to-white p-4 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">New Cases</p>
            <p className="mt-1 text-2xl font-extrabold text-indigo-800">{overviewStats.newCases}</p>
          </div>
          <div className="rounded-2xl border border-emerald-100 bg-gradient-to-br from-emerald-50 to-white p-4 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">My Cases</p>
            <p className="mt-1 text-2xl font-extrabold text-emerald-800">{overviewStats.myCases}</p>
          </div>
          <div className="rounded-2xl border border-rose-100 bg-gradient-to-br from-rose-50 to-white p-4 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Urgent Cases</p>
            <p className="mt-1 text-2xl font-extrabold text-rose-800">{overviewStats.urgentCases}</p>
          </div>
          <div className="rounded-2xl border border-violet-100 bg-gradient-to-br from-violet-50 to-white p-4 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Resolved Cases</p>
            <p className="mt-1 text-2xl font-extrabold text-violet-800">{overviewStats.resolvedCases}</p>
          </div>
        </div>

        <label className="mt-4 block text-sm font-semibold text-slate-700">
          Search cases by Case ID or keywords
          <input
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-medium text-slate-700"
            placeholder="Search case id, issue type, or complaint details"
          />
        </label>

        <div className="mt-4 grid gap-3 rounded-xl bg-white/70 p-3 md:grid-cols-4">
          <label className="text-sm font-semibold text-slate-700">
            Filter by issue type
            <select
              value={issueFilter}
              onChange={(event) => setIssueFilter(event.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-medium text-slate-700"
            >
              {issueOptions.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>

          <label className="text-sm font-semibold text-slate-700">
            Filter by priority
            <select
              value={priorityFilter}
              onChange={(event) => setPriorityFilter(event.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-medium text-slate-700"
            >
              <option>All</option>
              <option>High</option>
              <option>Medium</option>
              <option>Low</option>
            </select>
          </label>

          <label className="text-sm font-semibold text-slate-700">
            Filter by confidence
            <select
              value={confidenceFilter}
              onChange={(event) => setConfidenceFilter(event.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-medium text-slate-700"
            >
              {confidenceOptions.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>

          <label className="text-sm font-semibold text-slate-700">
            Filter by location
            <select
              value={locationFilter}
              onChange={(event) => setLocationFilter(event.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-medium text-slate-700"
            >
              {locationOptions.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>
        </div>
      </Card>

      <Card title="Emergency Cases" icon="🚨" description="Urgent high-priority cases needing immediate volunteer action.">
        <div className="space-y-3">
          {urgentCases.map((item) => (
            <article
              key={item.id}
              className="rounded-2xl border border-rose-200 bg-gradient-to-r from-rose-50 to-red-50 p-4 shadow-sm"
            >
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-base font-bold text-rose-900">Case #{item.id.replace("C-", "")}</p>
                <span className="rounded-full bg-rose-200 px-2 py-0.5 text-xs font-semibold text-rose-800">High Priority</span>
                <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${confidencePillClass(item.confidenceTag)}`}>
                  {toUiConfidence(item.confidenceTag)}
                </span>
              </div>
              <p className="mt-1 text-sm text-rose-900">{item.description}</p>
              <p className="mt-1 text-xs font-semibold text-rose-700">Approx Location: {item.location}</p>
            </article>
          ))}
          {urgentCases.length === 0 ? (
            <p className="rounded-xl bg-rose-50 p-3 text-sm font-semibold text-rose-700">No urgent cases at this moment.</p>
          ) : null}
        </div>
      </Card>

      <Card title="Available Complaints" icon="📌" description="Anonymous case queue for verified volunteers.">
        {loading ? <p className="text-sm font-semibold text-slate-600">Loading cases...</p> : null}

        <div className="space-y-3">
          {filteredOpenCases.map((item) => (
            <article
              key={item.id}
              className="rounded-2xl border border-indigo-100 bg-white/90 p-4 shadow-sm transition hover:shadow-md"
            >
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-base font-bold text-slate-800">Case #{item.id.replace("C-", "")}</p>
                {item.isNew ? (
                  <span className="rounded-full bg-pink-100 px-2 py-0.5 text-xs font-bold text-pink-700">New Case</span>
                ) : null}
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">{item.issueType}</span>
                <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${priorityPillClass(item.priority)}`}>{item.priority}</span>
                <ConfidenceScoreBadge value={item.confidenceTag} />
              </div>

              <p className="mt-2 text-sm leading-relaxed text-slate-700">{item.description}</p>
              <p className="mt-1 text-xs font-semibold text-slate-500">Approx Location: {item.location}</p>
              <p className="mt-1 text-xs font-semibold text-slate-500">Reported Time: {formatTime(item.createdAt)}</p>

              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  onClick={() => onAcceptCase(item.id)}
                  className="rounded-full bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:brightness-110"
                >
                  Accept Case
                </button>
                <button
                  onClick={() => onRejectCase(item.id)}
                  className="rounded-full bg-rose-600 px-4 py-2 text-sm font-semibold text-white transition hover:brightness-110"
                >
                  Reject Case
                </button>
                <button
                  onClick={() => onFlagSuspicious(item.id)}
                  className="rounded-full bg-slate-700 px-4 py-2 text-sm font-semibold text-white transition hover:brightness-110"
                >
                  Flag as Suspicious
                </button>
              </div>
            </article>
          ))}

          {!loading && filteredOpenCases.length === 0 ? (
            <p className="rounded-xl bg-slate-50 p-3 text-sm font-semibold text-slate-600">No matching open complaints.</p>
          ) : null}
        </div>
      </Card>

      <Card title="My Cases" icon="✅" description="Cases you accepted and are currently handling.">
        <div className="space-y-3">
          {myCases.map((item) => (
            <article key={item.id} className="rounded-2xl border border-emerald-100 bg-emerald-50/70 p-4 shadow-sm">
              <p className="text-base font-bold text-slate-800">Case #{item.id.replace("C-", "")}</p>
              <p className="mt-1 text-sm font-semibold text-slate-700">Issue: {item.issueType}</p>
              <p className="mt-1 text-sm font-semibold text-slate-700">Status: {item.status}</p>
              <p className="mt-1 text-sm text-slate-700">{item.description}</p>
              <p className="mt-1 text-xs font-semibold text-slate-500">Approx Location: {item.location}</p>
              <p className="mt-1 text-xs font-semibold text-slate-500">Assigned Time: {formatTime(item.assignedAt)}</p>
              <p className="mt-1 text-xs font-semibold text-slate-500">AI Confidence Score: {toUiConfidence(item.confidenceTag)}</p>

              <label className="mt-3 block text-sm font-semibold text-slate-700">
                Add Notes
                <textarea
                  value={noteDrafts[item.id] ?? item.notes ?? ""}
                  onChange={(event) =>
                    setNoteDrafts((prev) => ({
                      ...prev,
                      [item.id]: event.target.value
                    }))
                  }
                  rows={2}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-medium text-slate-700"
                  placeholder="Case updates, risk factors, or follow-up details"
                />
              </label>

              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  onClick={() => console.log(`[Volunteer] Contact user for ${item.id}`)}
                  className="rounded-full bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:brightness-110"
                >
                  Contact User (Mock)
                </button>
                <button
                  onClick={() => onMarkInProgress(item.id)}
                  className="rounded-full bg-amber-600 px-4 py-2 text-sm font-semibold text-white transition hover:brightness-110"
                >
                  Mark as In Progress
                </button>
                <button
                  onClick={() => onSaveNotes(item.id)}
                  className="rounded-full bg-slate-700 px-4 py-2 text-sm font-semibold text-white transition hover:brightness-110"
                >
                  Save Notes
                </button>
                <button
                  onClick={() => onResolveCase(item.id)}
                  className="rounded-full bg-emerald-700 px-4 py-2 text-sm font-semibold text-white transition hover:brightness-110"
                >
                  Mark as Resolved
                </button>
              </div>
            </article>
          ))}

          {myCases.length === 0 ? (
            <p className="rounded-xl bg-slate-50 p-3 text-sm font-semibold text-slate-600">No active assigned cases yet.</p>
          ) : null}
        </div>
      </Card>

      <Card title="Resolved Cases" icon="🟣" description="Completed cases handled by you with anonymized records.">
        <div className="space-y-2">
          {resolvedCases.map((item) => (
            <div key={item.id} className="rounded-xl bg-violet-50 p-3 text-sm font-semibold text-violet-800">
              Case #{item.id.replace("C-", "")} • {item.issueType} • Resolved at {formatTime(item.resolvedAt)}
            </div>
          ))}
          {resolvedCases.length === 0 ? (
            <p className="rounded-xl bg-slate-50 p-3 text-sm font-semibold text-slate-600">No resolved cases yet.</p>
          ) : null}
        </div>
      </Card>

      <Card title="Skipped Cases" icon="⏭️" description="Cases you rejected move here and are hidden from your queue.">
        <div className="space-y-2">
          {skippedCases.map((item) => (
            <div key={item.id} className="rounded-xl bg-slate-50 p-3 text-sm font-semibold text-slate-700">
              Case #{item.id.replace("C-", "")} • {item.issueType} • {item.priority}
            </div>
          ))}
          {skippedCases.length === 0 ? (
            <p className="rounded-xl bg-slate-50 p-3 text-sm font-semibold text-slate-600">No skipped cases.</p>
          ) : null}
        </div>
      </Card>
    </div>
  );
}

export default VolunteerDashboard;
