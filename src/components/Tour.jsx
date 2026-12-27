import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { LANGUAGES, useLanguage } from "../i18n";
import { saveTourSeen } from "../lib/session";
import { speak, stopSpeaking } from "../lib/speech";
import Guide from "./Guide";

// Who speaks at each step, what she does, and the page it is about.
const STEPS = [
  ["asha", "wave"], ["asha", "explain"], ["asha", "explain", "/account"], ["asha", "pointRight", "/account?mode=register"],
  ["nila", "pointRight", "/get-help"], ["nila", "explain", "/volunteer"], ["nila", "listen"], ["nila", "explain"],
  ["devi", "pointRight", "/safety"], ["devi", "care", "/safety"], ["devi", "explain"], ["sara", "pointRight", "/resources"]
];

function Tour({ onClose, aloud = false }) {
  const { t, language, setLanguage } = useLanguage();
  const [step, setStep] = useState(0);
  const [narrate, setNarrate] = useState(aloud);
  const [talking, setTalking] = useState(false);
  const [noVoice, setNoVoice] = useState(false);
  const headingRef = useRef(null);
  const returnTo = useRef(document.activeElement);
  const [guide, action, link] = STEPS[step];
  const last = step === STEPS.length - 1;
  const text = t(`tour.${step + 1}.text`);

  const close = () => { stopSpeaking(); saveTourSeen(); onClose(); returnTo.current?.focus?.(); };
  const move = (by) => setStep((current) => Math.min(STEPS.length - 1, Math.max(0, current + by)));

  useEffect(() => { headingRef.current?.focus({ preventScroll: true }); }, [step]);
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "Escape") close();
      if (/^(INPUT|SELECT|TEXTAREA)$/.test(event.target.tagName)) return;
      if (event.key === "ArrowRight") move(1);
      if (event.key === "ArrowLeft") move(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => {
    stopSpeaking();
    setTalking(false);
    if (narrate) speak(`${t(`tour.${step + 1}.title`)}. ${text}`, language, { onStart: () => setTalking(true), onEnd: () => setTalking(false) }).then((spoken) => setNoVoice(!spoken));
    return stopSpeaking;
  }, [step, narrate, language]);

  return (
    <section role="dialog" aria-label={t("tour.name")} className="glass fixed inset-x-2 bottom-2 z-40 mx-auto max-w-3xl animate-sheet !bg-white/95 sm:bottom-6">
      <div className="flex items-end gap-1 sm:gap-4">
        <Guide key={guide} name={guide} view="half" action={action} talking={talking} className="h-32 w-24 shrink-0 self-end sm:h-64 sm:w-52" />
        <div className="min-w-0 flex-1 py-4 pr-4 sm:py-6 sm:pr-6">
          <div className="flex items-center justify-between gap-2">
            <p className="hint" aria-live="polite">{step + 1} / {STEPS.length}</p>
            <button type="button" onClick={close} className="link min-h-[44px] px-2">{last ? t("tour.finish") : t("tour.skip")}</button>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-plum-100" aria-hidden="true"><div className="h-full rounded-full bg-gradient-to-r from-plum-600 to-marigold-500 transition-all duration-500" style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} /></div>
          <h2 ref={headingRef} tabIndex={-1} className="mt-3 !text-xl focus:outline-none sm:!text-2xl">{t(`tour.${step + 1}.title`)}</h2>
          <p className="mt-1.5 leading-relaxed">{text}</p>
          {step === 1 ? (
            <div className="mt-3 flex flex-wrap gap-2">{LANGUAGES.map((item) => <button key={item.id} type="button" lang={item.id} aria-pressed={language === item.id} onClick={() => setLanguage(item.id)} className={language === item.id ? "btn-main !px-4" : "btn-quiet !px-4"}>{item.name}</button>)}</div>
          ) : link ? <Link to={link} onClick={close} className="link mt-2 inline-block py-1">{t("tour.open")}</Link> : null}
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-plum-200/70 px-4 py-3 sm:px-6">
        <label className="flex min-h-[44px] cursor-pointer items-center gap-2"><input type="checkbox" checked={narrate} onChange={(event) => setNarrate(event.target.checked)} className="h-5 w-5 accent-plum-700" />{t("tour.narrate")}</label>
        <div className="flex gap-2">
          {last ? <button type="button" onClick={() => setStep(0)} className="btn-quiet !px-5">{t("tour.replay")}</button> : <button type="button" onClick={() => move(-1)} disabled={!step} className="btn-quiet !px-5">{t("tour.back")}</button>}
          {last ? <button type="button" onClick={close} className="btn-main !px-5">{t("tour.finish")}</button> : <button type="button" onClick={() => move(1)} className="btn-main !px-6">{t("tour.next")}</button>}
        </div>
        {narrate && noVoice ? <p className="w-full text-sm font-semibold text-amber-800" role="status">{t("voice.novoice")}</p> : null}
      </div>
    </section>
  );
}
export default Tour;
