import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useLanguage } from "../i18n";
import { understand } from "../lib/commands";
import { setHandoff } from "../lib/session";
import { canListen, listen } from "../lib/speech";
import { useVoice } from "../lib/voice";
import { useCompanion } from "../companion/CompanionContext";
import { companionText } from "../companion/text";
import Icon from "./Icon";

const QUICK = [["/get-help", "nav.help", "hand", "bg-[#b4235a]"], ["/my-request", "nav.track", "mail", "bg-[#1f5fa8]"], ["/safety", "nav.safety", "shield", "bg-[#2b6e3f]"], ["/health", "tile.health", "heart", "bg-[#4a3fa3]"]];

function SpeakPanel({ onClose }) {
  const { t, language } = useLanguage();
  const navigate = useNavigate();
  const { turnOn, start, readText } = useVoice();
  const { pathname } = useLocation();
  const [said, setSaid] = useState("");
  const [urgent, setUrgent] = useState("");
  const [problem, setProblem] = useState("");
  const [listening, setListening] = useState(false);
  const stop = useRef(null);
  const heading = useRef(null);
  const back = useRef(document.activeElement);

  const close = () => { stop.current?.(); onClose(); back.current?.focus?.(); };
  const go = (to) => { stop.current?.(); onClose(); navigate(to); };
  const hear = (text) => {
    const meaning = understand(text);
    setSaid(text);
    setUrgent(meaning.urgent);
    if (meaning.urgent) { readText(t(`voice.r.${meaning.urgent}`)); return; }
    // She asked by voice, so the page she gets is read to her too.
    if (meaning.place) { if (meaning.place === pathname) { onClose(); start(); } else { turnOn(); go(meaning.place); } return; }
    readText(t("speak.unsure"));
  };
  const begin = () => {
    if (!canListen) { setProblem("voice.unsupported"); return; }
    setSaid(""); setUrgent(""); setProblem(""); setListening(true);
    stop.current = listen(language, { onText: hear, onError: setProblem, onEnd: () => setListening(false) });
  };
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    const timer = setTimeout(begin, 150);
    const onKey = (event) => { if (event.key === "Escape") close(); };
    window.addEventListener("keydown", onKey);
    return () => { clearTimeout(timer); window.removeEventListener("keydown", onKey); stop.current?.(); };
  }, []);

  return (
    <section role="dialog" aria-label={t("speak.title")} className="fixed inset-x-2 bottom-[5.500rem] z-40 mx-auto max-h-[calc(100dvh-7rem)] max-w-xl animate-sheet overflow-y-auto rounded-3xl border-2 border-plum-300 bg-white p-5 shadow-lift sm:bottom-24 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <h2 ref={heading} tabIndex={-1} className="!text-xl focus:outline-none">{t("speak.title")}</h2>
        <button type="button" onClick={close} className="link min-h-[44px] px-2">{t("speak.close")}</button>
      </div>
      {said ? null : <p className="mt-1">{t("speak.hint")}</p>}
      <button type="button" onClick={listening ? () => { stop.current?.(); setListening(false); } : begin} className={`btn mt-4 w-full !min-h-[60px] text-lg text-white ${listening ? "animate-pulse bg-alert-600" : "bg-[#0b6b73]"}`}>
        <Icon name={listening ? "stop" : "mic"} className="h-7 w-7" />{listening ? t("voice.listening") : t("speak.again")}
      </button>
      <div aria-live="polite">
        {problem ? <p className="mt-3 font-semibold text-amber-800">{t(problem)}</p> : null}
        {said ? <p className="mt-4 rounded-2xl bg-plum-50 p-4 [overflow-wrap:anywhere]"><span className="hint block">{t("speak.heard")}</span>{said}</p> : null}
        {said ? <p className="mt-3 font-semibold">{urgent ? t(`voice.r.${urgent}`) : t("speak.unsure")}</p> : null}
      </div>
      {said ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {urgent ? <a href="tel:112" className="btn-alert"><Icon name="phone" />{t("call")} 112</a> : null}
          {urgent ? <a href={urgent === "crisis" ? "tel:14416" : "tel:181"} className="btn-main"><Icon name="phone" />{t("call")} {urgent === "crisis" ? "14416" : "181"}</a> : null}
          <button type="button" onClick={() => { setHandoff({ description: said }); go("/get-help"); }} className="btn-quiet">{t("voice.toVolunteer")}</button>
        </div>
      ) : (
        <ul className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {QUICK.map(([to, key, icon, colour]) => <li key={to}><Link to={to} onClick={onClose} className={`flex h-full min-h-[56px] items-center justify-center gap-2 rounded-2xl p-2 text-center text-sm sm:flex-col sm:gap-1 font-semibold leading-tight text-white ${colour}`}><Icon name={icon} className="h-8 w-8" />{t(key)}</Link></li>)}
        </ul>
      )}
      <p className="hint mt-3 !text-[.8rem]">{t("speak.privacy")}</p>
    </section>
  );
}

