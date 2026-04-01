import { useEffect, useMemo, useState } from "react";
import Card from "../components/Card";
import ConfidenceScoreBadge from "../components/ConfidenceScoreBadge";
import { getGovernmentCases, updateGovernmentCaseStatus } from "../lib/governmentApi";

const authorityOptions = ["Police", "Legal Aid", "Women Protection Cell", "NGO"];

const timelineOrder = [
  "Case Created",
  "Volunteer Assigned",
  "Escalated to Government",
  "Assigned to Authority",
  "Investigation Started",
  "Action Taken",
  "Case Closed"
];

const priorityRank = { High: 0, Medium: 1, Low: 2 };

function formatDateTime(value) {
  if (!value) return "-";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "-";
  return parsed.toLocaleString();
}

function minutesSince(value) {
  if (!value) return "-";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "-";
  const minutes = Math.max(0, Math.floor((Date.now() - parsed.getTime()) / 60000));
  return `${minutes} min`;
}

function sameDay(dateA, dateB) {
  return (
    dateA.getFullYear() === dateB.getFullYear() &&
    dateA.getMonth() === dateB.getMonth() &&
    dateA.getDate() === dateB.getDate()
  );
}

function priorityClass(priority) {
  if (priority === "High") return "bg-rose-100 text-rose-800";
  if (priority === "Medium") return "bg-amber-100 text-amber-800";
  return "bg-emerald-100 text-emerald-800";
}

function confidenceClass(confidence) {
  if (confidence === "Likely Genuine") return "bg-emerald-100 text-emerald-800";
  if (confidence === "Needs Review") return "bg-amber-100 text-amber-800";
  return "bg-rose-100 text-rose-800";
}

function statusClass(status) {
  if (status === "Escalated") return "bg-slate-100 text-slate-700";
  if (status === "Assigned") return "bg-indigo-100 text-indigo-700";
  if (status === "Under Investigation") return "bg-amber-100 text-amber-800";
  if (status === "Resolved") return "bg-emerald-100 text-emerald-800";
  return "bg-slate-200 text-slate-700";
}

function timelineData(caseItem) {
  const indexed = new Map((caseItem.timeline || []).map((entry) => [entry.label, entry.at]));

  return timelineOrder.map((label) => ({
    label,
    at: indexed.get(label) || null,
    done: indexed.has(label)
  }));
}

function buildCsv(rows) {
  const headers = [
    "Case ID",
    "Issue Type",
    "Priority",
    "Location",
    "Escalation Reason",
    "Status",
    "Time Reported",
    "Confidence",
    "Assigned Authority"
  ];

  const escaped = (value) => `"${String(value ?? "").replaceAll('"', '""')}"`;
  const lines = [headers.map(escaped).join(",")];

  rows.forEach((item) => {
    lines.push(
      [
        item.govCaseId,
        item.type,
        item.priority,
        item.location,
        item.escalationReason,
        item.status,
        formatDateTime(item.createdAt),
        item.confidence,
        item.assignedAuthority
      ]
        .map(escaped)
        .join(",")
    );
  });

  return lines.join("\n");
}

function downloadFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function Government() {
  const [cases, setCases] = useState([]);
  const [selectedCaseId, setSelectedCaseId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [emergencyMessage, setEmergencyMessage] = useState("Tap a button below for immediate help.");

  const [searchQuery, setSearchQuery] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [issueFilter, setIssueFilter] = useState("All");
  const [locationFilter, setLocationFilter] = useState("All");
  const [quickFilter, setQuickFilter] = useState("All Cases");

  const [authorityByCase, setAuthorityByCase] = useState({});
  const [resolutionNotesByCase, setResolutionNotesByCase] = useState({});

  const loadCases = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await getGovernmentCases({ source: "Volunteer" });
      setCases(data);
      setSelectedCaseId((prev) => prev || data[0]?.govCaseId || "");
    } catch (requestError) {
      setError(requestError.message || "Could not load escalated cases.");
      setCases([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCases();
  }, []);

  const issueOptions = useMemo(() => ["All", ...new Set(cases.map((item) => item.type))], [cases]);
  const locationOptions = useMemo(() => ["All", ...new Set(cases.map((item) => item.location))], [cases]);

  const filteredCases = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    const result = cases.filter((item) => {
      const quickMatch =
        quickFilter === "All Cases" ||
        (quickFilter === "Emergency" && item.priority === "High") ||
        (quickFilter === "Resolved" && (item.status === "Resolved" || item.status === "Closed"));

      const priorityMatch = priorityFilter === "All" || item.priority === priorityFilter;
      const statusMatch = statusFilter === "All" || item.status === statusFilter;
      const issueMatch = issueFilter === "All" || item.type === issueFilter;
      const locationMatch = locationFilter === "All" || item.location === locationFilter;
      const searchMatch =
        !query ||
        item.govCaseId.toLowerCase().includes(query) ||
        item.description.toLowerCase().includes(query) ||
        item.escalationReason.toLowerCase().includes(query);

      return quickMatch && priorityMatch && statusMatch && issueMatch && locationMatch && searchMatch;
    });

    return result.sort((a, b) => {
      const priorityDelta = (priorityRank[a.priority] ?? 99) - (priorityRank[b.priority] ?? 99);
      if (priorityDelta !== 0) return priorityDelta;
      return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
    });
  }, [cases, quickFilter, priorityFilter, statusFilter, issueFilter, locationFilter, searchQuery]);

  const emergencyCases = useMemo(() => filteredCases.filter((item) => item.priority === "High"), [filteredCases]);

  const selectedCase = filteredCases.find((item) => item.govCaseId === selectedCaseId) || filteredCases[0] || null;

  const summary = useMemo(() => {
    const today = new Date();

    const resolvedToday = cases.filter((item) => {
      if (!(item.status === "Resolved" || item.status === "Closed")) return false;

      const closeEntry = (item.timeline || []).find((event) => event.label === "Case Closed");
      if (!closeEntry?.at) return false;
      return sameDay(new Date(closeEntry.at), today);
    }).length;

    return {
      totalEscalated: cases.length,
      highPriority: cases.filter((item) => item.priority === "High").length,
      underInvestigation: cases.filter((item) => item.status === "Under Investigation").length,
      resolvedToday
    };
  }, [cases]);

  const runAction = async (item, action) => {
    if (action === "assign" && !authorityByCase[item.govCaseId]) {
      setError("Please select an authority before assigning.");
      return;
    }

    if (!window.confirm(`Confirm action: ${action.replace("-", " ")} for ${item.govCaseId}?`)) {
      return;
    }

    try {
      await updateGovernmentCaseStatus(item.govCaseId, {
        action,
        authority: authorityByCase[item.govCaseId] || "",
        resolutionNotes: resolutionNotesByCase[item.govCaseId] || ""
      });
      await loadCases();
    } catch (requestError) {
      setError(requestError.message || "Case update failed.");
    }
  };

  const exportJson = () => {
    const payload = JSON.stringify(filteredCases, null, 2);
    downloadFile("sherise-government-report.json", payload, "application/json");
  };

  const exportCsv = () => {
    const payload = buildCsv(filteredCases);
    downloadFile("sherise-government-report.csv", payload, "text/csv;charset=utf-8");
  };

  return (
    <div className="space-y-6">
      <Card
        title="Government Case Control Panel"
        icon="🏛️"
        description="Escalated cases requiring official intervention"
      >
        <p className="rounded-xl border border-slate-200 bg-white p-3 text-sm font-medium text-slate-700">
          All cases are anonymous and verified.
        </p>

        {error ? <p className="mt-3 rounded-xl bg-rose-50 p-3 text-sm font-semibold text-rose-700">{error}</p> : null}

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Total Escalated Cases</p>
            <p className="mt-1 text-2xl font-bold text-slate-800">{summary.totalEscalated}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">High Priority Cases</p>
            <p className="mt-1 text-2xl font-bold text-slate-800">{summary.highPriority}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Under Investigation</p>
            <p className="mt-1 text-2xl font-bold text-slate-800">{summary.underInvestigation}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Resolved Today</p>
            <p className="mt-1 text-2xl font-bold text-slate-800">{summary.resolvedToday}</p>
          </div>
        </div>
      </Card>

      <Card
        title="Emergency Help Section"
        icon="🚨"
        description="Quick help for urgent situations that need immediate support."
        className="relative overflow-hidden border-rose-200 bg-gradient-to-br from-rose-50 to-white"
      >
        <span className="absolute right-4 top-4 rounded-full bg-rose-600 px-3 py-1 text-xs font-bold uppercase tracking-wide text-white shadow-sm">
          Emergency
        </span>

        <div className="max-w-2xl space-y-3">
          <p className="text-sm font-semibold text-rose-800">Call Women Helpline</p>
          <div className="flex flex-wrap gap-3">
            <a
              href="tel:1091"
              className="rounded-full bg-rose-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-rose-700"
            >
              1091
            </a>
            <a
              href="tel:181"
              className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-rose-700 shadow-sm transition hover:bg-rose-100"
            >
              181
            </a>
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            <button
              onClick={() => setEmergencyMessage("Nearest police station (mock): Gandhi Nagar Police Station, 2.1 km away")}
              className="rounded-2xl border border-rose-200 bg-white p-4 text-left text-sm font-semibold text-slate-700 transition hover:bg-rose-50"
            >
              Show nearest police station (mock)
            </button>
            <button
              onClick={() => setEmergencyMessage("Nearest NGO (mock): Sakthi Support Centre, 3.4 km away")}
              className="rounded-2xl border border-rose-200 bg-white p-4 text-left text-sm font-semibold text-slate-700 transition hover:bg-rose-50"
            >
              Show nearest NGO (mock)
            </button>
            <button
              onClick={() => setEmergencyMessage("For immediate danger, call 1091 / 181 now and keep the user safe.")}
              className="rounded-2xl border border-rose-200 bg-white p-4 text-left text-sm font-semibold text-slate-700 transition hover:bg-rose-50"
            >
              Emergency guidance
            </button>
          </div>

          <p className="rounded-2xl border border-rose-200 bg-white p-3 text-sm font-semibold text-rose-800">
            {emergencyMessage}
          </p>
        </div>
      </Card>

      <Card title="Emergency Cases" icon="🚨" description="High priority escalations requiring immediate response.">
        <div className="space-y-2">
          {emergencyCases.slice(0, 5).map((item) => (
            <div key={item.govCaseId} className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm font-semibold text-rose-800">
              {item.govCaseId} • {item.type} • {item.location} • Response Required Within 24 Hours
            </div>
          ))}
          {!loading && emergencyCases.length === 0 ? (
            <p className="rounded-xl bg-slate-50 p-3 text-sm font-semibold text-slate-600">No emergency cases currently.</p>
          ) : null}
        </div>
      </Card>

      <Card title="Case Operations" icon="📋" description="Filter, review, and take action on escalated volunteer cases.">
        <div className="grid gap-3 md:grid-cols-6">
          <input
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Search by Case ID or keywords"
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 md:col-span-2"
          />

          <select
            value={priorityFilter}
            onChange={(event) => setPriorityFilter(event.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700"
          >
            <option>All</option>
            <option>High</option>
            <option>Medium</option>
            <option>Low</option>
          </select>

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700"
          >
            <option>All</option>
            <option>Escalated</option>
            <option>Assigned</option>
            <option>Under Investigation</option>
            <option>Resolved</option>
            <option>Closed</option>
          </select>

          <select
            value={issueFilter}
            onChange={(event) => setIssueFilter(event.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700"
          >
            {issueOptions.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>

          <select
            value={locationFilter}
            onChange={(event) => setLocationFilter(event.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700"
          >
            {locationOptions.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {[
            { label: "All Cases", value: "All Cases" },
            { label: "Emergency", value: "Emergency" },
            { label: "Resolved", value: "Resolved" }
          ].map((item) => (
            <button
              key={item.value}
              onClick={() => setQuickFilter(item.value)}
              className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                quickFilter === item.value ? "bg-slate-700 text-white" : "bg-white text-slate-700"
              }`}
            >
              {item.label}
            </button>
          ))}

          <button onClick={exportCsv} className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-slate-700">
            Download Report (CSV)
          </button>
          <button onClick={exportJson} className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-slate-700">
            Download Report (JSON)
          </button>
        </div>

        <div className="mt-5 grid gap-4 lg:grid-cols-3">
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white lg:col-span-2">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="px-3 py-3 text-left font-semibold text-slate-600">Case ID</th>
                    <th className="px-3 py-3 text-left font-semibold text-slate-600">Issue Type</th>
                    <th className="px-3 py-3 text-left font-semibold text-slate-600">Priority</th>
                    <th className="px-3 py-3 text-left font-semibold text-slate-600">Location</th>
                    <th className="px-3 py-3 text-left font-semibold text-slate-600">Escalation Reason</th>
                    <th className="px-3 py-3 text-left font-semibold text-slate-600">Status</th>
                    <th className="px-3 py-3 text-left font-semibold text-slate-600">Time</th>
                    <th className="px-3 py-3 text-left font-semibold text-slate-600">AI Confidence Score</th>
                    <th className="px-3 py-3 text-left font-semibold text-slate-600">Assigned Authority</th>
                    <th className="px-3 py-3 text-left font-semibold text-slate-600">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <tr>
                      <td colSpan={10} className="px-3 py-6 text-center text-slate-500">
                        Loading escalated cases...
                      </td>
                    </tr>
                  ) : null}

                  {!loading && filteredCases.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="px-3 py-6 text-center text-slate-500">
                        No escalated cases currently
                      </td>
                    </tr>
                  ) : null}

                  {filteredCases.map((item) => (
                    <tr
                      key={item.govCaseId}
                      className={`cursor-pointer transition hover:bg-slate-50 ${item.overdue ? "bg-rose-50/60" : ""}`}
                      onClick={() => setSelectedCaseId(item.govCaseId)}
                    >
                      <td className="px-3 py-3 font-semibold text-slate-800">{item.govCaseId}</td>
                      <td className="px-3 py-3 text-slate-700">{item.type}</td>
                      <td className="px-3 py-3">
                        <span className={`rounded-full px-2 py-1 text-xs font-semibold ${priorityClass(item.priority)}`}>
                          {item.priority}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-slate-700">{item.location}</td>
                      <td className="px-3 py-3 text-slate-700">{item.escalationReason}</td>
                      <td className="px-3 py-3">
                        <span className={`rounded-full px-2 py-1 text-xs font-semibold ${statusClass(item.status)}`}>
                          {item.status}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-slate-700">
                        <p>{formatDateTime(item.createdAt)}</p>
                        <p className={`text-xs ${item.overdue ? "font-semibold text-rose-700" : "text-slate-500"}`}>
                          Time since escalation: {minutesSince(item.createdAt)}
                        </p>
                      </td>
                      <td className="px-3 py-3">
                        <ConfidenceScoreBadge value={item.confidence} />
                      </td>
                      <td className="px-3 py-3 text-slate-700">{item.assignedAuthority}</td>
                      <td className="px-3 py-3">
                        <div className="flex min-w-[190px] flex-col gap-2">
                          <select
                            value={authorityByCase[item.govCaseId] || ""}
                            onChange={(event) =>
                              setAuthorityByCase((prev) => ({
                                ...prev,
                                [item.govCaseId]: event.target.value
                              }))
                            }
                            className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-700"
                          >
                            <option value="">Select authority</option>
                            {authorityOptions.map((authority) => (
                              <option key={authority}>{authority}</option>
                            ))}
                          </select>
                          <button
                            onClick={(event) => {
                              event.stopPropagation();
                              runAction(item, "assign");
                            }}
                            className="rounded-lg bg-indigo-600 px-2 py-1 text-xs font-semibold text-white"
                          >
                            Assign Case
                          </button>
                          <button
                            onClick={(event) => {
                              event.stopPropagation();
                              runAction(item, "under-investigation");
                            }}
                            className="rounded-lg bg-amber-600 px-2 py-1 text-xs font-semibold text-white"
                          >
                            Investigate
                          </button>
                          <button
                            onClick={(event) => {
                              event.stopPropagation();
                              runAction(item, "close");
                            }}
                            className="rounded-lg bg-slate-700 px-2 py-1 text-xs font-semibold text-white"
                          >
                            Close Case
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <aside className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-base font-bold text-slate-800">Case Details Panel</p>

            {!selectedCase ? (
              <p className="mt-3 text-sm text-slate-500">Select a case row to view details.</p>
            ) : (
              <div className="mt-3 space-y-3 text-sm text-slate-700">
                <div>
                  <p className="font-semibold text-slate-800">{selectedCase.govCaseId}</p>
                  <p>{selectedCase.type}</p>
                </div>

                <div className="rounded-lg bg-slate-50 p-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Full description</p>
                  <p className="mt-1">{selectedCase.description}</p>
                </div>

                <div className="rounded-lg bg-slate-50 p-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Volunteer notes</p>
                  <p className="mt-1">{selectedCase.volunteerNotes || "No volunteer notes available."}</p>
                </div>

                <div className="grid gap-1">
                  <p>
                    <span className="font-semibold">Priority:</span> {selectedCase.priority}
                  </p>
                  <p>
                    <span className="font-semibold">Status:</span> {selectedCase.status}
                  </p>
                  <p>
                    <span className="font-semibold">AI Confidence Score:</span> {selectedCase.confidence}
                  </p>
                  <p>
                    <span className="font-semibold">Response deadline:</span> {formatDateTime(selectedCase.deadlineAt)}
                  </p>
                  <p className={selectedCase.overdue ? "font-semibold text-rose-700" : "text-slate-700"}>
                    Time since escalation: {minutesSince(selectedCase.createdAt)}
                  </p>
                </div>

                <label className="block">
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Resolution notes</span>
                  <textarea
                    value={resolutionNotesByCase[selectedCase.govCaseId] ?? selectedCase.resolutionNotes ?? ""}
                    onChange={(event) =>
                      setResolutionNotesByCase((prev) => ({
                        ...prev,
                        [selectedCase.govCaseId]: event.target.value
                      }))
                    }
                    rows={3}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    placeholder="Add closure or action summary"
                  />
                </label>

                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Timeline</p>
                  <ul className="mt-2 space-y-2">
                    {timelineData(selectedCase).map((event) => (
                      <li key={event.label} className="flex items-start gap-2">
                        <span className={`mt-1 h-2.5 w-2.5 rounded-full ${event.done ? "bg-indigo-600" : "bg-slate-300"}`} />
                        <span>
                          <span className="font-medium text-slate-700">{event.label}</span>
                          <span className="block text-xs text-slate-500">{event.at ? formatDateTime(event.at) : "Pending"}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Activity log</p>
                  <ul className="mt-2 space-y-2">
                    {(selectedCase.activityLog || []).map((entry, index) => (
                      <li key={`${entry.action}-${index}`} className="rounded-lg bg-slate-50 p-2">
                        <p className="text-sm font-semibold text-slate-700">{entry.action}</p>
                        <p className="text-xs text-slate-500">{entry.details}</p>
                        <p className="text-xs text-slate-500">{formatDateTime(entry.at)}</p>
                      </li>
                    ))}
                    {(selectedCase.activityLog || []).length === 0 ? (
                      <li className="text-xs text-slate-500">No activity logged yet.</li>
                    ) : null}
                  </ul>
                </div>
              </div>
            )}
          </aside>
        </div>
      </Card>
    </div>
  );
}

export default Government;
