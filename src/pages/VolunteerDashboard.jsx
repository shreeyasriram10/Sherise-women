import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Chat, { formatTime } from "../components/Chat";
import Notice from "../components/Notice";
import Tag from "../components/Tag";
import { LANGUAGES, useLanguage } from "../i18n";
import { api } from "../lib/api";
import { CATEGORIES } from "../lib/categories";
import { getVolunteerToken } from "../lib/session";

const REFRESH_MS = 20000;
const languageName = (id) => LANGUAGES.find((item) => item.id === id)?.name ?? id;

function Summary({ item }) {
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="mr-1">{item.id}</h3>
        {item.urgent ? <Tag tone="urgent">Urgent</Tag> : null}
        <Tag>{item.category}</Tag>
        {item.needsSecondLook ? <Tag tone="wait">Needs a second look</Tag> : null}
      </div>
      <p className="mt-3 max-w-[70ch] whitespace-pre-wrap leading-relaxed [overflow-wrap:anywhere]">{item.description}</p>
      <p className="hint mt-2">{[item.location || "Area not given", `writes in ${languageName(item.language)}`, formatTime(item.createdAt)].join(" · ")}</p>
    </>
  );
}

function ActiveCase({ item, act, refresh }) {
  const [notes, setNotes] = useState(item.notes);
  const [reason, setReason] = useState("");
  const [saved, setSaved] = useState(false);

  return (
    <article className="panel">
      <Summary item={item} />
      <div className="mt-6 grid gap-8 border-t border-plum-200 pt-6 lg:grid-cols-[1.4fr_1fr]">
        <Chat
          me="volunteer" messages={item.messages}
          onSend={async (text) => { await api.caseAction(item.id, "messages", { text }); await refresh(); }}
          labels={{ me: "You", other: "Requester", empty: "Start by asking if she is safe right now, and if it is safe to write to her here.", write: "Write to her", send: "Send" }}
        />
        <div className="space-y-7">
          <form className="space-y-3" onSubmit={async (event) => { event.preventDefault(); setSaved(await act(() => api.saveNotes(item.id, notes))); }}>
            <label className="label">Private notes
              <span className="hint block">She cannot see these. The support desk can, if this is escalated.</span>
              <textarea value={notes} onChange={(event) => { setNotes(event.target.value); setSaved(false); }} rows={3} maxLength={2000} className="field" />
            </label>
            <button type="submit" className="btn-quiet">{saved ? "Saved" : "Save notes"}</button>
          </form>

          <section>
            <h4 className="label">Share with the support desk</h4>
            {item.escalation ? (
              <p className="mt-1">{item.escalation.id}: {item.escalation.status}{item.escalation.authority ? `, ${item.escalation.authority}` : ""}</p>
            ) : item.escalationConsent ? (
              <form className="mt-1 space-y-3" onSubmit={(event) => { event.preventDefault(); act(() => api.caseAction(item.id, "escalate", { reason })); }}>
                <label className="block">Why does this need an authority?
                  <input value={reason} onChange={(event) => setReason(event.target.value)} required minLength={5} maxLength={500} className="field" />
                </label>
                <button type="submit" className="btn-quiet">Escalate</button>
              </form>
            ) : <p className="mt-1">She has not agreed to this. You can ask her in a message. She can allow it from her own page.</p>}
          </section>

          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={() => window.confirm("Close this request? She will not be able to write to you after this.") && act(() => api.caseAction(item.id, "resolve"))} className="btn-main">Mark as resolved</button>
            {item.escalation ? null : <button type="button" onClick={() => window.confirm("Hand this back so another volunteer can take it?") && act(() => api.caseAction(item.id, "release"))} className="btn-quiet">Hand back</button>}
          </div>
        </div>
      </div>
    </article>
  );
}

