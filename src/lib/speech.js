let voicesReady = null;
function loadVoices() {
  const synth = window.speechSynthesis;
  if (!synth) return Promise.resolve([]);
  if (synth.getVoices().length) return Promise.resolve(synth.getVoices());
  // Some browsers list their voices only a moment after the page opens.
  voicesReady ??= new Promise((resolve) => {
    const done = () => { voicesReady = null; resolve(synth.getVoices()); };
    synth.addEventListener?.("voiceschanged", done, { once: true });
    setTimeout(done, 1200);
  });
  return voicesReady;
}

let turn = 0;
export function stopSpeaking() {
  turn += 1;
  window.speechSynthesis?.cancel();
}

// Some browsers go silent partway through long text, so it is said a sentence or two at a time.
export function sentences(text) {
  const parts = text.replace(/\s+/g, " ").trim().match(/[^.!?।]+[.!?।]*\s*/g) ?? [];
  const joined = [];
  for (const part of parts) {
    if (joined.length && (joined.at(-1) + part).length < 160) joined[joined.length - 1] += part; else joined.push(part);
  }
  return joined.map((part) => part.trim()).filter(Boolean);
}

function say(text, language, voice, onStart) {
  return new Promise((resolve) => {
    const utterance = new SpeechSynthesisUtterance(text);
    if (voice) utterance.voice = voice;
    utterance.lang = voice?.lang ?? `${language}-IN`;
    utterance.rate = 0.9;
    utterance.onstart = () => onStart?.();
    utterance.onend = () => resolve(true);
    utterance.onerror = () => resolve(false);
    window.speechSynthesis.speak(utterance);
  });
}

/**
 * Reads [{ text, language, element }] in order. Starting again, or stopSpeaking(), ends the one before.
 * Resolves to "done", "stopped", or "novoice" when this device has no voice for any of it.
 */
export async function readAloud(chunks, { onChunk } = {}) {
  stopSpeaking();
  const mine = turn;
  if (!window.speechSynthesis) return "novoice";
  const voices = await loadVoices();
  let spoken = false;
  for (const chunk of chunks) {
    const matching = voices.filter((item) => item.lang.toLowerCase().startsWith(chunk.language));
    const voice = matching.find((item) => /in$/i.test(item.lang)) ?? matching[0];
    // An empty list can still mean the phone will speak, so that case is tried. A list without this language will not.
    if (voices.length && !voice) continue;
    if (mine !== turn) return "stopped";
    onChunk?.(chunk);
    for (const part of sentences(chunk.text)) {
      if (mine !== turn) return "stopped";
      spoken = (await say(part, chunk.language, voice, () => { chunk.onStart?.(); })) || spoken;
    }
  }
  if (mine !== turn) return "stopped";
  return spoken ? "done" : "novoice";
}

/** Reads one text. Resolves to false, without speaking, when this device has no voice for the language. */
export async function speak(text, language, { onStart, onEnd } = {}) {
  const result = await readAloud([{ text, language, onStart }]);
  if (result !== "stopped") onEnd?.();
  return result !== "novoice";
}

const Recognition = typeof window === "undefined" ? null : window.SpeechRecognition || window.webkitSpeechRecognition;
export const canListen = Boolean(Recognition);

/** Turns speech into text once. Returns a function that stops it. */
export function listen(language, { onText, onError, onEnd }) {
  stopSpeaking();
  const recognition = new Recognition();
  let heard = false;
  recognition.lang = `${language}-IN`;
  recognition.onresult = (event) => { heard = true; onText(event.results[0][0].transcript); };
  recognition.onerror = (event) => { if (event.error !== "aborted") { heard = true; onError(event.error === "not-allowed" ? "voice.blocked" : event.error === "network" ? "voice.network" : "voice.failed"); } };
  recognition.onend = () => { if (!heard) onError("voice.failed"); onEnd(); };
  try { recognition.start(); } catch { onError("voice.failed"); onEnd(); }
  return () => { heard = true; recognition.abort(); };
}
