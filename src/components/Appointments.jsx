import { useState } from "react";
import { useLanguage } from "../i18n";
import { api } from "../lib/api";
import { CONTACT_WAYS } from "../lib/categories";
import Notice from "./Notice";
import Tag from "./Tag";

const TONE = { Proposed: "wait", Confirmed: "good", Cancelled: "plain" };
export const longTime = (value, language) => new Date(value).toLocaleString(language === "en" ? "en-IN" : `${language}-IN`, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

/** Times agreed between a member and her volunteer. "me" is whose screen this is. */
function Appointments({ item, me, onChange, readOnly = false }) {
  const { t, language, errorText } = useLanguage();
  const [at, setAt] = useState("");
  const [way, setWay] = useState("chat");
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);

  const run = async (action) => {
    setError("");
    try { await action(); await onChange(); return true; } catch (problem) { setError(errorText(problem)); return false; }
  };
  const propose = async (event) => {
    event.preventDefault();
    if (await run(() => api.caseAction(item.id, "appointments", { at: new Date(at).toISOString(), way }))) { setAt(""); setAdding(false); }
  };

  return (
    <div className="space-y-3">
      {item.appointments.length ? (
        <ul className="space-y-2">
          {item.appointments.map((entry) => (
            <li key={entry.id} className="rounded-2xl border border-plum-200 bg-white p-4">
              <p className="flex flex-wrap items-center gap-2"><span className="font-semibold">{longTime(entry.at, language)}</span><Tag tone={TONE[entry.status]}>{t(`appt.${entry.status}`)}</Tag></p>
              <p>{t(`way.${entry.way}`)}</p>
              {!readOnly && entry.status !== "Cancelled" && Date.parse(entry.at) > Date.now() ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  {entry.status === "Proposed" && entry.by !== me ? <button type="button" onClick={() => run(() => api.caseAction(item.id, `appointments/${entry.id}/confirm`))} className="btn-main">{t("appt.accept")}</button> : null}
                  <button type="button" onClick={() => run(() => api.caseAction(item.id, `appointments/${entry.id}/cancel`))} className="btn-quiet">{t("appt.cancel")}</button>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      ) : <p className="text-ink-soft">{t("appt.none")}</p>}
      <Notice>{error}</Notice>
      {readOnly ? null : adding ? (
        <form onSubmit={propose} className="space-y-3 rounded-2xl bg-plum-50 p-4">
          <label className="label">{t("appt.when")}<input type="datetime-local" required value={at} onChange={(event) => setAt(event.target.value)} className="field" /></label>
          <label className="label">{t("appt.how")}
            <select value={way} onChange={(event) => setWay(event.target.value)} className="field">{CONTACT_WAYS.map((name) => <option key={name} value={name}>{t(`way.${name}`)}</option>)}</select>
          </label>
          {way === "meet" ? <Notice tone="wait">{t("appt.meetSafe")}</Notice> : null}
          <div className="flex flex-wrap gap-2"><button type="submit" className="btn-main">{t("appt.send")}</button><button type="button" onClick={() => setAdding(false)} className="btn-quiet">{t("cancel")}</button></div>
        </form>
      ) : <button type="button" onClick={() => setAdding(true)} className="btn-quiet">{t("appt.add")}</button>}
    </div>
  );
}
export default Appointments;
