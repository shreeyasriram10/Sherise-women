import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { LANGUAGES, translate, useLanguage } from "../i18n";
import { setHandoff } from "../lib/session";
import { detectLanguage, findSignal } from "../lib/signals";
import Notice from "./Notice";

const Recognition = typeof window === "undefined" ? null : window.SpeechRecognition || window.webkitSpeechRecognition;
const speechCode = (language) => LANGUAGES.find((item) => item.id === language).speech;
const GUIDES = ["period", "pregnancy", "mind"];

function VoiceSupport() {
  const { t, language, setLanguage } = useLanguage();
  const navigate = useNavigate();
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [listening, setListening] = useState(false);
  const [readAloud, setReadAloud] = useState(false);
  const [error, setError] = useState("");
  const recognitionRef = useRef(null);
  const listRef = useRef(null);
  const readAloudRef = useRef(readAloud);
  readAloudRef.current = readAloud;

  useEffect(() => () => {
    recognitionRef.current?.abort();
    window.speechSynthesis?.cancel();
  }, []);

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages]);

  const speak = (text, replyLanguage) => {
    const voice = window.speechSynthesis?.getVoices().find((item) => item.lang.toLowerCase().startsWith(replyLanguage));
    if (!voice) return setError(translate(language, "voice.novoice"));
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.rate = 0.95;
    window.speechSynthesis.speak(utterance);
  };

  const respond = (text) => {
    const said = text.trim();
    if (!said) return;
    const replyLanguage = detectLanguage(said, language);
    const signal = findSignal(said);
    const reply = translate(replyLanguage, `voice.r.${signal}`);
    setMessages((current) => [...current, { said, reply, signal, id: current.length }]);
    setError("");
    if (readAloudRef.current) speak(reply, replyLanguage);
  };

  const listen = () => {
    if (listening) return recognitionRef.current?.stop();
    if (!Recognition) return setError(t("voice.unsupported"));
    setError("");
    const recognition = new Recognition();
    recognitionRef.current = recognition;
    recognition.lang = speechCode(language);
    recognition.onresult = (event) => respond(event.results[0][0].transcript);
    recognition.onerror = (event) => {
      if (event.error !== "aborted") setError(t(event.error === "not-allowed" ? "voice.blocked" : "voice.failed"));
    };
    recognition.onend = () => setListening(false);
    recognition.start();
    setListening(true);
  };

  const sendToVolunteer = () => {
    setHandoff({ description: messages.map((message) => message.said).join("\n") });
    navigate("/get-help");
  };

  const latest = messages.at(-1);

  return (
    <section className="panel">
      <h2>{t("voice.title")}</h2>
      <p className="mt-1">{t("voice.lead")}</p>

      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label={t("language")}>
        {LANGUAGES.map((item) => (
          <button key={item.id} type="button" lang={item.id} aria-pressed={language === item.id} onClick={() => setLanguage(item.id)}
            className={language === item.id ? "btn-main" : "btn-quiet"}>{item.name}</button>
        ))}
      </div>

      <div ref={listRef} className="mt-5 max-h-[30rem] space-y-3 overflow-y-auto rounded-xl bg-plum-50 p-4" aria-live="polite">
        <p className="w-fit max-w-[85%] rounded-xl bg-white px-4 py-3">{t("voice.welcome")}</p>
        {messages.map((message) => (
          <div key={message.id} className="space-y-3">
            <p className="ml-auto w-fit max-w-[85%] rounded-xl bg-plum-700 px-4 py-3 text-white [overflow-wrap:anywhere]"><span className="sr-only">{t("voice.you")}: </span>{message.said}</p>
            <p className="w-fit max-w-[85%] rounded-xl bg-white px-4 py-3">{message.reply}</p>
          </div>
        ))}
        {latest ? (
          <div className="flex flex-wrap gap-2">
            {latest.signal === "danger" || latest.signal === "crisis" ? <a href="tel:112" className="btn-alert">{t("call")} 112</a> : null}
            {latest.signal === "crisis" || latest.signal === "mind" ? <a href="tel:14416" className="btn-main">{t("call")} 14416</a> : null}
            {GUIDES.includes(latest.signal) ? <Link to={`/health#${latest.signal}`} className="btn-quiet">{t("voice.guide")}</Link> : null}
            <button type="button" onClick={sendToVolunteer} className="btn-quiet">{t("voice.toVolunteer")}</button>
          </div>
        ) : null}
      </div>

      <div className="mt-4 space-y-4">
        <button type="button" onClick={listen} className={`${listening ? "btn-alert" : "btn-main"} w-full text-lg`}>
          {listening ? `${t("voice.listening")} ${t("voice.stop")}` : t("voice.speak")}
        </button>
        <form className="flex items-end gap-2" onSubmit={(event) => { event.preventDefault(); respond(draft); setDraft(""); }}>
          <label className="label flex-1">{t("voice.type")}
            <input value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={500} autoComplete="off" className="field" />
          </label>
          <button type="submit" disabled={!draft.trim()} className="btn-quiet">{t("voice.send")}</button>
        </form>
        <label className="flex min-h-[44px] w-fit cursor-pointer items-center gap-3">
          <input type="checkbox" checked={readAloud} onChange={(event) => setReadAloud(event.target.checked)} className="h-5 w-5 accent-plum-700" />
          {t("voice.sound")}
        </label>
        <Notice tone="wait">{error}</Notice>
        <p className="hint">{t("voice.note")}</p>
      </div>
    </section>
  );
}

export default VoiceSupport;
