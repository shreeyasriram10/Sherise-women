import { useCallback, useEffect, useRef, useState } from "react";
import Guide from "../components/Guide";
import Icon from "../components/Icon";
import { SPOKEN, companionText } from "./text";
import { useCompanion } from "./CompanionContext";

const LOOK = { off: "attend", connecting: "attend", listening: "attend", thinking: "think", speaking: "converse" };

function Emergency({ t, kind, onHide }) {
  const numbers = kind === "crisis" ? [["14416", "mind"], ["112", "police"], ["181", "women"]] : [["112", "police"], ["181", "women"], ["14416", "mind"]];
  return (
    <section role="alert" className="rounded-2xl border-2 border-alert-600 bg-alert-50 p-3">
      <p className="font-semibold text-alert-700">{t(kind)}</p>
      <div className="mt-2 grid grid-cols-3 gap-2">
        {numbers.map(([number, who], index) => <a key={number} href={`tel:${number}`} aria-label={`${t("call")} ${number}, ${t(who)}`} className={`flex min-h-[56px] flex-col items-center justify-center rounded-xl px-1 text-center font-semibold leading-tight text-white ${index ? "bg-plum-800" : "bg-alert-600"}`}><span className="text-lg">{number}</span><span className="text-xs">{t(who)}</span></a>)}
      </div>
      <button type="button" onClick={onHide} className="mt-1 min-h-[44px] text-sm font-semibold text-alert-700 underline underline-offset-4">{t("hide")}</button>
    </section>
  );
}

/** A ring that moves with her voice, so she can see that she is being heard. */
function Hearing({ level, on }) {
  const ring = useRef(null);
  useEffect(() => {
    if (!on) { if (ring.current) ring.current.style.transform = "scaleX(0)"; return undefined; }
    let frame = 0;
    const draw = () => { if (ring.current) ring.current.style.transform = `scaleX(${Math.min(1, 0.04 + level() * 9)})`; frame = requestAnimationFrame(draw); };
    draw();
    return () => cancelAnimationFrame(frame);
  }, [on]);
  return <span className="block h-1.5 w-full overflow-hidden rounded-full bg-plum-100" aria-hidden="true"><span ref={ring} className="block h-full origin-left rounded-full bg-[#0b8a94]" style={{ transform: "scaleX(0)" }} /></span>;
}

