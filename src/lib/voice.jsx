import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useLanguage } from "../i18n";
import { readable, readPage } from "./pageReader";
import { readAloud, stopSpeaking } from "./speech";

const VoiceContext = createContext(null);
const page = () => document.getElementById("content");

/**
 * Reads pages aloud. While it is on, it also reads each new page, each field she
 * moves to and each message that appears. It is never remembered: a phone that
 * starts talking by itself could put her in danger.
 */
export function VoiceProvider({ children }) {
  const { language } = useLanguage();
  const [on, setOn] = useState(false);
  const [noVoice, setNoVoice] = useState(false);
  const marked = useRef(null);
  const current = useRef({ on, language });
  current.current = { on, language };

  const mark = (element) => {
    marked.current?.classList.remove("speaking");
    marked.current = element ?? null;
    if (!element) return;
    element.classList.add("speaking");
    element.scrollIntoView({ block: "center", behavior: "smooth" });
  };
  const play = useCallback(async (chunks) => {
    const result = await readAloud(chunks, { onChunk: (chunk) => mark(chunk.element) });
    if (result === "stopped") return;
    mark(null);
    setNoVoice(result === "novoice");
  }, []);

  const start = useCallback(() => { setOn(true); play(readPage(page(), current.current.language)); }, [play]);
  const stop = useCallback(() => { setOn(false); setNoVoice(false); stopSpeaking(); mark(null); }, []);
  const readText = useCallback((text, lang) => { mark(null); return play([{ text, language: lang ?? current.current.language }]); }, [play]);

  /** Called when the page changes. */
  const pageChanged = useCallback(() => {
    if (!current.current.on) { stopSpeaking(); mark(null); return undefined; }
    const timer = setTimeout(() => play(readPage(page(), current.current.language)), 700);
    return () => clearTimeout(timer);
  }, [play]);

  useEffect(() => { if (on) return pageChanged(); return undefined; }, [language]);

  useEffect(() => {
    if (!on) return undefined;
    const root = page().parentElement;
    const onFocus = (event) => {
      if (!event.target.matches("input,textarea,select")) return;
      const label = event.target.labels?.[0] ?? event.target.closest("label");
      const chunk = label && readable(label, current.current.language);
      const hint = document.getElementById(event.target.getAttribute("aria-describedby"));
      if (chunk) play([chunk, hint && readable(hint, current.current.language)].filter(Boolean));
    };
    // Errors and confirmations are often the only sign that something happened.
    const watcher = new MutationObserver((changes) => {
      for (const node of changes.flatMap((change) => [...change.addedNodes])) {
        const note = node.nodeType === 1 && (node.matches("[role=alert],[role=status]") ? node : node.querySelector("[role=alert],[role=status]"));
        const chunk = note && !note.closest("[data-noread]") && readable(note, current.current.language);
        if (chunk) { play([chunk]); return; }
      }
    });
    root.addEventListener("focusin", onFocus);
    watcher.observe(root, { childList: true, subtree: true });
    return () => { root.removeEventListener("focusin", onFocus); watcher.disconnect(); };
  }, [on, play]);

  useEffect(() => {
    const hush = () => { if (document.hidden) stop(); };
    document.addEventListener("visibilitychange", hush);
    return () => { document.removeEventListener("visibilitychange", hush); stopSpeaking(); };
  }, [stop]);

  const turnOn = useCallback(() => setOn(true), []);
  const value = useMemo(() => ({ on, noVoice, turnOn, start, stop, readText, pageChanged }), [on, noVoice, start, stop, readText, pageChanged]);
  return <VoiceContext.Provider value={value}>{children}</VoiceContext.Provider>;
}
export const useVoice = () => useContext(VoiceContext);
