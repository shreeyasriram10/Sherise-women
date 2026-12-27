import { useEffect, useState } from "react";
import { formatTime } from "../components/Chat";
import Notice from "../components/Notice";
import Tag from "../components/Tag";
import { useLanguage } from "../i18n";
import { api } from "../lib/api";
import { getDeskKey, setDeskKey } from "../lib/session";

const AUTHORITIES = ["Police", "Legal Aid", "Women Protection Cell", "One Stop Centre"];
const REPORT_COLUMNS = [["Case", "govCaseId"], ["Type", "category"], ["Urgent", "urgent"], ["Area", "location"], ["Reason", "reason"], ["Status", "status"], ["Authority", "authority"], ["Escalated", "escalatedAt"], ["Due", "deadlineAt"]];

export function buildReport(cases) {
  const cell = (value) => {
    let text = String(value ?? "");
    // A leading = + - or @ would run as a formula in Excel or Sheets.
    if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
    return `"${text.replaceAll('"', '""')}"`;
  };
  return [REPORT_COLUMNS.map(([label]) => cell(label)), ...cases.map((item) => REPORT_COLUMNS.map(([, key]) => cell(item[key])))]
    .map((row) => row.join(",")).join("\r\n");
}

function download(cases) {
  // The marker at the start makes Excel read Tamil and Telugu correctly.
  const url = URL.createObjectURL(new Blob(["\ufeff" + buildReport(cases)], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "sherise-escalated-cases.csv";
  link.click();
  URL.revokeObjectURL(url);
}

function DeskCase({ item, act }) {
  const [authority, setAuthority] = useState(item.authority);
  const [resolutionNotes, setResolutionNotes] = useState(item.resolutionNotes);
  const step = (body) => act(() => api.deskAction(item.govCaseId, body));

  return (
    <article className={`panel ${item.overdue ? "!border-alert-600" : ""}`}>
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="mr-1">{item.govCaseId}</h3>
        {item.urgent ? <Tag tone="urgent">Urgent</Tag> : null}
        <Tag>{item.category}</Tag>
        <Tag tone={["Resolved", "Closed"].includes(item.status) ? "good" : "wait"}>{item.status}{item.authority ? `, ${item.authority}` : ""}</Tag>
      </div>
      <p className={`mt-2 ${item.overdue ? "font-semibold text-alert-700" : "text-ink-soft"}`}>{item.overdue ? "Overdue since" : "Respond by"} {formatTime(item.deadlineAt)}</p>
      <dl className="mt-4 grid gap-4 md:grid-cols-2">
        {[["Why it was escalated", item.reason], ["Her request", item.description], ["Area", item.location || "Not given"], ["Volunteer notes", item.volunteerNotes || "None"]].map(([label, value]) => (
          <div key={label}><dt className="label">{label}</dt><dd className="whitespace-pre-wrap [overflow-wrap:anywhere]">{value}</dd></div>
        ))}
      </dl>

      <div className="mt-5 flex flex-wrap items-end gap-3 border-t border-plum-200 pt-5">
        {["Escalated", "Assigned"].includes(item.status) ? (
          <>
            <label className="label">Authority
              <select value={authority} onChange={(event) => setAuthority(event.target.value)} className="field sm:w-64">
                <option value="">Choose one</option>
                {AUTHORITIES.map((name) => <option key={name}>{name}</option>)}
              </select>
            </label>
            <button type="button" disabled={!authority || authority === item.authority} onClick={() => step({ action: "assign", authority })} className="btn-main">Assign</button>
          </>
        ) : null}
        {item.status === "Assigned" ? <button type="button" onClick={() => step({ action: "investigate" })} className="btn-quiet">Investigation started</button> : null}
        {["Assigned", "Under Investigation"].includes(item.status) ? (
          <form className="flex w-full flex-wrap items-end gap-3" onSubmit={(event) => { event.preventDefault(); step({ action: "resolve", resolutionNotes }); }}>
            <label className="label min-w-[14rem] flex-1">What was done?
              <input value={resolutionNotes} onChange={(event) => setResolutionNotes(event.target.value)} required minLength={5} maxLength={1000} className="field" />
            </label>
            <button type="submit" className="btn-quiet">Mark as resolved</button>
          </form>
        ) : null}
        {["Resolved", "Closed"].includes(item.status) ? <p className="flex-1"><span className="font-semibold">What was done:</span> {item.resolutionNotes}</p> : null}
        {item.status === "Resolved" ? <button type="button" onClick={() => step({ action: "close" })} className="btn-quiet">Close case</button> : null}
      </div>

      <details className="mt-4">
        <summary className="link min-h-[44px] cursor-pointer py-2">History</summary>
        <ol className="space-y-1">{item.timeline.map((entry) => <li key={entry.at + entry.label}>{formatTime(entry.at)}: {entry.label}{entry.detail ? ` (${entry.detail})` : ""}</li>)}</ol>
      </details>
    </article>
  );
}

function VolunteerReview({ person, act }) {
  const review = (status) => {
    if (status === "Rejected" && person.status === "Approved" && !window.confirm("Remove approval? Her open requests will go back to the waiting list.")) return;
    act(() => api.reviewVolunteer(person.id, status));
  };
  return (
    <article className="panel">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="mr-1">{person.fullName}</h3>
        <Tag>{person.role}</Tag>
        <Tag tone={person.status === "Approved" ? "good" : "wait"}>{person.status}</Tag>
      </div>
      <p className="mt-2 [overflow-wrap:anywhere]">{person.experience}</p>
      <p className="hint mt-2 [overflow-wrap:anywhere]">{[person.organization, person.location, person.languages, person.phone, person.email].filter(Boolean).join(" · ")}</p>
      <div className="mt-4 flex flex-wrap gap-3">
        {person.status !== "Approved" ? <button type="button" onClick={() => review("Approved")} className="btn-main">Approve</button> : null}
        {person.status !== "Rejected" ? <button type="button" onClick={() => review("Rejected")} className="btn-quiet">{person.status === "Approved" ? "Remove approval" : "Reject"}</button> : null}
      </div>
    </article>
  );
}

function Desk() {
  const { errorText } = useLanguage();
  const [keyInput, setKeyInput] = useState("");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  const load = async (key = getDeskKey()) => {
    const [volunteers, cases] = await Promise.all([api.deskVolunteers(key), api.deskCases(key)]);
    setData({ volunteers, cases });
  };

  const fail = (problem) => {
    if (problem.status === 401) { setDeskKey(""); setData(null); }
    setError(problem.status ? problem.message : errorText(problem));
  };

  useEffect(() => { if (getDeskKey()) load().catch(fail); }, []);

  const act = async (action) => {
    setError("");
    try { await action(); await load(); } catch (problem) { fail(problem); }
  };

  if (!data) {
    return (
      <form className="panel mx-auto max-w-xl space-y-5" onSubmit={async (event) => {
        event.preventDefault();
        setError("");
        try { await load(keyInput); setDeskKey(keyInput); } catch (problem) { fail(problem); }
      }}>
        <h1>Support desk</h1>
        <p>For staff who review volunteers and follow up escalated cases.</p>
        <label className="label">Desk key<input type="password" value={keyInput} onChange={(event) => setKeyInput(event.target.value)} autoComplete="off" className="field" /></label>
        <Notice>{error}</Notice>
        <button type="submit" disabled={!keyInput} className="btn-main">Open the desk</button>
      </form>
    );
  }

  const pending = data.volunteers.filter((person) => person.status === "Pending");
  const reviewed = data.volunteers.filter((person) => person.status !== "Pending");
  const overdue = data.cases.filter((item) => item.overdue).length;

  return (
    <div className="space-y-12" lang="en">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1>Support desk</h1>
          <p className="mt-2 text-lg">{data.cases.length} escalated, {overdue} overdue, {pending.length} volunteers to review</p>
        </div>
        <button type="button" onClick={() => { setDeskKey(""); setData(null); setKeyInput(""); }} className="btn-quiet">Lock the desk</button>
      </div>
      <Notice>{error}</Notice>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2>Escalated cases</h2>
          {data.cases.length ? <button type="button" onClick={() => download(data.cases)} className="btn-quiet">Download report</button> : null}
        </div>
        {data.cases.map((item) => <DeskCase key={`${item.govCaseId}-${item.status}`} item={item} act={act} />)}
        {data.cases.length ? null : <p className="text-ink-soft">Nothing has been escalated. Cases appear here only when a woman has agreed to share them.</p>}
      </section>

      <section className="space-y-4">
        <h2>Volunteers to review</h2>
        {pending.map((person) => <VolunteerReview key={person.id} person={person} act={act} />)}
        {pending.length ? null : <p className="text-ink-soft">No applications are waiting.</p>}
      </section>

      {reviewed.length ? (
        <section className="space-y-4">
          <h2>Reviewed volunteers</h2>
          {reviewed.map((person) => <VolunteerReview key={person.id} person={person} act={act} />)}
        </section>
      ) : null}
    </div>
  );
}

export default Desk;