function Companion() {
  const her = useCompanion();
  const { view, state, lines, spoken, problem, emergency, muted, mic } = her;
  const t = companionText(spoken);
  const [draft, setDraft] = useState("");
  const list = useRef(null);
  const heading = useRef(null);
  const live = state !== "off";
  const small = view === "small";
  const lips = useCallback(() => her.lips(), []);
  useEffect(() => { if (list.current && lines.length) list.current.scrollTop = list.current.scrollHeight; }, [lines, view]);
  useEffect(() => { if (view === "full") heading.current?.focus({ preventScroll: true }); }, [view]);
  if (!her.available || view === "closed") return null;

  const action = her.mood || (problem && problem !== "timeup" ? "unsure" : LOOK[state]);
  const status = state === "listening" ? (mic && !muted ? t("listening") : t("ready")) : live ? t(state) : t("title");
  const round = "inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full transition active:scale-95 disabled:opacity-40";
  const last = lines.at(-1);

  return (
    <section role="region" aria-label={t("title")} lang={spoken} data-noread onKeyDown={(event) => { if (event.key === "Escape") her.setView("small"); }}
      className={`fixed z-40 animate-sheet overflow-x-hidden overflow-y-auto border-2 border-plum-300 bg-white shadow-lift ${small ? "inset-x-2 bottom-[5.25rem] max-h-[calc(100dvh-10rem)] rounded-2xl sm:inset-x-auto sm:bottom-5 sm:right-5 sm:w-[23rem]" : "inset-x-2 bottom-[5.25rem] flex max-h-[min(38rem,calc(100dvh-10rem))] flex-col rounded-3xl sm:inset-x-auto sm:bottom-5 sm:right-5 sm:w-[25rem]"}`}>
      <div className={`flex items-center gap-2 bg-gradient-to-r from-[#fff1df] to-[#ffe4ee] ${small ? "p-1.5" : "px-3 pt-2"}`}>
        <Guide name="asha" view={small ? "face" : "half"} action={action} lips={lips} facing className={small ? "h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-white/60" : emergency ? "h-24 w-24 shrink-0" : "h-40 w-28 shrink-0 sm:h-48 sm:w-40"} />
        <div className="min-w-0 flex-1">
          <h2 ref={heading} tabIndex={-1} className={`focus:outline-none ${small ? "!text-base" : "!text-lg sm:!text-xl"}`} aria-live="polite">{status}</h2>
          {live ? <p className={`mt-0.5 flex items-center gap-1.5 text-sm font-semibold ${mic && !muted ? "text-alert-700" : "text-ink-soft"}`}><span className={`h-2.5 w-2.5 rounded-full ${mic && !muted ? "animate-pulse bg-alert-600" : "bg-plum-300"}`} aria-hidden="true" />{mic && !muted ? t("micOn") : t("micOff")}</p> : null}
          {live ? <div className="mt-1.5 pr-2"><Hearing level={her.level} on={mic && !muted} /></div> : null}
          {small && last && !emergency ? <p className="mt-1 line-clamp-2 text-sm leading-snug [overflow-wrap:anywhere]">{last.text}</p> : null}
        </div>
        <div className={`flex shrink-0 ${small ? "" : "flex-col self-start sm:flex-row"}`}>
          <button type="button" onClick={() => her.setView(small ? "full" : "small")} aria-label={small ? t("bigger") : t("smaller")} className={`${round} !h-11 !w-11 text-plum-800 hover:bg-white/70`}><Icon name={small ? "up" : "down"} /></button>
          <button type="button" onClick={her.close} aria-label={t("end")} className={`${round} !h-11 !w-11 text-plum-800 hover:bg-white/70`}><Icon name="close" /></button>
        </div>
      </div>

      {emergency ? <div className="p-2"><Emergency t={t} kind={emergency} onHide={her.hideEmergency} /></div> : null}
      {small ? null : (
        <div ref={list} tabIndex={0} role="group" aria-label={t("title")} className="min-h-[4.5rem] flex-1 space-y-3 overflow-y-auto p-3">
          {!live && !lines.length ? <p className="text-lg leading-relaxed">{t("hello")}</p> : null}
          {lines.length ? <ol className="space-y-2" aria-live="polite">{lines.map((line) => <li key={line.who + line.id} className={`flex ${line.who === "you" ? "justify-end" : ""}`}><p className={`max-w-[88%] rounded-2xl px-3.5 py-2 [overflow-wrap:anywhere] ${line.who === "you" ? "bg-plum-700 text-white" : "bg-[#d5f1ec]"}`}><span className="sr-only">{line.who === "you" ? t("you") : "Asha"}: </span>{line.text}</p></li>)}</ol> : null}
          {problem ? <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 font-semibold text-amber-800">{t(problem)}</p> : null}
          {!live ? <p className="hint">{t("privacy")}</p> : null}
        </div>
      )}
      {small && problem ? <p role="status" className="px-3 pb-2 text-sm font-semibold text-amber-800">{t(problem)}</p> : null}

      <div className={`border-t border-plum-200 ${small ? "p-1.5" : "space-y-2.5 p-3"}`}>
        {!live ? (
          <>
            {small ? null : <div role="group" aria-label={t("language")} className="flex flex-wrap gap-1.5">{SPOKEN.map(([id, name]) => <button key={id} type="button" lang={id} aria-pressed={spoken === id} onClick={() => her.choose(id)} className={`min-h-[44px] rounded-full border px-3.5 font-semibold ${spoken === id ? "border-plum-800 bg-plum-800 text-white" : "border-plum-300 text-plum-800"}`}>{name}</button>)}</div>}
            {problem === "resting" ? <button type="button" onClick={her.useSimple} className="btn w-full bg-[#4a3fa3] text-white hover:bg-[#372e80]"><Icon name="mic" />{t("simple")}</button> : null}
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => her.start(true)} className="btn min-w-0 flex-1 bg-[#0b6b73] !px-3 text-white hover:bg-[#084f55]"><Icon name="mic" />{problem ? t("again") : t("start")}</button>
              {small ? null : <button type="button" onClick={() => her.start(false)} className="btn-quiet !px-4">{t("type")}</button>}
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center justify-center gap-2">
              {mic ? <button type="button" onClick={her.toggleMute} aria-pressed={muted} aria-label={muted ? t("unmute") : t("mute")} className={`${round} ${muted ? "bg-plum-100 text-plum-800" : "bg-[#0b6b73] text-white"}`}><Icon name={muted ? "micoff" : "mic"} /></button>
                : <button type="button" onClick={her.useMic} aria-label={t("mic")} className={`${round} bg-plum-100 text-plum-800`}><Icon name="micoff" /></button>}
              <button type="button" onClick={her.quiet} disabled={state !== "speaking"} aria-label={t("quiet")} className={`${round} bg-marigold-300 text-plum-900`}><Icon name="stop" /></button>
              <button type="button" onClick={her.replay} disabled={!lines.some((line) => line.who === "asha")} aria-label={t("replay")} className={`${round} bg-plum-100 text-plum-800`}><Icon name="again" /></button>
              <button type="button" onClick={() => her.end()} className="btn-alert !px-5">{t("end")}</button>
            </div>
            {small && (mic || emergency) ? null : (
              <>
                <form className={`flex gap-2 ${small ? "mt-1.5" : ""}`} onSubmit={(event) => { event.preventDefault(); if (!draft.trim()) return; her.say(draft.trim()); setDraft(""); }}>
                  <label className="min-w-0 flex-1"><span className="sr-only">{t("write")}</span><input value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={500} autoComplete="off" placeholder={t("write")} className="field !mt-0" /></label>
                  <button type="submit" disabled={!draft.trim()} className="btn-main !px-4">{t("send")}</button>
                </form>
                {small ? null : <div role="group" aria-label={t("language")} className="flex flex-wrap gap-1">{SPOKEN.map(([id, name]) => <button key={id} type="button" lang={id} aria-pressed={spoken === id} onClick={() => her.choose(id)} className={`min-h-[44px] rounded-full px-3 text-sm font-semibold ${spoken === id ? "bg-plum-100 text-plum-900" : "text-plum-700 hover:bg-plum-50"}`}>{name}</button>)}</div>}
              </>
            )}
          </>
        )}
      </div>
    </section>
  );
}
export default Companion;
