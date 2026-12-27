let voicesReady = null;
function loadVoices() {
  const synth = window.speechSynthesis;
  if (!synth) return Promise.resolve([]);
  if (synth.getVoices().length) return Promise.resolve(synth.getVoices());
  // Some browsers list their voices only a moment after the page opens.
  voicesReady ??= new Promise((resolve) => {
    synth.addEventListener("voiceschanged", () => resolve(synth.getVoices()), { once: true });
    setTimeout(() => resolve(synth.getVoices()), 1200);
  });
  return voicesReady;
}

/** Reads text aloud. Resolves to false when this device has no voice for the language. */
export async function speak(text, language, { onStart, onEnd } = {}) {
  const voice = (await loadVoices()).find((item) => item.lang.toLowerCase().startsWith(language));
  if (!voice) return false;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.voice = voice;
  utterance.lang = voice.lang;
  utterance.rate = 0.95;
  utterance.onstart = onStart;
  utterance.onend = utterance.onerror = onEnd;
  window.speechSynthesis.speak(utterance);
  return true;
}
export const stopSpeaking = () => window.speechSynthesis?.cancel();