function VolunteerDashboard() {
  const { errorText } = useLanguage();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [blocked, setBlocked] = useState(!getVolunteerToken());
  const [category, setCategory] = useState("");
  const [search, setSearch] = useState("");

  const refresh = useCallback(async () => {
    try {
      setData(await api.cases());
      setBlocked(false);
      return true;
    } catch (problem) {
      if (problem.status === 401 || problem.status === 403) setBlocked(true);
      else setError(errorText(problem));
      return false;
    }
  }, []);

  useEffect(() => {
    if (!getVolunteerToken()) return undefined;
    refresh();
    const timer = setInterval(() => { if (!document.hidden) refresh(); }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [refresh]);

  const act = async (action) => {
    setError("");
    try {
      await action();
      return await refresh();
    } catch (problem) {
      setError(problem.status ? problem.message : errorText(problem));
      await refresh();
      return false;
    }
  };

  if (blocked) {
    return (
      <section className="panel mx-auto max-w-2xl space-y-4">
        <h1>For approved volunteers</h1>
        <p>Requests are only shown to volunteers our support desk has approved.</p>
        <Link to="/volunteer" className="btn-main">Apply or check my application</Link>
      </section>
    );
  }
  if (!data) return error ? <Notice>{error}</Notice> : <p>Loading requests…</p>;

  const query = search.trim().toLowerCase();
  const open = data.open.filter((item) =>
    (!category || item.category === category) && (!query || `${item.id} ${item.description} ${item.location}`.toLowerCase().includes(query)));

  return (
    <div className="space-y-12" lang="en">
      <div>
        <h1>Volunteer dashboard</h1>
        <p className="mt-2 text-lg">{data.active.length} with you, {data.open.length} waiting, {data.resolved.length} resolved</p>
        <div className="mt-4"><Notice>{error}</Notice></div>
      </div>

      <section className="space-y-4">
        <h2>With you</h2>
        {data.active.map((item) => <ActiveCase key={item.id} item={item} act={act} refresh={refresh} />)}
        {data.active.length ? null : <p className="text-ink-soft">You have no active requests. Accept one from the list below.</p>}
      </section>

      <section className="space-y-4">
        <h2>Waiting for a volunteer</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="label">Search<input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Number, words or area" className="field" /></label>
          <label className="label">Type of help
            <select value={category} onChange={(event) => setCategory(event.target.value)} className="field">
              <option value="">All</option>
              {CATEGORIES.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
        </div>
        {open.map((item) => (
          <article key={item.id} className={`panel ${item.urgent ? "!border-alert-600" : ""}`}>
            <Summary item={item} />
            <div className="mt-4 flex flex-wrap gap-3">
              <button type="button" onClick={() => act(() => api.caseAction(item.id, "accept"))} className="btn-main">Accept</button>
              <button type="button" onClick={() => act(() => api.caseAction(item.id, "skip"))} className="btn-quiet">Not for me</button>
              {item.needsSecondLook ? null : <button type="button" onClick={() => act(() => api.caseAction(item.id, "second-look"))} className="btn-quiet">Ask for a second look</button>}
            </div>
          </article>
        ))}
        {open.length ? null : <p className="text-ink-soft">{data.open.length ? "No requests match your search." : "No one is waiting right now."}</p>}
      </section>

      {data.skipped.length ? (
        <section>
          <h2>Passed on</h2>
          <ul className="mt-3 divide-y divide-plum-200 border-y border-plum-200">
            {data.skipped.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <span>{item.id}, {item.category}</span>
                <button type="button" onClick={() => act(() => api.caseAction(item.id, "skip", { undo: true }))} className="btn-quiet">Show again</button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {data.resolved.length ? (
        <section>
          <h2>Resolved</h2>
          <ul className="mt-3 divide-y divide-plum-200 border-y border-plum-200">
            {data.resolved.map((item) => <li key={item.id} className="py-3">{item.id}, {item.category}, {formatTime(item.resolvedAt)}</li>)}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

export default VolunteerDashboard;
