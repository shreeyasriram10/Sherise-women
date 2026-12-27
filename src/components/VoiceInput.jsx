import { useEffect, useRef, useState } from "react";
import { useLanguage } from "../i18n";
import { canListen, listen } from "../lib/speech";
import Icon from "./Icon";

/** A text box with a microphone beside it. Works in place of input or textarea, with the same props. */
function VoiceInput({ as: Tag = "input", className = "field", ...props }) {
  const { t, language } = useLanguage();
  const box = useRef(null);
  const stop = useRef(null);
  const [listening, setListening] = useState(false);
  const [problem, setProblem] = useState("");
  useEffect(() => () => stop.current?.(), []);

  const type = (heard) => {
    const element = box.current;
    if (!element) return;
    const old = element.value.trimEnd();
    const next = (old ? `${old} ${heard}` : heard).slice(0, props.maxLength ?? undefined);
    // Typing it the way a keyboard would, so the form's own onChange sees it.
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(element), "value").set.call(element, next);
    element.dispatchEvent(new Event("input", { bubbles: true }));
  };
  const toggle = (event) => {
    event.preventDefault();
    if (listening) { stop.current?.(); setListening(false); return; }
    if (!canListen) { setProblem("voice.unsupported"); return; }
    setProblem("");
    setListening(true);
    stop.current = listen(language, { onText: type, onError: setProblem, onEnd: () => setListening(false) });
  };

  return (
    <>
      <span className="mt-1 flex items-start gap-2">
        <Tag ref={box} {...props} className={`${className} !mt-0 min-w-0 flex-1`} />
        <button type="button" onClick={toggle} aria-pressed={listening} aria-label={t("voice.speak")} data-noread
          className={`mic ${listening ? "mic-on" : ""}`}><Icon name={listening ? "stop" : "mic"} /></button>
      </span>
      {listening ? <span className="mt-1 block text-sm font-semibold text-alert-700" role="status" data-noread>{t("voice.listening")}</span> : null}
      {problem ? <span className="mt-1 block text-sm font-semibold text-amber-800" role="alert">{t(problem)}</span> : null}
    </>
  );
}
export default VoiceInput;
