import { useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import Appointments, { longTime } from "../components/Appointments";
import Chat, { formatTime } from "../components/Chat";
import Banner from "../components/Banner";
import Guide from "../components/Guide";
import Notice from "../components/Notice";
import ReportBlock from "../components/ReportBlock";
import { SafetyTools } from "../components/SafetyTools";
import Tabs, { useTab } from "../components/Tabs";
import Tag from "../components/Tag";
import Updates from "../components/Updates";
import { useLanguage } from "../i18n";
import { useAccount, usePolling } from "../lib/account";
import { api } from "../lib/api";
import VoiceInput from "../components/VoiceInput";

const upcoming = (requests) => requests.flatMap((item) => item.appointments.filter((entry) => entry.status !== "Cancelled" && Date.parse(entry.at) > Date.now()).map((entry) => ({ ...entry, caseId: item.id }))).sort((a, b) => Date.parse(a.at) - Date.parse(b.at));

function Journey({ item }) {
  const { t } = useLanguage();
  const at = { Open: 1, Assigned: 2, "In Progress": 3, Resolved: 4 }[item.status];
  return (
    <ol className="grid grid-cols-2 gap-x-3 gap-y-3 sm:grid-cols-4 sm:gap-x-1.5" aria-label={t("dash.journey")}>
      {[1, 2, 3, 4].map((step) => (
        <li key={step} aria-current={step === at ? "step" : undefined}>
          <span className={`block h-2 rounded-full transition-colors duration-700 ${step <= at ? "bg-gradient-to-r from-plum-600 to-marigold-500" : "bg-plum-100"}`} />
          <span className={`mt-1.5 block text-sm leading-tight ${step <= at ? "font-semibold text-plum-900" : "text-ink-soft"}`}>{t(`journey.${step}`)}</span>
        </li>
      ))}
    </ol>
  );
}

function Feedback({ item, reload }) {
  const { t, errorText } = useLanguage();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  if (item.feedback) return <Notice tone="good">{t("feedback.thanks")}</Notice>;
  return (
    <form className="space-y-4" onSubmit={async (event) => { event.preventDefault(); try { await api.myRequestAction(item.id, "feedback", { rating, comment }); reload(); } catch (problem) { setError(errorText(problem)); } }}>
      <fieldset>
        <legend className="label">{t("feedback.ask")}</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {[1, 2, 3, 4, 5].map((value) => (
            <label key={value} className={`flex min-h-[48px] cursor-pointer items-center rounded-full border px-4 font-semibold transition focus-within:outline focus-within:outline-[3px] focus-within:outline-plum-600 ${rating === value ? "border-plum-700 bg-plum-700 text-white" : "border-plum-300 bg-white text-plum-800"}`}>
              <input type="radio" name="rating" value={value} checked={rating === value} onChange={() => setRating(value)} className="sr-only" />{t(`feedback.${value}`)}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="label">{t("feedback.comment")}<span className="hint block">{t("feedback.private")}</span><VoiceInput as="textarea" value={comment} onChange={(event) => setComment(event.target.value)} rows={3} maxLength={500} className="field" /></label>
      <Notice>{error}</Notice>
      <button type="submit" disabled={!rating} className="btn-main">{t("feedback.send")}</button>
    </form>
  );
}

function RequestDetail({ item, reload, back, justSent }) {
  const { user } = useAccount();
  const { t, errorText } = useLanguage();
  const { loadNotifications } = useAccount();
  const [error, setError] = useState("");
  const [confirming, setConfirming] = useState(false);
  const closed = item.status === "Resolved";
  // Opening the conversation, or being in it when a message arrives, marks it as read.
  usePolling(() => { if (item.unread) api.caseAction(item.id, "read").then(() => { reload(); loadNotifications(); }).catch(() => {}); }, 3);
  const run = async (action) => { setError(""); try { await action(); await reload(); } catch (problem) { setError(errorText(problem)); } };

  return (
    <div className="space-y-6">
      <button type="button" onClick={back} className="link min-h-[44px] py-2">{t("dash.back")}</button>
      {justSent ? <div className="glass flex flex-col-reverse items-center gap-2 px-5 pt-4 sm:flex-row sm:items-end sm:gap-4"><Guide name="devi" view="half" action="care" className="h-32 w-28 shrink-0" /><div className="w-full min-w-0 sm:pb-5"><h2 className="[overflow-wrap:anywhere]">{t("help.doneTitle")}</h2><p className="mt-1">{t("dash.sent")}</p></div></div> : null}
      <div className="panel space-y-5">
        <div className="flex flex-wrap items-center gap-2"><h2 className="mr-1">{item.id}</h2><Tag>{t(item.category)}</Tag>{item.urgent ? <Tag tone="urgent">{t("help.urgent")}</Tag> : null}</div>
        <Journey item={item} />
        <p className="max-w-[70ch] whitespace-pre-wrap [overflow-wrap:anywhere]">{item.description}</p>
      </div>
      <Notice>{error}</Notice>
      {closed && item.volunteer ? <section className="panel"><Feedback item={item} reload={reload} /></section> : null}
      <div className="grid items-start gap-6 lg:grid-cols-[1.5fr_1fr]">
        <section className="panel">
          <h2 className="mb-1">{t("track.chat")}</h2>
          {item.volunteer ? <p className="mb-4"><span className="font-semibold">{item.volunteer.name}</span>, {t(item.volunteer.role)}. {user?.demo ? t("login.demoNote") : item.volunteer.qualificationChecked ? t("dash.qualified") : t("dash.identityOnly")}</p> : null}
          <Chat me="requester" messages={item.messages} closed={closed} seenAt={item.readByOther}
            onSend={async (text) => { await api.caseAction(item.id, "messages", { text }); await reload(); }}
            labels={{ me: t("track.you"), other: item.volunteer?.name ?? t("track.volunteer"), empty: t("track.empty"), write: t("track.write"), send: t("track.send") }} />
        </section>
        <div className="space-y-6">
          {item.volunteer ? <section className="panel"><h2 className="mb-3">{t("appt.title")}</h2><Appointments item={item} me="requester" onChange={reload} readOnly={closed} /></section> : null}
          <section className="panel">
            <h2>{t("track.sharing")}</h2>
            <p className="mt-2">{item.escalation ? t("track.shared") : item.escalationConsent ? t("track.shareYes") : t("track.shareNo")}</p>
            {closed || item.escalation ? null : <button type="button" onClick={() => run(() => api.myRequestAction(item.id, "consent", { escalationConsent: !item.escalationConsent }))} className="btn-quiet mt-4">{item.escalationConsent ? t("track.stop") : t("track.allow")}</button>}
          </section>
          <section className="panel">
            <h2>{t("track.history")}</h2>
            <ol className="mt-3 space-y-3">{item.timeline.map((entry) => <li key={entry.at + entry.label} className="border-l-[3px] border-plum-300 pl-3"><p>{t(entry.label)}</p><p className="hint">{formatTime(entry.at)}</p></li>)}</ol>
          </section>
          {item.volunteer ? <section className="panel"><h2 className="mb-3">{t("report.title")}</h2><ReportBlock id={item.id} who="volunteer" onChange={reload} /></section> : null}
          {item.escalation ? null : confirming ? (
            <section className="panel" role="alertdialog" aria-label={t("track.delete")}>
              <p className="font-semibold">{t("track.deleteAsk")}</p>
              <div className="mt-4 flex flex-wrap gap-3"><button type="button" onClick={() => run(async () => { await api.myRequestAction(item.id, "delete"); back(); })} className="btn-alert">{t("track.deleteYes")}</button><button type="button" onClick={() => setConfirming(false)} className="btn-quiet">{t("track.keep")}</button></div>
            </section>
          ) : <button type="button" onClick={() => setConfirming(true)} className="link min-h-[44px]">{t("track.delete")}</button>}
        </div>
      </div>
    </div>
  );
}

function RequestList({ requests, open }) {
  const { t } = useLanguage();
  return (
    <ul className="grid gap-3 md:grid-cols-2">
      {requests.map((item) => (
        <li key={item.id}>
          <button type="button" onClick={() => open(item.id)} className="panel lift h-full w-full !p-5 text-left">
            <span className="flex flex-wrap items-center gap-2"><span className="font-semibold text-plum-900">{t(item.category)}</span>{item.unread ? <Tag tone="urgent">{t("dash.unread")}: {item.unread}</Tag> : null}</span>
            <span className="mt-1 line-clamp-2 [overflow-wrap:anywhere]">{item.description}</span>
            <span className="hint mt-2 block">{t(`status.${item.status}`)}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function Profile() {
  const { t, errorText } = useLanguage();
  const { user, setUser } = useAccount();
  const navigate = useNavigate();
  const [form, setForm] = useState({ displayName: user.displayName, location: user.location, alwaysAnonymous: user.alwaysAnonymous });
  const [message, setMessage] = useState(null);
  const [password, setPassword] = useState("");
  const [removing, setRemoving] = useState(false);

  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <form className="panel space-y-5" onSubmit={async (event) => { event.preventDefault(); try { setUser((await api.updateMe(form)).user); setMessage({ tone: "good", text: t("saved") }); } catch (problem) { setMessage({ tone: "error", text: errorText(problem) }); } }}>
        <h2>{t("dash.profile")}</h2>
        <p>{t("account.username")}: <strong>{user.username}</strong></p>
        <label className="label">{t("account.name")}<span className="hint block">{t("account.nameHint")}</span><VoiceInput value={form.displayName} onChange={(event) => setForm({ ...form, displayName: event.target.value })} required minLength={2} maxLength={60} className="field" /></label>
        <label className="label">{t("help.where")}<VoiceInput value={form.location} onChange={(event) => setForm({ ...form, location: event.target.value })} maxLength={80} className="field" /></label>
        <label className="flex cursor-pointer items-start gap-3"><input type="checkbox" checked={form.alwaysAnonymous} onChange={(event) => setForm({ ...form, alwaysAnonymous: event.target.checked })} className="mt-0.5 h-6 w-6 shrink-0 accent-plum-700" /><span><span className="label">{t("dash.alwaysAnonymous")}</span><span className="hint">{t("help.anonymousHint")}</span></span></label>
        {message ? <Notice tone={message.tone}>{message.text}</Notice> : null}
        <button type="submit" className="btn-main">{t("save")}</button>
      </form>
      <section className="panel space-y-4">
        <h2>{t("dash.privacy")}</h2>
        <ul className="list-disc space-y-2 pl-5">{[1, 2, 3].map((item) => <li key={item}>{t(`dash.privacy${item}`)}</li>)}</ul>
        {removing ? (
          <form className="space-y-3 border-t border-plum-200 pt-4" onSubmit={async (event) => { event.preventDefault(); try { await api.deleteMe(password); setUser(null); navigate("/"); } catch (problem) { setMessage({ tone: "error", text: errorText(problem) }); } }}>
            <p className="font-semibold">{t("dash.deleteAsk")}</p>
            <label className="label">{t("account.password")}<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} required autoComplete="current-password" className="field" /></label>
            {message?.tone === "error" ? <Notice>{message.text}</Notice> : null}
            <div className="flex flex-wrap gap-2"><button type="submit" className="btn-alert">{t("dash.deleteYes")}</button><button type="button" onClick={() => setRemoving(false)} className="btn-quiet">{t("cancel")}</button></div>
          </form>
        ) : <button type="button" onClick={() => setRemoving(true)} className="link min-h-[44px]">{t("dash.delete")}</button>}
      </section>
    </div>
  );
}

function Dashboard() {
  const { t, language, errorText } = useLanguage();
  const { user, unread, config, signOut } = useAccount();
  const [params] = useSearchParams();
  const { tab, open, go } = useTab(["home", "requests", "times", "updates", "safety", "profile"]);
  const [requests, setRequests] = useState(null);
  const [error, setError] = useState("");
  const member = user?.role === "member";
  const reload = async () => { try { setRequests(await api.myRequests()); setError(""); } catch (problem) { setError(errorText(problem)); } };
  usePolling(reload, config.pollSeconds, member);

  if (user === undefined) return <div className="skeleton h-72" role="status" aria-label={t("loading")} />;
  if (!user) return <Navigate to="/account" replace />;
  if (!member) return <Navigate to="/volunteer-dashboard" replace />;

  const list = requests ?? [];
  const times = upcoming(list);
  const newMessages = list.reduce((sum, item) => sum + item.unread, 0);
  const opened = open && list.find((item) => item.id === open);

  return (
    <div className="space-y-7">
      <Banner icon="person" colour="bg-gradient-to-r from-[#b4235a] to-[#6f2f5e]" title={`${t("dash.hello")} ${user.displayName}`} text={t("dash.firstText")}><button type="button" onClick={signOut} className="btn mt-4 bg-white text-plum-900 hover:bg-plum-100">{t("account.signout")}</button></Banner>
      <Tabs current={tab} onChange={(next) => go(next)} label={t("nav.dashboard")} tabs={[["home", t("nav.home")], ["requests", t("dash.requests"), newMessages], ["times", t("appt.title")], ["updates", t("nav.updates"), unread], ["safety", t("nav.safety")], ["profile", t("dash.profile")]]} />
      <Notice>{error}</Notice>
      {requests === null && !error ? <div className="skeleton h-60" role="status" aria-label={t("loading")} /> : null}

      <div key={tab + (opened ? opened.id : "")} className="animate-page">
        {tab === "home" && requests ? (
          <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
            <div className="space-y-6">
              <div className="glass grid items-end gap-2 px-6 pt-6 sm:grid-cols-[1.4fr_1fr]">
                <div className="pb-6"><h2>{list.length ? t("dash.continue") : t("dash.first")}</h2><p className="mt-2">{t("dash.firstText")}</p><Link to="/get-help" className="btn-main mt-5">{t("home.ask")}</Link></div>
                <Guide name="nila" view="half" action="wave" className="mx-auto h-52 w-44" />
              </div>
              {list.length ? <section><h2 className="mb-3">{t("dash.requests")}</h2><RequestList requests={list.slice(0, 4)} open={(id) => go("requests", id)} /></section> : null}
            </div>
            <div className="space-y-6">
              <section className="panel"><h2>{t("appt.next")}</h2>{times.length ? <p className="mt-2">{longTime(times[0].at, language)}, {t(`way.${times[0].way}`)}</p> : <p className="mt-2 text-ink-soft">{t("appt.none")}</p>}</section>
              <section className="panel"><h2>{t("nav.resources")}</h2><p className="mt-2">{t("home.resourcesText")}</p><Link to="/resources" className="link mt-2 inline-block py-2">{t("nav.resources")}</Link></section>
            </div>
          </div>
        ) : null}
        {tab === "requests" && requests ? (opened ? <RequestDetail key={opened.id} item={opened} reload={reload} back={() => go("requests")} justSent={params.get("sent") === "yes"} /> : (
          <div className="space-y-5"><div className="flex flex-wrap items-center justify-between gap-3"><h2>{t("dash.requests")}</h2><Link to="/get-help" className="btn-main">{t("home.ask")}</Link></div>{list.length ? <RequestList requests={list} open={(id) => go("requests", id)} /> : <p className="panel">{t("dash.none")}</p>}</div>
        )) : null}
        {tab === "times" && requests ? <div className="space-y-6">{list.some((item) => item.volunteer) ? list.filter((item) => item.volunteer).map((item) => <section key={item.id} className="panel"><h2 className="mb-3">{t(item.category)}, {item.volunteer.name}</h2><Appointments item={item} me="requester" onChange={reload} readOnly={item.status === "Resolved"} /></section>) : <p className="panel">{t("appt.needVolunteer")}</p>}</div> : null}
        {tab === "updates" ? <Updates /> : null}
        {tab === "safety" ? <SafetyTools /> : null}
        {tab === "profile" ? <Profile /> : null}
      </div>
    </div>
  );
}
export default Dashboard;
