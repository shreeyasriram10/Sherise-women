const toBase64 = (buffer) => { const bytes = new Uint8Array(buffer); let text = ""; for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192)); return btoa(text); };
const fromBase64 = (text) => { const raw = atob(text); const bytes = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i); return new Int16Array(bytes.buffer, 0, bytes.length >> 1); };

/**
 * Her microphone. Reports pieces of sound, and when she starts and stops speaking.
 * Echo cancelling keeps Asha's own voice out, and the level needed to count as
 * speech rises with the noise around her.
 */
export async function openMic({ rate, onSound, onSpeech, onSilence, isPlaying }) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  const context = new AudioContext();
  try { await context.audioWorklet.addModule("/mic-worklet.js"); } catch (problem) { stream.getTracks().forEach((track) => track.stop()); context.close(); throw problem; }
  const node = new AudioWorkletNode(context, "mic-pieces", { processorOptions: { rate } });
  const source = context.createMediaStreamSource(stream);
  source.connect(node);
  // A worklet only runs while it leads somewhere; this output is silent.
  const quiet = context.createGain(); quiet.gain.value = 0; node.connect(quiet); quiet.connect(context.destination);
  let noise = 0.006, loud = 0, still = 0, speaking = false, muted = false, level = 0;
  node.port.onmessage = ({ data }) => {
    if (muted) return;
    level = data.level;
    const needed = Math.max(0.014, noise * 3.2) * (isPlaying?.() ? 2.2 : 1);
    if (level > needed) { loud += 1; still = 0; } else { still += 1; loud = 0; noise = noise * 0.97 + level * 0.03; }
    if (!speaking && loud >= 3) { speaking = true; onSpeech?.(); }
    if (speaking && still >= 18) { speaking = false; onSilence?.(); }
    onSound?.(toBase64(data.sound));
  };
  await context.resume();
  return {
    level: () => (muted ? 0 : level),
    mute(value) { muted = value; speaking = false; loud = 0; stream.getTracks().forEach((track) => { track.enabled = !value; }); },
    close() { node.port.onmessage = null; stream.getTracks().forEach((track) => track.stop()); context.close().catch(() => {}); }
  };
}

/** Plays Asha's voice as it arrives, and reads the shape of her mouth from that same sound. */
export function createPlayer({ rate = 24000, onStart, onEnd }) {
  const context = new AudioContext();
  const meter = context.createAnalyser();
  meter.fftSize = 1024;
  meter.smoothingTimeConstant = 0.35;
  meter.connect(context.destination);
  const wave = new Float32Array(meter.fftSize);
  const tones = new Float32Array(meter.frequencyBinCount);
  let sources = [], until = 0, playing = false, said = [], held = false;

  const play = (samples) => {
    const buffer = context.createBuffer(1, samples.length, rate);
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i += 1) channel[i] = samples[i] / 32768;
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(meter);
    until = Math.max(until, context.currentTime + 0.06);
    source.start(until);
    until += buffer.duration;
    sources.push(source);
    source.onended = () => {
      sources = sources.filter((item) => item !== source);
      if (!sources.length && playing && !held) { playing = false; onEnd?.(); }
    };
    if (!playing) { playing = true; onStart?.(); }
  };
  const band = (from, to) => { const width = context.sampleRate / meter.fftSize; let sum = 0; for (let i = Math.floor(from / width); i < to / width; i += 1) sum += 10 ** (tones[i] / 20); return sum; };

  return {
    wake: () => context.resume(),
    isPlaying: () => playing,
    add(sound) { const samples = fromBase64(sound); said.push(samples); play(samples); },
    fresh() { said = []; },
    /** Hold the sound for a moment, while we find out whether she is really interrupting. */
    hold() { held = true; context.suspend(); },
    release() { held = false; context.resume(); if (!sources.length && playing) { playing = false; onEnd?.(); } },
    stop() {
      const was = playing;
      for (const source of sources) { source.onended = null; try { source.stop(); } catch { /* already over */ } }
      sources = []; until = 0; playing = false;
      if (held) { held = false; context.resume(); }
      if (was) onEnd?.();
    },
    canReplay: () => said.length > 0,
    replay() { this.stop(); for (const samples of said) play(samples); },
    /** Louder opens the mouth; low "oo" and "oh" sounds round it, bright "ee" and "ss" sounds widen it. */
    lips() {
      if (!playing || held) return null;
      meter.getFloatTimeDomainData(wave);
      meter.getFloatFrequencyData(tones);
      let power = 0;
      for (const value of wave) power += value * value;
      const loudness = Math.sqrt(power / wave.length);
      const low = band(150, 850), bright = band(1000, 3600) * 1.2;
      const dark = low / (low + bright + 1e-9);
      return { open: Math.min(0.95, Math.max(0, loudness - 0.008) * 6.5), round: loudness < 0.012 ? 0 : Math.max(0, Math.min(1, (dark - 0.40) * 2.4)) };
    },
    close() { this.stop(); context.close().catch(() => {}); }
  };
}
