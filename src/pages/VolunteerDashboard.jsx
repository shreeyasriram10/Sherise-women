import { useState } from "react";
import { Link, Navigate } from "react-router-dom";
import Appointments from "../components/Appointments";
import Chat, { formatTime } from "../components/Chat";
import Banner from "../components/Banner";
import Guide from "../components/Guide";
import Notice from "../components/Notice";
import ReportBlock from "../components/ReportBlock";
import Tabs, { useTab } from "../components/Tabs";
import Tag from "../components/Tag";
import Updates from "../components/Updates";
import { LANGUAGES, useLanguage } from "../i18n";
import { useAccount, usePolling } from "../lib/account";
import { api } from "../lib/api";
import { CATEGORIES, LICENSED_ROLES } from "../lib/categories";
import VoiceInput from "../components/VoiceInput";

const languageName = (id) => LANGUAGES.find((item) => item.id === id)?.name ?? id;
const STATUS_TEXT = {
  Pending: ["Waiting for our desk", "Upload your identity proof below if you have not. A person checks every application."],
  "Under review": ["Our desk is checking your application", "You will get an update here when there is a decision."],
  Approved: ["You are approved", ""],
  Rejected: ["Your application was not approved", "You can upload a clearer document, and our desk will look again."],
  Suspended: ["Your account is suspended", "You cannot see or answer requests. The support desk has the details."]
};

function Summary({ item }) {
  const { t } = useLanguage();
  return (
    <>
      <div className="flex flex-wrap items-center gap-2"><h3 className="mr-1">{item.id}</h3>{item.urgent ? <Tag tone="urgent">{t("Urgent")}</Tag> : null}<Tag>{t(item.category)}</Tag>{item.needsSecondLook ? <Tag tone="wait">{t("Needs a second look")}</Tag> : null}{item.unread ? <Tag tone="urgent">{item.unread} {t("new")}</Tag> : null}</div>
      <p className="mt-3 max-w-[70ch] whitespace-pre-wrap leading-relaxed [overflow-wrap:anywhere]">{item.description}</p>
      <p className="hint mt-2">{[item.memberName, item.location || t("Area not given"), `${t("Language:")} ${languageName(item.language)}`, `${t("Contact:")} ${item.contactWays.map((way) => t(`way.${way}`)).join(", ")}`, formatTime(item.createdAt)].filter(Boolean).join(" · ")}</p>
    </>
  );
}

