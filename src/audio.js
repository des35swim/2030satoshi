// Sound made on the spot with the Web Audio API: a low room tone, wind, and short blips.
// It starts on the first tap or key press (browsers require that).
export class Sound {
  constructor() { this.ctx = null; this.on = false; this._lastHum = -1; }
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = (this.ctx = new AC()); this.on = true;
    this.master = c.createGain(); this.master.gain.value = 0.5; this.master.connect(c.destination);
    // wind: filtered noise that slowly breathes
    const len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const n = c.createBufferSource(); n.buffer = buf; n.loop = true;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 0.6;
    const g = c.createGain(); g.gain.value = 0.05; n.connect(f); f.connect(g); g.connect(this.master); n.start();
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.07; lg.gain.value = 180; lfo.connect(lg); lg.connect(f.frequency); lfo.start();
    // room tone: two detuned low sines, like mains hum from the rigs
    this.hum = c.createGain(); this.hum.gain.value = 0.0; this.hum.connect(this.master);
    for (const hz of [50, 100.6, 151]) { const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = hz; const og = c.createGain(); og.gain.value = hz < 60 ? 0.5 : 0.18; o.connect(og); og.connect(this.hum); o.start(); }
    this.noise = buf;
  }
  setHum(v) {
    if (!this.hum || Math.abs(v - this._lastHum) < 0.005) return;
    this._lastHum = v;
    this.hum.gain.setTargetAtTime(v * 0.16, this.ctx.currentTime, 0.4);
  }
  tone(freq, dur, type = 'square', vol = 0.12, slide = 0) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur); o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.02);
  }
  play(name) {
    if (!this.ctx) return;
    if (name === 'tick') this.tone(880, 0.03, 'square', 0.05);
    else if (name === 'open') { this.tone(440, 0.07, 'square', 0.08); setTimeout(() => this.tone(660, 0.09, 'square', 0.08), 70); }
    else if (name === 'bad') this.tone(160, 0.22, 'sawtooth', 0.1, -80);
    else if (name === 'solve') [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this.tone(f, 0.14, 'square', 0.09), i * 90));
    else if (name === 'lost') [392, 330, 262, 196].forEach((f, i) => setTimeout(() => this.tone(f, 0.2, 'triangle', 0.12), i * 130));
    else if (name === 'rival') this.tone(300, 0.12, 'triangle', 0.08, -90);
    else if (name === 'talk') this.tone(500 + Math.random() * 120, 0.04, 'square', 0.04);
    else if (name === 'step') {
      const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noise; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500 + Math.random() * 300;
      const g = c.createGain(); const t = c.currentTime; g.gain.setValueAtTime(0.09, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
      s.connect(f); f.connect(g); g.connect(this.master); s.start(t, Math.random(), 0.08);
    } else if (name === 'door') { this.tone(70, 1.6, 'sawtooth', 0.12, 40); this.tone(52, 1.8, 'square', 0.06); }
  }
}
