// Turns microphone sound into small 16-bit pieces at the rate the voice service wants. Nothing is stored.
class MicPieces extends AudioWorkletProcessor {
  constructor({ processorOptions }) {
    super();
    this.step = sampleRate / processorOptions.rate;
    this.size = Math.round(processorOptions.rate * 0.04);
    this.piece = new Int16Array(this.size);
    this.filled = 0; this.at = 0; this.sum = 0; this.count = 0; this.power = 0;
  }
  process([input]) {
    const samples = input[0];
    if (!samples) return true;
    for (let i = 0; i < samples.length; i += 1) {
      this.sum += samples[i]; this.count += 1; this.at += 1;
      if (this.at < this.step) continue;
      this.at -= this.step;
      const value = Math.max(-1, Math.min(1, this.sum / this.count));
      this.sum = 0; this.count = 0; this.power += value * value;
      this.piece[this.filled] = value < 0 ? value * 32768 : value * 32767;
      this.filled += 1;
      if (this.filled === this.size) {
        this.port.postMessage({ sound: this.piece.buffer.slice(0), level: Math.sqrt(this.power / this.size) });
        this.filled = 0; this.power = 0;
      }
    }
    return true;
  }
}
registerProcessor("mic-pieces", MicPieces);
