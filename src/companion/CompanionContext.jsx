import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useLanguage } from "../i18n";
import { useAccount } from "../lib/account";
import { api } from "../lib/api";
import { findSignal } from "../lib/signals";
import { useVoice } from "../lib/voice";
import { createActions } from "./actions";

const CompanionContext = createContext(null);
const QUIET_LIMIT = 150000; // ends by itself after this long without a word, so the microphone is never left on
const LONGEST = 15 * 60000;
const ROOMY = 1640; // wide enough for the whole conversation to sit beside the page

/** One conversation with Asha that carries on from page to page. Nothing of it is stored; closing the tab forgets it. */
export function CompanionProvider({ children }) {
  const { language, setLanguage } = useLanguage();
  const { config, user } = useAccount();
  const voice = useVoice();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [view, setView] = useState("closed"); // closed, full or small
  const [state, setState] = useState("off"); // off, connecting, listening, thinking, speaking
  const [lines, setLines] = useState([]);
  const [muted, setMuted] = useState(false);
  const [mic, setMic] = useState(false);
  const [problem, setProblem] = useState("");
  const [emergency, setEmergency] = useState("");
  const [mood, setMood] = useState("");
  const [spoken, setSpoken] = useState(language);
  const [simple, setSimple] = useState(false); // the AI refused, so the voice commands that need no AI take over
  const engine = useRef(null);
  const starting = useRef(0);
  const lastWord = useRef(0);
  const now = useRef({});
  now.current = { user, lines, spoken, view, muted };

  useEffect(() => { if (state === "off") setSpoken(language); }, [language]);

  const feel = useCallback((next) => { setMood(next); }, []);
  useEffect(() => { if (!mood) return undefined; const timer = setTimeout(() => setMood(""), mood === "glad" ? 2200 : 9000); return () => clearTimeout(timer); }, [mood]);

  // What she asked for must not end up behind Asha.
  const makeRoom = useCallback(() => { if (window.innerWidth < ROOMY) setView("small"); }, []);

  const actions = useMemo(() => createActions({
    go: (to) => { navigate(to); makeRoom(); },
    getUser: () => now.current.user,
    onEmergency: (kind) => { setEmergency(kind); setMood("comfort"); },
    onMood: feel
  }), [navigate, feel]);

  const add = (who, id, change) => {
    lastWord.current = Date.now();
    setLines((current) => {
      const at = current.findIndex((line) => line.who === who && line.id === id);
      if (at < 0) return [...current, { who, id, text: change("") }].slice(-40);
      return current.map((line, index) => (index === at ? { ...line, text: change(line.text) } : line));
    });
  };

  const end = useCallback((why = "") => { starting.current += 1; engine.current?.end(); engine.current = null; setState("off"); setMic(false); setMuted(false); setProblem(why); }, []);

  const start = useCallback(async (withMic) => {
    end();
    const run = starting.current;
    voice.stop();
    setState("connecting");
    lastWord.current = Date.now();
    const alive = () => starting.current === run;
    const past = now.current.lines.slice(-10);
    const hooks = {
      withMic, language: now.current.spoken,
      onState: (next) => { if (!alive()) return; if (next === "speaking") lastWord.current = Date.now(); setState(next); },
      onHeard: (text, id) => {
        if (!alive()) return;
        add("you", `${run}-${id}`, () => text);
        // Does not wait for the AI: words of danger bring up the numbers by themselves.
        const signal = findSignal(text);
        if (signal === "danger" || signal === "crisis") { setEmergency((current) => (current === "crisis" ? current : signal)); setMood("comfort"); }
      },
      onSaid: (text, id) => { if (alive()) add("asha", `${run}-${id}`, (old) => old + text); },
      onAction: async (name, input) => {
        if (!alive()) return { ok: false, reason: "The conversation has ended." };
        const result = await actions(name, input);
        if (["fill_form", "review_form"].includes(name) && result.ok) { feel("glad"); makeRoom(); }
        return result;
      },
      onProblem: (what) => { if (!alive()) return; if (["lost", "resting"].includes(what)) end(what); else { setProblem(what); if (["blocked", "nomic"].includes(what)) setMic(false); } }
    };
    try {
      const session = await api.companionSession({ language: now.current.spoken, history: past.map((line) => `${line.who === "you" ? "She" : "Asha"}: ${line.text}`).join("\n") });
      if (!alive()) return;
      let opened = null;
      if (session.kind === "live") {
        const { startLive } = await import("./live");
        opened = await startLive({ session, ...hooks }).catch(() => null);
      }
      if (!opened && alive()) {
        const { startTurns } = await import("./turns");
        opened = await startTurns({ ...hooks, history: past.map((line) => ({ role: line.who === "you" ? "user" : "assistant", content: line.text, calls: [] })) });
      }
      if (!alive()) { opened?.end(); return; }
      engine.current = opened;
      setMic(opened.hasMic());
    } catch { if (alive()) { end(); setView("closed"); setSimple(true); } } // no AI today: the simple voice opens by itself
  }, [actions, end, feel, makeRoom, voice.stop]);

  // Leaving the tab turns the microphone off at once, and ends the talk soon after.
  useEffect(() => {
    let timer = 0;
    const onHide = () => {
      if (!engine.current) return;
      if (document.hidden) { engine.current.mute(true); setMuted(true); engine.current.quiet(); timer = setTimeout(() => end("timeup"), 45000); } else clearTimeout(timer);
    };
    document.addEventListener("visibilitychange", onHide);
    return () => { clearTimeout(timer); document.removeEventListener("visibilitychange", onHide); };
  }, [end]);
  useEffect(() => {
    if (state === "off") return undefined;
    const began = Date.now();
    const timer = setInterval(() => { if (Date.now() - lastWord.current > QUIET_LIMIT || Date.now() - began > LONGEST) end("timeup"); }, 5000);
    return () => clearInterval(timer);
  }, [state === "off", end]);
  // Whoever uses the phone next must not see what was said.
  const wasSignedIn = useRef(Boolean(user));
  useEffect(() => { if (wasSignedIn.current && !user) { end(); setLines([]); setView("closed"); setEmergency(""); } wasSignedIn.current = Boolean(user); }, [user, end]);
  useEffect(() => { if (pathname === "/desk") { end(); setView("closed"); } }, [pathname, end]);
  useEffect(() => () => engine.current?.end(), []);

  const value = {
    available: Boolean(config.companion) && !simple, simple, view, state, lines, muted, mic, problem, emergency, mood, spoken,
    open: () => { voice.stop(); setView("full"); }, setView, start, end,
    close: () => { end(); setView("closed"); setLines([]); setEmergency(""); },
    useSimple: () => { end(); setLines([]); setView("closed"); setSimple(true); },
    hideEmergency: () => setEmergency(""),
    say: (text) => { setProblem(""); add("you", `typed-${Date.now()}`, () => text); engine.current?.say(text); const signal = findSignal(text); if (signal === "danger" || signal === "crisis") setEmergency(signal); },
    toggleMute: () => { const next = !muted; engine.current?.mute(next); setMuted(next); },
    useMic: async () => { setProblem(""); try { await engine.current?.useMic(); setMic(Boolean(engine.current?.hasMic())); } catch (what) { setProblem(what.name === "NotAllowedError" ? "blocked" : "nomic"); } },
    quiet: () => { engine.current?.quiet(); }, replay: () => { lastWord.current = Date.now(); engine.current?.replay(); },
    lips: () => engine.current?.lips() ?? null, level: () => engine.current?.level() ?? 0,
    choose: (next) => {
      setSpoken(next);
      if (next !== "hi") { setLanguage(next); if (user) api.updateMe({ language: next }).catch(() => {}); }
      if (engine.current) { engine.current.language?.(next); engine.current.say({ en: "Please speak English with me now.", ta: "இனி என்னிடம் தமிழில் பேசுங்கள்.", te: "ఇప్పటి నుండి నాతో తెలుగులో మాట్లాడండి.", hi: "अब मुझसे हिन्दी में बात कीजिए।" }[next]); }
    }
  };
  return <CompanionContext.Provider value={value}>{children}</CompanionContext.Provider>;
}
export const useCompanion = () => useContext(CompanionContext);