const localInput = (value) => { if (!value) return ""; const date = new Date(value); return new Date(date - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };

function ActiveCase({ item, act, reload, alone }) {
  const { t } = useLanguage();
  const [notes, setNotes] = useState(item.notes);
  const [followUp, setFollowUp] = useState(localInput(item.followUpAt));
  const [reason, setReason] = useState("");
  const [saved, setSaved] = useState(false);
  const { loadNotifications } = useAccount();
  const markRead = () => { if (item.unread) api.caseAction(item.id, "read").then(() => { reload(); loadNotifications(); }).catch(() => {}); };

  return (
    <article className="panel" id={item.id}>
      <Summary item={item} />
      <div className="mt-6 grid gap-8 border-t border-plum-200 pt-6 lg:grid-cols-[1.4fr_1fr]">
        <div onFocus={markRead} onPointerEnter={markRead}>
          <Chat me="volunteer" assist={alone} messages={item.messages} seenAt={item.readByOther} onSend={async (text) => { await api.caseAction(item.id, "messages", { text }); await reload(); }}
            labels={{ me: t("You"), other: item.memberName || t("Requester"), empty: t("Start by asking if she is safe right now, and if it is safe to write to her here."), write: t("Write to her"), send: t("Send") }} />
        </div>
        <div className="space-y-7">
          <section><h4 className="label mb-2">{t("Appointments")}</h4>{item.hasAccount ? <Appointments item={item} me="volunteer" onChange={reload} /> : <p>{t("She has no account, so agree on a time in messages.")}</p>}</section>
          <form className="space-y-3" onSubmit={async (event) => { event.preventDefault(); setSaved(await act(() => api.saveNotes(item.id, { notes, followUpAt: followUp ? new Date(followUp).toISOString() : "" }))); }}>
            <label className="label">{t("Private notes")}<span className="hint block">{t("She cannot see these. The support desk can, if this is escalated.")}</span><VoiceInput as="textarea" value={notes} onChange={(event) => { setNotes(event.target.value); setSaved(false); }} rows={3} maxLength={2000} className="field" /></label>
            <label className="label">{t("Remind me to follow up")}<input type="datetime-local" value={followUp} onChange={(event) => { setFollowUp(event.target.value); setSaved(false); }} className="field" /></label>
            <button type="submit" className="btn-quiet">{saved ? t("Saved") : t("Save notes")}</button>
          </form>
          <section>
            <h4 className="label">{t("Share with the support desk")}</h4>
            {item.escalation ? <p className="mt-1">{item.escalation.id}: {t(item.escalation.status)}{item.escalation.authority ? `, ${item.escalation.authority}` : ""}</p>
              : item.escalationConsent ? (
                <form className="mt-1 space-y-3" onSubmit={(event) => { event.preventDefault(); act(() => api.caseAction(item.id, "escalate", { reason })); }}>
                  <label className="block">{t("Why does this need an authority?")}<VoiceInput value={reason} onChange={(event) => setReason(event.target.value)} required minLength={5} maxLength={500} className="field" /></label>
                  <button type="submit" className="btn-quiet">{t("Escalate")}</button>
                </form>
              ) : <p className="mt-1">{t("She has not agreed to this. You can ask her in a message. She can allow it from her own page.")}</p>}
          </section>
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={() => window.confirm(t("Close this request? She will not be able to write to you after this.")) && act(() => api.caseAction(item.id, "resolve"))} className="btn-main">{t("Mark as resolved")}</button>
            {item.escalation ? null : <button type="button" onClick={() => window.confirm(t("Hand this back so another volunteer can take it?")) && act(() => api.caseAction(item.id, "release"))} className="btn-quiet">{t("Hand back")}</button>}
          </div>
          <section><h4 className="label mb-2">{t("Something wrong?")}</h4><ReportBlock id={item.id} who="member" onChange={reload} /></section>
        </div>
      </div>
    </article>
  );
}

function Documents({ volunteer }) {
  const { setUser } = useAccount();
  const { t, errorText } = useLanguage();
  const [message, setMessage] = useState({});
  const upload = async (kind, input) => {
    const file = input.files[0];
    if (!file) return;
    const say = (tone, text) => setMessage({ [kind]: { tone, text } });
    if (file.size > 3 * 1024 * 1024) { input.value = ""; return say("error", t("That file is too large. The limit is 3 MB.")); }
    if (volunteer.status === "Approved" && kind === "identity" && !window.confirm(t("A new identity document needs a new check. You will not see requests until then. Continue?"))) { input.value = ""; return; }
    say("wait", t("Uploading…"));
    try { setUser((await api.uploadDocument(kind, file)).user); say("good", t("Received. A person at our desk will check it.")); } catch (problem) { say("error", errorText(problem)); }
    input.value = "";
  };
  return (
    <section className="panel space-y-5">
      <div><h2>{t("Your documents")}</h2><p className="mt-1">{t("Only the support desk can open these. PDF, JPG or PNG, up to 3 MB. Uploading does not verify you: a person has to check it.")}</p></div>
      {[["identity", t("Identity proof"), volunteer.identityCheck], ...(LICENSED_ROLES.includes(volunteer.role) ? [["qualification", `${t("Qualification proof")}: ${t(volunteer.role)}`, volunteer.qualificationCheck]] : [])].map(([kind, label, check]) => {
        const uploaded = volunteer.documents.find((file) => file.kind === kind);
        return (
          <div key={kind} className="rounded-2xl border border-plum-200 p-4">
            <p className="flex flex-wrap items-center gap-2"><span className="font-semibold text-plum-900">{label}</span><Tag tone={check === "Passed" ? "good" : check === "Failed" ? "urgent" : "wait"}>{check === "Passed" ? t("Checked") : check === "Failed" ? t("Not accepted") : uploaded ? t("Waiting for a check") : t("Not uploaded")}</Tag></p>
            {uploaded ? <p className="hint">{t("Uploaded")} {formatTime(uploaded.at)}</p> : null}
            <label className="label mt-2"><span className="sr-only">{label}</span><input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={(event) => upload(kind, event.target)} className="block w-full py-2 font-normal file:mr-3 file:min-h-[44px] file:cursor-pointer file:rounded-full file:border-0 file:bg-plum-100 file:px-5 file:font-semibold file:text-plum-800" /></label>
            {message[kind] ? <Notice tone={message[kind].tone}>{message[kind].text}</Notice> : null}
          </div>
        );
      })}
    </section>
  );
}

function Profile({ user }) {
  const { setUser } = useAccount();
  const { t, errorText } = useLanguage();
  const { volunteer } = user;
  const [form, setForm] = useState({ available: volunteer.available, categories: volunteer.categories, availability: volunteer.availability, intro: volunteer.intro });
  const [message, setMessage] = useState(null);
  const [password, setPassword] = useState("");
  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <form className="panel space-y-5" onSubmit={async (event) => { event.preventDefault(); try { setUser((await api.updateMe(form)).user); setMessage({ tone: "good", text: t("Saved") }); } catch (problem) { setMessage({ tone: "error", text: errorText(problem) }); } }}>
        <h2>{t("Your profile")}</h2>
        <p>{user.displayName}, {t(volunteer.role)}, {volunteer.location}</p>
        <label className="flex cursor-pointer items-center gap-3"><input type="checkbox" checked={form.available} onChange={(event) => setForm({ ...form, available: event.target.checked })} className="h-6 w-6 accent-plum-700" /><span className="label">{t("I am available for new requests")}</span></label>
        <fieldset><legend className="label">{t("I can help with")}</legend><div className="mt-1 grid sm:grid-cols-2">{CATEGORIES.map((name) => <label key={name} className="flex min-h-[44px] cursor-pointer items-center gap-3"><input type="checkbox" checked={form.categories.includes(name)} onChange={(event) => setForm({ ...form, categories: event.target.checked ? [...form.categories, name] : form.categories.filter((item) => item !== name) })} className="h-5 w-5 shrink-0 accent-plum-700" />{t(name)}</label>)}</div></fieldset>
        <label className="label">{t("When are you free?")}<VoiceInput value={form.availability} onChange={(event) => setForm({ ...form, availability: event.target.value })} required minLength={2} maxLength={120} className="field" /></label>
        <label className="label">{t("Short introduction")}<VoiceInput as="textarea" value={form.intro} onChange={(event) => setForm({ ...form, intro: event.target.value })} rows={2} required minLength={10} maxLength={300} className="field" /></label>
        {message ? <Notice tone={message.tone}>{message.text}</Notice> : null}
        <button type="submit" className="btn-main">{t("save")}</button>
      </form>
      <div className="space-y-6">
        <Documents volunteer={volunteer} />
        <details className="panel"><summary className="cursor-pointer font-semibold text-plum-900">{t("Delete my account")}</summary>
          <form className="mt-3 space-y-3" onSubmit={async (event) => { event.preventDefault(); try { await api.deleteMe(password); setUser(null); } catch (problem) { setMessage({ tone: "error", text: errorText(problem) }); } }}>
            <p>{t("This removes your profile and documents. Your open requests go back to the waiting list.")}</p>
            <label className="label">{t("Password")}<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} required autoComplete="current-password" className="field" /></label>
            <button type="submit" className="btn-alert">{t("Delete my account")}</button>
          </form>
        </details>
      </div>
    </div>
  );
}

