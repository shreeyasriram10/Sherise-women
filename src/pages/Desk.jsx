import { useEffect, useState } from "react";
import { formatTime } from "../components/Chat";
import Notice from "../components/Notice";
import Tag from "../components/Tag";
import { useLanguage } from "../i18n";
import { api } from "../lib/api";
import { AUTHORITIES } from "../lib/categories";
import { getDeskKey, setDeskKey, setDeskName } from "../lib/session";
import VoiceInput from "../components/VoiceInput";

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
  const step = (body) => act(() => api.deskPost(`cases/${item.govCaseId}/action`, body));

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
              <VoiceInput value={resolutionNotes} onChange={(event) => setResolutionNotes(event.target.value)} required minLength={5} maxLength={1000} className="field" />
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

function VolunteerReview({ person, act, fail }) {
  const [note, setNote] = useState(person.reviewNote ?? "");
  const review = (body) => {
    const ends = person.status === "Approved" && (body.status || body.identityCheck === "Failed");
    if (ends && !window.confirm("This ends her access now. Her open requests go back to the waiting list. Continue?")) return;
    act(() => api.deskPost(`volunteers/${person.id}/review`, { note, ...body }));
  };
  const open = async (id) => {
    // Opened first, so the browser does not treat it as an unwanted pop-up.
    const tab = window.open("", "_blank");
    try {
      const url = URL.createObjectURL(await api.deskDocument(id));
      if (tab) tab.location = url;
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (problem) { tab?.close(); fail(problem); }
  };
  const check = (kind, label, value) => {
    const file = person.documents.find((entry) => entry.kind === kind);
    const field = `${kind}Check`;
    return (
      <div className="rounded-2xl border border-plum-200 p-4">
        <p className="flex flex-wrap items-center gap-2"><span className="font-semibold text-plum-900">{label}</span><Tag tone={value === "Passed" ? "good" : value === "Failed" ? "urgent" : "wait"}>{value}</Tag></p>
        {file ? (
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => open(file.id)} className="btn-quiet">Open document</button>
            {value !== "Passed" ? <button type="button" onClick={() => review({ [field]: "Passed" })} className="btn-quiet">It is valid</button> : null}
            {value !== "Failed" ? <button type="button" onClick={() => review({ [field]: "Failed" })} className="btn-quiet">Not valid</button> : null}
          </div>
        ) : <p className="mt-1 text-ink-soft">Nothing uploaded yet.</p>}
      </div>
    );
  };
  return (
    <article className="panel">
      <div className="flex flex-wrap items-center gap-2"><h3 className="mr-1">{person.fullName}</h3><Tag>{person.role}</Tag><Tag tone={person.status === "Approved" ? "good" : "wait"}>{person.status}</Tag></div>
      <p className="mt-2 [overflow-wrap:anywhere]">{person.experience}</p>
      <p className="hint mt-2 [overflow-wrap:anywhere]">{[person.qualifications, person.organization, person.location, person.languages, person.availability, person.phone, person.email].filter(Boolean).join(" · ")}</p>
      <p className="hint">Can help with: {person.categories.join(", ")}</p>
      <div className="mt-4 grid gap-3 md:grid-cols-2">{check("identity", "Identity", person.identityCheck)}{person.licensed ? check("qualification", "Qualification", person.qualificationCheck) : null}</div>
      <label className="label mt-4">Note to the volunteer<VoiceInput value={note} onChange={(event) => setNote(event.target.value)} maxLength={300} className="field" /></label>
      <div className="mt-4 flex flex-wrap gap-3">
        {person.status !== "Approved" ? <button type="button" disabled={person.identityCheck !== "Passed"} onClick={() => review({ status: "Approved" })} className="btn-main">Approve</button> : null}
        {person.status === "Pending" ? <button type="button" onClick={() => review({ status: "Under review" })} className="btn-quiet">Start review</button> : null}
        {!["Rejected", "Suspended", "Approved"].includes(person.status) ? <button type="button" onClick={() => review({ status: "Rejected" })} className="btn-quiet">Reject</button> : null}
        {person.status === "Approved" ? <button type="button" onClick={() => review({ status: "Suspended" })} className="btn-alert">Suspend</button> : null}
      </div>
      {person.status !== "Approved" && person.identityCheck !== "Passed" ? <p className="hint mt-2">Check the identity document before approving.</p> : null}
    </article>
  );
}

