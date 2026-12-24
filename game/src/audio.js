// Emberfall Vale — tiny WebAudio synth (no audio files).
export class Sfx {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicT = 0;
    this.noteI = 0;
  }
  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === "suspended") this.ctx.resume();
  }
  tone(freq, dur = 0.15, type = "sine", vol = 0.12, slide = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.ctx.destination);
    o.start(t); o.stop(t + dur + 0.02);
  }
  noise(dur = 0.12, vol = 0.08, freq = 900) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const f = this.ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = freq;
    const g = this.ctx.createGain(); g.gain.value = vol;
    src.connect(f).connect(g).connect(this.ctx.destination);
    src.start(t);
  }
  step() { this.noise(0.05, 0.025, 420); }
  swing() { this.noise(0.13, 0.07, 1600); }
  hit() { this.tone(180, 0.1, "square", 0.07, -90); this.noise(0.08, 0.06, 700); }
  hurt() { this.tone(130, 0.2, "sawtooth", 0.09, -60); }
  pickup() { this.tone(880, 0.1, "sine", 0.1); setTimeout(() => this.tone(1318, 0.16, "sine", 0.1), 70); }
  quest() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.22, "triangle", 0.11), i * 110)); }
  levelup() { [392, 523, 659, 784].forEach((f, i) => setTimeout(() => this.tone(f, 0.25, "triangle", 0.12), i * 90)); }
  talk() { this.tone(660, 0.07, "triangle", 0.06); }
  die() { this.tone(320, 0.5, "triangle", 0.1, -240); }
  // Gentle pentatonic ambient loop, called every frame with dt.
  music(dt, night) {
    if (!this.ctx || this.muted) return;
    this.musicT -= dt;
    if (this.musicT > 0) return;
    this.musicT = night ? 1.15 : 0.82;
    const scale = night ? [220, 261.6, 329.6, 392, 523.3] : [261.6, 329.6, 392, 523.3, 659.3];
    const seq = [0, 2, 4, 3, 1, 2, 0, 3];
    const f = scale[seq[this.noteI % seq.length] % scale.length];
    this.noteI += 1;
    this.tone(f, 1.1, "triangle", 0.028);
    if (this.noteI % 4 === 0) this.tone(f / 2, 1.8, "sine", 0.035);
  }
}