/** Always at hand: hear this page, or say what you need. */
function VoiceDock({ hidden }) {
  const { t, language } = useLanguage();
  const companion = useCompanion();
  const talking = companion.view !== "closed";
  // When the AI cannot answer, the simple voice commands open in its place.
  useEffect(() => { if (companion.simple) setSpeaking(true); }, [companion.simple]);
  const { on, noVoice, start, stop, pageChanged } = useVoice();
  const { pathname, search } = useLocation();
  const [speaking, setSpeaking] = useState(false);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return undefined; }
    setSpeaking(false);
    return pageChanged();
  }, [pathname, search]);

  const item = "flex min-h-[60px] flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 text-center text-[.8rem] font-semibold leading-tight transition active:scale-95 sm:min-h-[52px] sm:flex-none sm:flex-row sm:gap-2 sm:px-5 sm:text-base";
  if (hidden) return null;
  return (
    <>
      {speaking ? <SpeakPanel onClose={() => setSpeaking(false)} /> : null}
      <div role="region" aria-label={t("listen.tools")} className="fixed inset-x-0 bottom-0 z-30 border-t border-plum-200 bg-white/95 p-1.5 pb-[max(.375rem,env(safe-area-inset-bottom))] shadow-[0_-12px_30px_-20px_rgba(53,21,48,.6)] sm:inset-x-auto sm:bottom-5 sm:left-5 sm:rounded-3xl sm:border">
        {noVoice ? <p role="status" className="mx-auto max-w-md px-3 py-2 text-sm font-semibold text-amber-800">{t("listen.novoice")}</p> : null}
        <div className="flex gap-1.5">
          <NavLink to="/" className={`${item} text-plum-800 hover:bg-plum-100 sm:hidden`}><Icon name="home" className="h-7 w-7" />{t("nav.home")}</NavLink>
          <button type="button" onClick={on ? stop : () => { companion.end(); start(); }} aria-pressed={on} className={`${item} text-white ${on ? "bg-alert-600" : "bg-[#0b6b73] hover:bg-[#084f55]"}`}><Icon name={on ? "stop" : "speaker"} className="h-7 w-7" />{on ? t("listen.stop") : t("listen.page")}</button>
          <button type="button" onClick={() => { if (!companion.available) setSpeaking(!speaking); else if (talking) companion.setView(companion.view === "full" ? "small" : "full"); else companion.open(); }} aria-expanded={speaking || talking} className={`${item} bg-[#4a3fa3] text-white hover:bg-[#372e80]`}><Icon name="mic" className="h-7 w-7" />{companion.available ? companionText(language)("open") : t("voice.speak")}</button>
          <NavLink to="/get-help" className={`${item} bg-[#b4235a] text-white sm:hidden`}><Icon name="hand" className="h-7 w-7" />{t("nav.help")}</NavLink>
        </div>
      </div>
    </>
  );
}
export default VoiceDock;