function Incident({ entry, act }) {
  const [notes, setNotes] = useState(entry.notes);
  const save = (status) => act(() => api.deskPost(`incidents/${entry.id}`, { status, notes }));
  return (
    <article className="panel">
      <div className="flex flex-wrap items-center gap-2"><h3 className="mr-1">{entry.id}</h3><Tag tone={entry.status === "Closed" ? "good" : "urgent"}>{entry.status}</Tag><Tag>{entry.caseId}</Tag></div>
      <p className="mt-2 whitespace-pre-wrap [overflow-wrap:anywhere]">{entry.details}</p>
      <p className="hint mt-2">From a {entry.reporterRole} ({entry.reporter?.name ?? "account deleted"}), about {entry.reported ? `${entry.reported.name}, a ${entry.reported.role}` : "someone without an account"}, {formatTime(entry.at)}</p>
      <label className="label mt-4">Desk notes<VoiceInput as="textarea" value={notes} onChange={(event) => setNotes(event.target.value)} rows={2} maxLength={1000} className="field" /></label>
      <div className="mt-3 flex flex-wrap gap-3">
        <button type="button" onClick={() => save("Looking into it")} className="btn-quiet">Looking into it</button>
        <button type="button" onClick={() => save("Closed")} className="btn-quiet">Close report</button>
        {entry.reported ? <button type="button" onClick={() => window.confirm(entry.reported.suspended ? "Lift the suspension?" : "Suspend this account now?") && act(() => api.deskPost(`users/${entry.reported.id}/suspend`, { suspended: !entry.reported.suspended }))} className={entry.reported.suspended ? "btn-quiet" : "btn-alert"}>{entry.reported.suspended ? "Lift suspension" : "Suspend account"}</button> : null}
      </div>
    </article>
  );
}

function Announce({ act }) {
  const [text, setText] = useState("");
  const [audience, setAudience] = useState("everyone");
  return (
    <form className="panel grid gap-4 sm:grid-cols-[2fr_1fr_auto] sm:items-end" onSubmit={async (event) => { event.preventDefault(); if (window.confirm("Send this to everyone you chose?") && (await act(() => api.deskPost("announcements", { text, audience })))) setText(""); }}>
      <label className="label">Safety announcement<VoiceInput value={text} onChange={(event) => setText(event.target.value)} required minLength={5} maxLength={300} className="field" /></label>
      <label className="label">Who sees it<select value={audience} onChange={(event) => setAudience(event.target.value)} className="field"><option value="everyone">Everyone</option><option value="member">Members</option><option value="volunteer">Volunteers</option></select></label>
      <button type="submit" className="btn-main">Send</button>
    </form>
  );
}

