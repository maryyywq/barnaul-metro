/** All sounds are synthesised: noise and oscillators through a shared hall reverb. */
import type { Surface } from '../core/Physics';
import { clamp } from '../core/math';

export interface Mix {
  /** Train being ridden or nearest one: speed m/s, distance m, player aboard. */
  speed: number; dist: number; aboard: boolean;
  street: number; /** Strength of a blizzard, 0..1. */ wind: number; hall: number; escalator: number; car: { d: number; v: number };
}

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master!: GainNode; private dry!: GainNode; private wet!: GainNode; private noise!: AudioBuffer;
  private loops: Record<string, { g: GainNode; f?: BiquadFilterNode; o?: OscillatorNode[] }> = {};
  private clack = 0;
  volume = 0.7;

  /** Browsers allow sound only after a user gesture. */
  start() {
    if (this.ctx) { void this.ctx.resume(); return; }
    if (typeof AudioContext === 'undefined') return;
    const c = (this.ctx = new AudioContext()), n = c.sampleRate;
    this.master = c.createGain(); this.master.gain.value = this.volume;
    const comp = c.createDynamicsCompressor(); this.master.connect(comp).connect(c.destination);
    this.dry = c.createGain(); this.dry.connect(this.master);
    const conv = c.createConvolver(), ir = c.createBuffer(2, n * 2.4, n);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3.2); }
    conv.buffer = ir; this.wet = c.createGain(); this.wet.gain.value = 0.25; this.wet.connect(conv).connect(this.master);
    this.noise = c.createBuffer(1, n * 3, n); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    const loop = (name: string, type: BiquadFilterType, freq: number, q: number, osc: [OscillatorType, number, number][] = []) => {
      const g = c.createGain(), f = c.createBiquadFilter(), s = c.createBufferSource(); g.gain.value = 0;
      f.type = type; f.frequency.value = freq; f.Q.value = q; s.buffer = this.noise; s.loop = true; s.connect(f).connect(g); s.start(0, Math.random() * 2);
      const o = osc.map(([t, hz, k]) => { const x = c.createOscillator(), xg = c.createGain(); x.type = t; x.frequency.value = hz; xg.gain.value = k; x.connect(xg).connect(g); x.start(); return x; });
      g.connect(this.dry); this.loops[name] = { g, f, o };
    };
    loop('rumble', 'lowpass', 120, 0.7, [['sine', 42, 0.35]]);
    loop('motor', 'bandpass', 500, 6, [['triangle', 180, 0.18], ['sine', 362, 0.1]]);
    loop('wind', 'bandpass', 700, 0.6);
    loop('street', 'lowpass', 420, 0.4);
    loop('gust', 'bandpass', 380, 1.4);
    loop('whistle', 'bandpass', 900, 11);
    loop('car', 'lowpass', 600, 0.6, [['sawtooth', 62, 0.05]]);
    loop('hall', 'lowpass', 170, 0.5, [['sine', 100, 0.05]]);
    loop('esc', 'bandpass', 240, 2.2, [['triangle', 74, 0.16]]);
  }
  setVolume(v: number) { this.volume = v; if (this.ctx) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05); }
  suspend(on: boolean) { if (!this.ctx) return; if (on) void this.ctx.suspend(); else void this.ctx.resume(); }

  private to(name: string, gain: number, freq?: number, osc?: number[]) {
    const l = this.loops[name], t = this.ctx!.currentTime; l.g.gain.setTargetAtTime(gain, t, 0.12);
    if (freq !== undefined) l.f!.frequency.setTargetAtTime(freq, t, 0.12);
    osc?.forEach((hz, i) => l.o![i].frequency.setTargetAtTime(hz, t, 0.1));
  }
  update(dt: number, t: number, m: Mix) {
    if (!this.ctx) return;
    const v = clamp(m.speed / 17, 0, 1.2), near = m.aboard ? 1 : clamp(1 - m.dist / 75, 0, 1) ** 1.6;
    this.to('rumble', v * near * (m.aboard ? 0.55 : 0.9), 80 + v * 170); this.to('motor', Math.min(1, v * 3) * (1 - v * 0.55) * near * 0.13, 250 + v * 1100, [110 + v * 520, 222 + v * 1046]);
    this.to('wind', v * v * near * (m.aboard ? 0.05 : 0.2), 500 + v * 700);
    this.to('street', m.street * 0.1); const gust = 0.5 + 0.3 * Math.sin(t * 0.31) + 0.2 * Math.sin(t * 0.83); this.to('gust', m.street * (0.07 * gust + m.wind * (0.12 + 0.16 * gust)), 330 + 120 * Math.sin(t * 0.23) + m.wind * 160 * gust); this.to('whistle', m.street * m.wind * 0.1 * gust * gust, 760 + 420 * gust);
    this.to('car', m.street * clamp(1 - m.car.d / 26, 0, 1) ** 2 * (0.05 + m.car.v * 0.025), 260 + m.car.v * 55, [40 + m.car.v * 5]);
    this.to('hall', m.hall * 0.09); this.to('esc', m.escalator * 0.12);
    this.wet.gain.setTargetAtTime(m.aboard ? 0.06 : m.street > 0.5 ? 0.02 : 0.34, this.ctx.currentTime, 0.3);
    // Rail joints: a double knock every 25 m.
    if (m.aboard && m.speed > 2) { this.clack += m.speed * dt; if (this.clack > 25) { this.clack -= 25; const g = 2.2 / m.speed; for (const [q, k] of [[0, 1], [g, 0.8]]) this.burst(150, 0.07, 0.3 * k, 'lowpass', q, 90); } }
  }

  private out(g: GainNode, wet = true) { g.connect(this.dry); if (wet) g.connect(this.wet); }
  private burst(freq: number, len: number, vol: number, type: BiquadFilterType = 'bandpass', at = 0, q = 1) {
    const c = this.ctx; if (!c) return;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime + at;
    s.buffer = this.noise; f.type = type; f.frequency.value = freq; f.Q.value = type === 'lowpass' ? 0.7 : q;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0004, t + len);
    s.connect(f).connect(g); this.out(g); s.start(t, Math.random() * 2, len + 0.05);
  }
  private tone(hz: number, at: number, len: number, vol: number, type: OscillatorType = 'sine') {
    const c = this.ctx; if (!c) return;
    const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at; o.type = type; o.frequency.value = hz;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0004, t + len);
    o.connect(g); this.out(g); o.start(t); o.stop(t + len + 0.05);
  }

  step(s: Surface, run: boolean) {
    const k = (run ? 1.35 : 1) * (0.85 + Math.random() * 0.3);
    if (s === 'snow') { this.burst(1500 + Math.random() * 500, 0.13, 0.11 * k, 'bandpass', 0, 0.7); this.burst(3300, 0.09, 0.05 * k, 'bandpass', 0.035, 1.2); }
    else if (s === 'metal') { this.burst(900, 0.06, 0.13 * k, 'bandpass', 0, 3); this.tone(310, 0, 0.09, 0.02 * k, 'triangle'); }
    else if (s === 'train') this.burst(190, 0.08, 0.3 * k, 'lowpass');
    else { this.burst(420, 0.06, 0.22 * k, 'lowpass'); this.burst(2300, 0.025, 0.05 * k); }
  }
  /** Sounds of the street, softer and duller with the distance. */
  outdoors(kind: 'boom' | 'bell' | 'wings', d: number) {
    if (kind === 'boom') { this.burst(75 + Math.random() * 35, 1.5, 0.55, 'lowpass'); this.burst(240, 0.5, 0.12, 'lowpass', 0.02); for (let i = 0; i < 9; i++) this.burst(2200 + Math.random() * 1500, 0.035, 0.018, 'bandpass', 0.5 + Math.random() * 0.9, 2); }
    else if (kind === 'bell') { const k = 1.6 / (1 + (d / 28) ** 1.6), base = 196; [[0, 1], [1.5, 1], [3, 1], [4.5, 1.335], [5.1, 1.5], [5.7, 2], [6.3, 1.5], [6.9, 1.335], [7.5, 1], [8.1, 1.5], [8.7, 2], [9.6, 1]].forEach(([at, f]) => { for (const [h, v, l] of [[0.5, 0.5, 5], [1, 1, 3.6], [1.19, 0.55, 2.4], [1.5, 0.35, 1.8], [2, 0.5, 1.4], [2.66, 0.2, 0.8], [4.1, 0.1, 0.35]]) this.tone(base * f * h, at, l, 0.045 * k * v); }); }
    else if (d < 22) for (let i = 0; i < 16; i++) this.burst(620 + Math.random() * 500, 0.05, 0.11 * (1 - d / 22), 'bandpass', i * 0.052 + Math.random() * 0.03, 1.4);
  }
  /** Down the ice: a long hiss that gets higher with the speed, and a soft landing in the snow. */
  glide() { for (let i = 0; i < 9; i++) { const k = Math.sin((Math.PI * (i + 1)) / 10); this.burst(700 + 900 * k, 0.5, 0.13 * k, 'bandpass', i * 0.36, 0.8); this.burst(170, 0.45, 0.24 * k, 'lowpass', i * 0.36); } this.burst(1200, 0.4, 0.12, 'bandpass', 3.5, 0.6); }
  gong() { [523.25, 659.25, 783.99].forEach((h, i) => { this.tone(h, i * 0.23, 1.3, 0.09); this.tone(h * 2, i * 0.23, 0.7, 0.02); }); }
  /** vol falls with the distance to the train. */
  doors(open: boolean, vol: number) { if (vol < 0.02) return; this.burst(2600, 0.45, 0.1 * vol, 'highpass'); this.burst(300, 0.12, 0.45 * vol, 'lowpass', open ? 1.35 : 1.5); }
  warn(vol: number) { for (let i = 0; i < 3; i++) { this.tone(988, i * 0.28, 0.16, 0.09 * vol, 'triangle'); this.tone(784, i * 0.28 + 0.13, 0.16, 0.08 * vol, 'triangle'); } }
  ok() { this.tone(880, 0, 0.12, 0.12); this.tone(1318, 0.1, 0.25, 0.12); this.burst(500, 0.12, 0.2, 'lowpass', 0.14); }
  deny() { this.tone(220, 0, 0.22, 0.13, 'square'); this.tone(196, 0.25, 0.32, 0.13, 'square'); }
  click() { this.burst(1800, 0.03, 0.12); this.tone(640, 0, 0.05, 0.04); }
  coins() { for (let i = 0; i < 4; i++) { this.tone(2300 + Math.random() * 1500, i * 0.07 + Math.random() * 0.03, 0.18, 0.05, 'triangle'); } }
  print() { for (let i = 0; i < 9; i++) this.burst(1300, 0.05, 0.08, 'bandpass', i * 0.075, 4); }
}

/** Russian voices of browsers, the most natural ones first. */
const VOICES = [/natural/i, /google/i, /milena|irina/i];

/** Announcements: speech when the browser has a Russian voice, subtitles always. */
export class Voice {
  enabled = true;
  volume = 0.8;
  private voice: SpeechSynthesisVoice | null = null;
  constructor() { if (typeof speechSynthesis === 'undefined') return; const f = () => { const v = speechSynthesis.getVoices().filter((q) => q.lang.toLowerCase().startsWith('ru')); this.voice = VOICES.map((r) => v.find((q) => r.test(q.name))).find((q) => q) ?? v[0] ?? null; }; f(); speechSynthesis.addEventListener?.('voiceschanged', f); }
  say(text: string) {
    if (!this.enabled || !this.voice || this.volume <= 0) return;
    speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text.replaceAll('«', '').replaceAll('»', '')); u.voice = this.voice; u.lang = 'ru-RU'; u.rate = 0.97; u.pitch = 1.02; u.volume = Math.min(1, this.volume); speechSynthesis.speak(u);
  }
  stop() { if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel(); }
}
