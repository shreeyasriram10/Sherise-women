import { api } from "../lib/api";
import { detectLanguage } from "../lib/signals";
import { readAloud, stopSpeaking } from "../lib/speech";
import { openMic } from "./audio";

const Recognition = typeof window === "undefined" ? null : window.SpeechRecognition || window.webkitSpeechRecognition;
const android = typeof navigator !== "undefined" && /android/i.test(navigator.userAgent);

/**
 * The same Asha where live voice is not available: the browser turns speech into
 * text and reads the answers aloud, and a text model does the thinking.
 */
export async function startTurns({ language, history, withMic, onState, onHeard, onSaid, onAction, onProblem }) {
  let messages = history ?? [], closed = false, muted = false, busy = 0, recognition = null, ears = null, speaking = false, last = "", current = language, listening = false;

  const hear = () => {
    if (closed || muted || !withMic || !Recognition || listening || speaking || busy) return;
    recognition = new Recognition();
    recognition.lang = `${current}-IN`;
    recognition.interimResults = true;
    let words = "", refused = false;
    recognition.onresult = (event) => {
      words = [...event.results].map((item) => item[0].transcript).join(" ");
      onHeard(words, `said-${messages.length}`);
    };
    recognition.onerror = (event) => { if (event.error === "not-allowed") { refused = true; withMic = false; onProblem("blocked"); } else if (event.error === "network") { refused = true; onProblem("network"); } };
    // Browsers stop listening at each pause. Carry on until she has said something.
    recognition.onend = () => { listening = false; if (closed || muted || refused) return; if (words.trim()) answer(words.trim()); else setTimeout(hear, 250); };
    try { recognition.start(); listening = true; onState("listening"); } catch { listening = false; }
  };
  const quiet = () => { speaking = false; stopSpeaking(); };

  const speak = async (text) => {
    last = text;
    speaking = true;
    const result = await readAloud([{ text, language: detectLanguage(text, /^[\x00-\x7F\s’“”–—₹]+$/.test(text) ? "en" : current), onStart: () => { if (speaking) onState("speaking"); } }]);
    if (result === "stopped") return;
    speaking = false;
    if (result === "novoice") onProblem("novoice");
    if (!closed) { onState("listening"); hear(); }
  };

  async function answer(text) {
    busy += 1;
    const mine = busy;
    onState("thinking");
    messages.push({ role: "user", content: text });
    try {
      for (let round = 0; round < 6; round += 1) {
        const reply = await api.companionTurn({ language: current, messages: messages.slice(-30) });
        if (closed) return;
        messages.push({ role: "assistant", content: reply.text, calls: reply.calls });
        if (reply.text) onSaid(reply.text, `reply-${messages.length}`);
        if (!reply.calls.length) { busy = 0; if (mine) await speak(reply.text); return; }
        for (const call of reply.calls) {
          let input = {};
          try { input = JSON.parse(call.arguments || "{}"); } catch { /* treated as empty */ }
          messages.push({ role: "tool", id: call.id, content: JSON.stringify(await onAction(call.name, input)) });
        }
      }
      busy = 0;
    } catch { busy = 0; onProblem("resting"); }
  }

  const useMic = async () => {
    withMic = true;
    if (!Recognition) { onProblem("nomic"); return; }
    // Android gives the microphone to one listener at a time, so there she taps to interrupt.
    if (!android && !ears) {
      try {
        ears = await openMic({ rate: 16000, isPlaying: () => speaking, onSpeech: () => { if (speaking) { quiet(); onState("listening"); hear(); } } });
        if (closed) ears.close();
      } catch (problem) { withMic = false; onProblem(problem.name === "NotAllowedError" ? "blocked" : "nomic"); }
    }
    hear();
  };
  onState("listening");
  if (withMic) await useMic();

  return {
    kind: "turns", useMic,
    say: (text) => { quiet(); recognition?.abort(); return answer(text); },
    end() { closed = true; quiet(); recognition?.abort(); ears?.close(); },
    hasMic: () => withMic,
    language: (next) => { current = next; recognition?.abort(); },
    mute(value) { muted = value; ears?.mute(value); if (value) recognition?.abort(); else hear(); },
    quiet: () => { quiet(); onState("listening"); hear(); },
    replay: () => { if (!last) return false; quiet(); speak(last); return true; },
    lips: () => null, level: () => ears?.level() ?? 0
  };
}