function Desk() {
  const { errorText } = useLanguage();
  const [keyInput, setKeyInput] = useState("");
  const [name, setName] = useState("");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  const load = async (key, staff) => setData(await api.desk(key, staff));
  const fail = (problem) => {
    if (problem.status === 401) { setDeskKey(""); setData(null); }
    setError(problem.status ? problem.message : errorText(problem));
  };
  useEffect(() => { if (getDeskKey()) load().catch(fail); }, []);
  const act = async (action) => { setError(""); try { await action(); await load(); return true; } catch (problem) { fail(problem); return false; } };

  if (!data) {
    return (
      <form lang="en" className="panel mx-auto max-w-xl space-y-5" onSubmit={async (event) => { event.preventDefault(); setError(""); try { await load(keyInput, name); setDeskKey(keyInput); setDeskName(name); } catch (problem) { fail(problem); } }}>
        <h1>Support desk</h1>
        <p>For staff who review volunteers, reports and escalated cases.</p>
        <label className="label">Your name<span className="hint block">Written next to every decision you make.</span><VoiceInput value={name} onChange={(event) => setName(event.target.value)} required minLength={2} maxLength={60} className="field" /></label>
        <label className="label">Desk key<input type="password" value={keyInput} onChange={(event) => setKeyInput(event.target.value)} autoComplete="off" className="field" /></label>
        <Notice>{error}</Notice>
        <button type="submit" disabled={!keyInput} className="btn-main">Open the desk</button>
      </form>
    );
  }

  const pending = data.volunteers.filter((person) => ["Pending", "Under review"].includes(person.status));
  const reviewed = data.volunteers.filter((person) => !pending.includes(person));
  const reports = data.incidents.filter((entry) => entry.status !== "Closed");
  const section = (title, items, empty, extra) => <section className="space-y-4"><div className="flex flex-wrap items-center justify-between gap-3"><h2>{title}</h2>{extra}</div>{items.length ? items : <p className="text-ink-soft">{empty}</p>}</section>;

  return (
    <div className="space-y-12" lang="en">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div><h1>Support desk</h1><p className="mt-2 text-lg">Missed check-ins: {data.checkins.length}. Open reports: {reports.length}. Overdue cases: {data.cases.filter((item) => item.overdue).length}. Volunteers to review: {pending.length}. Requests waiting: {data.waiting}.</p></div>
        <div className="flex gap-2"><button type="button" onClick={() => act(async () => {})} className="btn-quiet">Refresh</button><button type="button" onClick={() => { setDeskKey(""); setData(null); setKeyInput(""); }} className="btn-quiet">Lock the desk</button></div>
      </div>
      <Notice>{error}</Notice>
      {section("Missed check-ins", data.checkins.map((entry) => (
        <article key={entry.id} className="panel !border-alert-600"><h3>{entry.username ?? "Account deleted"}</h3><p>Did not check in by {formatTime(entry.dueAt)}.{entry.note ? ` Her note: "${entry.note}"` : ""}</p><p className="mt-1">{entry.contact ? <>Trusted contact: {entry.contact.name}, <a className="link" href={`tel:${entry.contact.phone}`}>{entry.contact.phone}</a></> : "She has not shared a trusted contact."}</p><button type="button" onClick={() => act(() => api.deskPost(`checkins/${entry.id}/handled`))} className="btn-quiet mt-3">Followed up</button></article>
      )), "None.")}
      {section("Reports", data.incidents.map((entry) => <Incident key={entry.id + entry.status} entry={entry} act={act} />), "No reports.")}
      {section("Escalated cases", data.cases.map((item) => <DeskCase key={`${item.govCaseId}-${item.status}`} item={item} act={act} />), "Nothing has been escalated. Cases appear here only when a woman has agreed to share them.", data.cases.length ? <button type="button" onClick={() => download(data.cases)} className="btn-quiet">Download report</button> : null)}
      {section("Volunteers to review", pending.map((person) => <VolunteerReview key={person.id} person={person} act={act} fail={fail} />), "No applications are waiting.")}
      {section("Feedback to read", data.feedback.map((entry) => (
        <article key={entry.caseId} className="panel"><p><strong>{entry.rating} out of 5</strong> for {entry.volunteer?.name ?? "a volunteer"} ({entry.caseId}){entry.comment ? `: "${entry.comment}"` : ""}</p><div className="mt-3 flex flex-wrap gap-3"><button type="button" onClick={() => act(() => api.deskPost(`feedback/${entry.caseId}`, { status: "Published" }))} className="btn-main">Show to the volunteer</button><button type="button" onClick={() => act(() => api.deskPost(`feedback/${entry.caseId}`, { status: "Hidden" }))} className="btn-quiet">Hide</button></div></article>
      )), "No new feedback.")}
      <Announce act={act} />
      {reviewed.length ? section("Reviewed volunteers", reviewed.map((person) => <VolunteerReview key={person.id} person={person} act={act} fail={fail} />)) : null}
      {data.earlier.length ? section("Applications from the earlier website", data.earlier.map((one) => <article key={one.id} className="panel [overflow-wrap:anywhere]"><p className="font-semibold text-plum-900">{one.fullName}, {one.role}</p><p>{[one.phone, one.email, one.location, one.languages].filter(Boolean).join(", ")}</p><p className="hint">Please ask this person to apply again with an account.</p></article>)) : null}
      <details className="panel"><summary className="cursor-pointer font-semibold text-plum-900">What the desk has done</summary><ul className="mt-3 divide-y divide-plum-200">{data.audit.map((entry) => <li key={entry.id} className="py-2">{formatTime(entry.at)}, {entry.by}: {entry.action} ({entry.subject})</li>)}</ul></details>
    </div>
  );
}

export default Desk;