function VolunteerDashboard() {
  const { t, errorText } = useLanguage();
  const { user, unread, config, signOut, setUser } = useAccount();
  const { tab, go } = useTab(["requests", "mine", "history", "updates", "profile"]);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [category, setCategory] = useState("");
  const [search, setSearch] = useState("");
  const isVolunteer = user?.role === "volunteer";
  const approved = isVolunteer && user.volunteer.status === "Approved";

  const reload = async () => {
    try {
      if (approved) setData(await api.cases());
      // While waiting, look for the desk's decision instead.
      else setUser((await api.me()).user);
      return true;
    } catch (problem) {
      if ([401, 403].includes(problem.status)) setUser((await api.me().catch(() => ({ user: null }))).user);
      else setError(errorText(problem));
      return false;
    }
  };
  usePolling(reload, config.pollSeconds, isVolunteer);
  const act = async (action) => {
    setError("");
    try { await action(); return await reload(); } catch (problem) { setError(errorText(problem)); await reload(); return false; }
  };

  if (user === undefined) return <div className="skeleton h-72" role="status" aria-label={t("loading")} />;
  if (!user) {
    return (
      <section className="panel mx-auto max-w-2xl space-y-4"><h1>{t("For approved volunteers")}</h1><p>{t("Requests are only shown to volunteers our support desk has approved.")}</p><div className="flex flex-wrap gap-3"><Link to="/account" className="btn-main">{t("account.signin")}</Link><Link to="/volunteer" className="btn-quiet">{t("Apply to volunteer")}</Link></div></section>
    );
  }
  if (!isVolunteer) return <Navigate to="/dashboard" replace />;

  const heading = <Banner icon="people" colour="bg-gradient-to-r from-[#0b6b73] to-[#1f5fa8]" title={`${t("dash.hello")} ${user.displayName}`} text={`${t("login.volunteer")}: ${t("login.volunteerText")}`}><button type="button" onClick={signOut} className="btn mt-4 bg-white text-plum-900 hover:bg-plum-100">{t("account.signout")}</button></Banner>;
  if (!approved) {
    const [title, text] = STATUS_TEXT[user.volunteer.status];
    return (
      <div className="space-y-6">
        {heading}
        <section className="glass grid items-end gap-2 px-6 pt-6 sm:grid-cols-[1.6fr_1fr]"><div className="pb-6"><Tag tone="wait">{t(user.volunteer.status)}</Tag><h2 className="mt-2">{t(title)}</h2><p className="mt-2">{text ? t(text) : ""}</p>{user.volunteer.reviewNote ? <p className="mt-3"><strong>{t("From the desk:")}</strong> {user.volunteer.reviewNote}</p> : null}</div><Guide name="nila" view="half" action="listen" className="mx-auto h-52 w-44" /></section>
        {user.volunteer.status === "Suspended" ? null : <Documents volunteer={user.volunteer} />}
        <Updates />
      </div>
    );
  }
  if (!data) return error ? <Notice>{error}</Notice> : <div className="skeleton h-72" role="status" aria-label={t("loading")} />;

  const query = search.trim().toLowerCase();
  const open = data.open.filter((item) => (!category || item.category === category) && (!query || `${item.id} ${item.description} ${item.location}`.toLowerCase().includes(query)));

  return (
    <div className="space-y-7">
      {heading}
      <Tabs current={tab} onChange={(next) => go(next)} label={t("nav.dashboard")} tabs={[["requests", t("Waiting"), data.open.length], ["mine", t("With me"), data.active.reduce((sum, item) => sum + item.unread, 0)], ["history", t("History")], ["updates", t("nav.updates"), unread], ["profile", t("Profile")]]} />
      <Notice>{error}</Notice>
      <div key={tab} className="animate-page">
        {tab === "requests" ? (
          <section className="space-y-4">
            <p className="text-lg">{t("With you:")} {data.active.length}. {t("Waiting:")} {data.open.length}. {t("Resolved:")} {data.resolved.length}.</p>
            {user.volunteer.available ? null : <Notice tone="wait">{t("You are marked as not available, so no new requests are shown. Change this in Profile.")}</Notice>}
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="label">{t("Search")}<input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t("Number, words or area")} className="field" /></label>
              <label className="label">{t("Type of help")}<select value={category} onChange={(event) => setCategory(event.target.value)} className="field"><option value="">{t("All I can help with")}</option>{user.volunteer.categories.map((item) => <option key={item} value={item}>{t(item)}</option>)}</select></label>
            </div>
            {open.map((item) => (
              <article key={item.id} className={`panel ${item.urgent ? "!border-alert-600" : ""}`}>
                <Summary item={item} />
                <div className="mt-4 flex flex-wrap gap-3">
                  <button type="button" onClick={() => act(() => api.caseAction(item.id, "accept")).then((done) => done && go("mine"))} className="btn-main">{t("Accept")}</button>
                  <button type="button" onClick={() => act(() => api.caseAction(item.id, "skip"))} className="btn-quiet">{t("Not for me")}</button>
                  {item.needsSecondLook ? null : <button type="button" onClick={() => act(() => api.caseAction(item.id, "second-look"))} className="btn-quiet">{t("Ask for a second look")}</button>}
                </div>
              </article>
            ))}
            {open.length ? null : <p className="panel">{data.open.length ? t("No requests match your search.") : t("No one is waiting for the kinds of help you chose.")}</p>}
          </section>
        ) : null}
        {tab === "mine" ? <section className="space-y-4">{data.active.map((item) => <ActiveCase key={item.id} item={item} alone={data.active.length === 1} act={act} reload={reload} />)}{data.active.length ? null : <p className="panel">{t("You have no active requests. Accept one from Waiting.")}</p>}</section> : null}
        {tab === "history" ? (
          <div className="space-y-10">
            <section><h2>{t("Resolved")}</h2><ul className="mt-3 divide-y divide-plum-200 border-y border-plum-200">{data.resolved.map((item) => <li key={item.id} className="py-3">{item.id}, {t(item.category)}, {formatTime(item.resolvedAt)}{item.feedback ? <span className="block">{t("Feedback:")} {item.feedback.rating} {t("out of 5")}{item.feedback.comment ? `. "${item.feedback.comment}"` : ""}</span> : null}</li>)}{data.resolved.length ? null : <li className="py-3 text-ink-soft">{t("Nothing yet.")}</li>}</ul></section>
            <section><h2>{t("Passed on")}</h2><ul className="mt-3 divide-y divide-plum-200 border-y border-plum-200">{data.skipped.map((item) => <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><span>{item.id}, {t(item.category)}</span><button type="button" onClick={() => act(() => api.caseAction(item.id, "skip", { undo: true }))} className="btn-quiet">{t("Show again")}</button></li>)}{data.skipped.length ? null : <li className="py-3 text-ink-soft">{t("Nothing yet.")}</li>}</ul></section>
          </div>
        ) : null}
        {tab === "updates" ? <Updates /> : null}
        {tab === "profile" ? <Profile user={user} /> : null}
      </div>
    </div>
  );
}
export default VolunteerDashboard;
