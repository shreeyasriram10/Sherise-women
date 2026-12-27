import { useEffect, useState } from "react";
import { useLanguage } from "../i18n";
import { api } from "../lib/api";
import Notice from "./Notice";
import VoiceInput from "./VoiceInput";

function Countdown({ dueAt }) {
  const [left, setLeft] = useState(() => Date.parse(dueAt) - Date.now());
  useEffect(() => { const timer = setInterval(() => setLeft(Date.parse(dueAt) - Date.now()), 1000); return () => clearInterval(timer); }, [dueAt]);
  const total = Math.max(0, Math.floor(left / 1000));
  const two = (value) => String(value).padStart(2, "0");
  return <p className="text-5xl font-semibold tabular-nums text-plum-800" role="timer">{Math.floor(total / 3600) ? `${Math.floor(total / 3600)}:` : ""}{two(Math.floor(total / 60) % 60)}:{two(total % 60)}</p>;
}

/** Check-in timer and trusted contact, for signed-in members. */
export function SafetyTools() {
  const { t, errorText } = useLanguage();
  const [data, setData] = useState(null);
  const [minutes, setMinutes] = useState("60");
  const [note, setNote] = useState("");
  const [contact, setContact] = useState({ name: "", phone: "", contactAgreed: false, shareWithDesk: false });
  const [error, setError] = useState({ where: "", text: "" });

  const load = () => api.safety().then(setData).catch((problem) => setError({ where: "timer", text: errorText(problem) }));
  useEffect(() => { load(); }, []);
  // When the time runs out while she is on this page, show it at once.
  useEffect(() => {
    if (data?.checkin?.status !== "Running") return undefined;
    const timer = setTimeout(load, Math.max(1000, Math.min(2 ** 31 - 1, Date.parse(data.checkin.dueAt) - Date.now() + 6000)));
    return () => clearTimeout(timer);
  }, [data]);
  const run = async (where, action) => { setError({ where: "", text: "" }); try { setData(await action()); return true; } catch (problem) { setError({ where, text: errorText(problem) }); return false; } };

  if (!data) return error.text ? <Notice>{error.text}</Notice> : <div className="skeleton h-60" role="status" aria-label={t("loading")} />;
  const status = data.checkin?.status;

  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <section className="panel space-y-4">
        <h2>{t("checkin.title")}</h2>
        <p>{t("checkin.text")}</p>
        <Notice tone="wait">{t("checkin.limits")}</Notice>
        {status === "Running" || status === "Missed" ? (
          <div className="space-y-4 rounded-2xl bg-plum-50 p-5">
            {status === "Running" ? <Countdown dueAt={data.checkin.dueAt} /> : <Notice>{t("checkin.missed")}</Notice>}
            <button type="button" onClick={() => run("timer", api.endCheckin)} className="btn-main w-full text-lg">{t("checkin.safe")}</button>
          </div>
        ) : (
          <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); run("timer", () => api.startCheckin({ minutes: Number(minutes), note })); }}>
            {status === "Safe" ? <Notice tone="good">{t("checkin.done")}</Notice> : null}
            <label className="label">{t("checkin.how")}<select value={minutes} onChange={(event) => setMinutes(event.target.value)} className="field">{[15, 30, 60, 120, 240, 480].map((value) => <option key={value} value={value}>{t(`checkin.${value}`)}</option>)}</select></label>
            <label className="label">{t("checkin.note")}<span className="hint block">{t("checkin.noteHint")}</span><VoiceInput value={note} onChange={(event) => setNote(event.target.value)} maxLength={200} className="field" /></label>
            <button type="submit" className="btn-main">{t("checkin.start")}</button>
          </form>
        )}
        {error.where === "timer" ? <Notice>{error.text}</Notice> : null}
      </section>

      <section className="panel space-y-4">
        <h2>{t("contact.title")}</h2>
        <p>{t("contact.text")}</p>
        {data.contact ? (
          <div className="space-y-3">
            <p className="text-lg"><strong>{data.contact.name}</strong>, {data.contact.phone}</p>
            <p>{data.contact.shareWithDesk ? t("contact.shared") : t("contact.notShared")}</p>
            <div className="flex flex-wrap gap-2">
              <a href={`tel:${data.contact.phone}`} className="btn-main">{t("call")}</a>
              <a href={`sms:${data.contact.phone}?body=${encodeURIComponent(t("contact.sms"))}`} className="btn-quiet">{t("contact.message")}</a>
              <button type="button" onClick={() => run("contact", () => api.saveContact({ remove: true }))} className="btn-quiet">{t("contact.remove")}</button>
            </div>
          </div>
        ) : (
          <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); run("contact", () => api.saveContact(contact)); }}>
            <label className="label">{t("contact.name")}<VoiceInput value={contact.name} onChange={(event) => setContact({ ...contact, name: event.target.value })} required minLength={2} maxLength={60} autoComplete="off" className="field" /></label>
            <label className="label">{t("contact.phone")}<input type="tel" value={contact.phone} onChange={(event) => setContact({ ...contact, phone: event.target.value })} required maxLength={20} autoComplete="off" className="field" /></label>
            {["contactAgreed", "shareWithDesk"].map((name) => <label key={name} className="flex cursor-pointer items-start gap-3"><input type="checkbox" checked={contact[name]} onChange={(event) => setContact({ ...contact, [name]: event.target.checked })} required={name === "contactAgreed"} className="mt-0.5 h-6 w-6 shrink-0 accent-plum-700" />{t(`contact.${name}`)}</label>)}
            <button type="submit" className="btn-main">{t("save")}</button>
          </form>
        )}
        {error.where === "contact" ? <Notice>{error.text}</Notice> : null}
      </section>
    </div>
  );
}
