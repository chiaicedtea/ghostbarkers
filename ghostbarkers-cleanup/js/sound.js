// Calm music and soft sounds, all made live with Web Audio (no files to load). The tune is original.
// Each part of the room that wakes up adds a layer: chords, bass, brushes, music box, sparkle.
const f = m => 440 * Math.pow(2, (m - 69) / 12);
const CH = [[53, 60, 64, 67, 72], [52, 59, 62, 67, 71], [50, 57, 60, 65, 69], [55, 59, 65, 69, 74], [53, 60, 64, 69, 72], [52, 56, 62, 68, 71], [57, 60, 64, 67, 72], [55, 58, 62, 65, 72]];
const BASS = [41, 40, 38, 43, 41, 40, 45, 43];
const TUNE = [[76, , , 79, , , 76, , 72, , , , , , , ,], [74, , , 71, , , , , 67, , , , , , , ,], [72, , , 76, , , 77, , 76, , , 72, , , , ,], [74, , , , , , 71, , , , , , , , , ,],
  [76, , , 79, , , 84, , 83, , , 79, , , , ,], [80, , , 76, , , , , 74, , , , , , , ,], [72, , , 76, , , 79, , 76, , , , 74, , , ,], [72, , , , , , , , , , , , , , , ,]];
export class Sound {
  constructor() { this.muted = false; this.layer = 0; this.step = 0; this.bpm = 72; }
  init() {
    if (!this.c) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const c = this.c = new A(), g = v => { const n = c.createGain(); n.gain.value = v; return n; };
      this.out = g(this.muted ? 0 : 0.9); const cp = c.createDynamicsCompressor(); cp.threshold.value = -16; cp.ratio.value = 3; this.out.connect(cp); cp.connect(c.destination);
      this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 700; this.mus = g(0.95); this.mus.connect(this.lp); this.lp.connect(this.out); this.sfx = g(0.8); this.sfx.connect(this.out);
      const nb = this.nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), a = nb.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
      // a small warm room echo
      const ir = c.createBuffer(2, c.sampleRate * 1.8, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); let l = 0; for (let i = 0; i < d.length; i++) { l += ((Math.random() * 2 - 1) - l) * 0.35; d[i] = l * Math.pow(1 - i / d.length, 3); } }
      this.rev = c.createConvolver(); this.rev.buffer = ir; const rg = g(0.55); this.rev.connect(rg); rg.connect(this.out); const s1 = g(0.35), s2 = g(0.30); this.lp.connect(s1); s1.connect(this.rev); this.sfx.connect(s2); s2.connect(this.rev);
      // vacuum: soft air with a low hum; petting: a purr
      const loop = (type, fr, q) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), v = g(0); s.buffer = nb; s.loop = true; b.type = type; b.frequency.value = fr; b.Q.value = q; s.connect(b); b.connect(v); v.connect(this.sfx); s.start(); return { b, v }; };
      this.air = loop('bandpass', 420, 1.1); this.slurp = loop('bandpass', 900, 6); this.water = loop('highpass', 1800, 0.4); this.scrub = loop('bandpass', 2600, 1.6); this.fire = loop('lowpass', 240, 0.5);
      this.hum = g(0); const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = 98; o.connect(this.hum); this.hum.connect(this.sfx); o.start();
      this.pur = g(0); const p = loop('lowpass', 170, 1.5), am = g(0.5), lfo = c.createOscillator(); lfo.type = 'sawtooth'; lfo.frequency.value = 24; p.v.gain.value = 1; p.v.disconnect(); p.v.connect(am); lfo.connect(am.gain); am.connect(this.pur); this.pur.connect(this.sfx); lfo.start(); }
    if (this.c.state !== 'running') this.c.resume().catch(() => {});
  }
  get t() { return this.c ? this.c.currentTime : 0; }
  to(p, v, k = 0.06) { this.c && p.setTargetAtTime(v, this.t, k); }
  mute(m) { this.muted = m; if (this.c) this.to(this.out.gain, m ? 0 : 0.9); }
  hide(h) { if (this.c) h ? this.c.suspend().catch(() => {}) : this.c.resume().catch(() => {}); }
  start() { this.init(); if (this.timer || !this.c) return; this.next = this.t + 0.1; this.timer = setInterval(() => this.tick(), 40); }
  open(k) { this.c && this.to(this.lp.frequency, 700 + k * k * 9000, 0.8); }   // the music clears up as the room does
  note(type, m, t, dur, vol, dest = this.mus, atk = 0.008, m2 = m) { if (!this.c || this.c.state !== 'running') return; const c = this.c, o = c.createOscillator(), g = c.createGain(); t = Math.max(t, c.currentTime); o.type = type; o.frequency.setValueAtTime(f(m), t); if (m2 !== m) o.frequency.exponentialRampToValueAtTime(f(m2), t + dur * 0.8);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + atk); g.gain.exponentialRampToValueAtTime(0.0004, t + dur); o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05); }
  puff(t, dur, vol, type, fr, q = 1, dest = this.sfx, fr2 = fr) { if (!this.c || this.c.state !== 'running') return; const c = this.c, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); t = Math.max(t, c.currentTime); s.buffer = this.nb; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(fr, t); b.frequency.exponentialRampToValueAtTime(fr2, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0004, t + dur); s.connect(b); b.connect(g); g.connect(dest); s.start(t, Math.random()); s.stop(t + dur + 0.03); }
  keys(m, t, dur, vol) { this.note('sine', m, t, dur, vol, this.mus, 0.012); this.note('sine', m + 12, t, dur * 0.45, vol * 0.28, this.mus, 0.006); this.note('triangle', m, t, dur * 0.7, vol * 0.25, this.mus, 0.012); }
  tick() { if (!this.c || this.c.state !== 'running') return; const d = 60 / this.bpm / 4; if (this.next < this.t - 0.4) this.next = this.t + 0.05; while (this.next < this.t + 0.18) { this.play(this.step, this.next + (this.step % 2 ? d * 0.16 : 0), d); this.next += d; this.step = (this.step + 1) % 128; } }
  play(s, t, d) { const k = s % 16, bar = s >> 4, c = CH[bar], L = this.layer, h = () => (Math.random() - 0.5) * 0.018;
    if (k === 0) c.forEach((m, i) => this.keys(m, t + i * 0.022 + h() + 0.01, 3.2, i ? 0.075 : 0.10)); if (k === 10) c.slice(1, 4).forEach((m, i) => this.keys(m, t + i * 0.015, 1.4, 0.04));
    if (L > 0 && (k === 0 || k === 7 || k === 10)) this.note('triangle', BASS[bar] + (k === 10 ? 7 : 0), t, k ? 0.5 : 1.1, 0.24, this.mus, 0.02);
    if (L > 1) { if (k === 0 || k === 9) this.note('sine', 45, t, 0.22, 0.34, this.mus, 0.005, 28); if (k === 4 || k === 12) this.puff(t, 0.20, 0.085, 'bandpass', 1700, 0.6, this.mus); if (k % 2 === 0) this.puff(t, 0.05, k % 4 ? 0.032 : 0.018, 'highpass', 6500, 0.6, this.mus); }
    if (L > 2 && TUNE[bar][k]) { const m = TUNE[bar][k] + 12; this.note('sine', m, t + h() + 0.01, 1.3, 0.075); this.note('sine', m + 19, t, 0.35, 0.014); this.note('sine', m + 0.06, t + 0.01, 1.0, 0.03); }
    if (L > 3 && k % 4 === 2) this.note('sine', c[1 + ((k >> 2) + bar) % 4] + 24, t, 0.7, 0.022);
    if (Math.random() < 0.22) this.puff(t + Math.random() * d, 0.012, 0.02, 'highpass', 3000, 1, this.mus);   // record crackle
  }
  // ---- Hands ----
  vac(on, got = 0, sp = 0) { if (!this.c) return; this.to(this.air.v.gain, on ? 0.10 : 0, 0.09); this.to(this.air.b.frequency, 380 + sp * 260, 0.1); this.to(this.hum.gain, on ? 0.035 : 0, 0.09); const w = on ? Math.min(1, got) : 0; this.to(this.slurp.v.gain, w * 0.30, 0.05); this.to(this.slurp.b.frequency, 520 + 420 * Math.abs(Math.sin(this.t * 9)) + sp * 300, 0.03); }
  rub(k) { this.c && this.to(this.scrub.v.gain, k * 0.10, 0.05); }
  rain(k) { this.c && this.to(this.water.v.gain, k * 0.055, 0.08); }
  purr(k) { this.c && this.to(this.pur.gain, k * 0.9, 0.12); }
  hearth(k) { this.c && this.to(this.fire.v.gain, k * 0.10, 0.8); }
  // ---- Moments. All notes belong to the music's scale, so nothing ever clashes. ----
  chime(n = 0) { const s = [72, 76, 79, 84, 86, 88, 91, 96], b = n % 4; [0, 1, 2, 3].forEach(i => this.note('sine', s[b + i], this.t + i * 0.085, 1.5, 0.12 - i * 0.012, this.sfx)); }
  pop() { const m = [72, 74, 76, 79, 81, 84][Math.random() * 6 | 0]; this.note('sine', m - 16, this.t, 0.16, 0.20, this.sfx, 0.004, m); this.puff(this.t, 0.07, 0.07, 'bandpass', 1300, 2, this.sfx, 2600); }
  plop() { this.note('sine', 48, this.t, 0.2, 0.3, this.sfx, 0.004, 66); this.puff(this.t, 0.3, 0.16, 'lowpass', 1200, 1, this.sfx, 260); }
  mew(p = 0) { const c = this.c; if (!c || c.state !== 'running') return; const t = this.t, o = c.createOscillator(), b = c.createBiquadFilter(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f(70 + p), t); o.frequency.linearRampToValueAtTime(f(77 + p), t + 0.14); o.frequency.linearRampToValueAtTime(f(71 + p), t + 0.46); b.type = 'bandpass'; b.Q.value = 2.4; b.frequency.setValueAtTime(800, t); b.frequency.linearRampToValueAtTime(1900, t + 0.18); b.frequency.linearRampToValueAtTime(750, t + 0.46); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.17, t + 0.07); g.gain.exponentialRampToValueAtTime(0.001, t + 0.5); o.connect(b); b.connect(g); g.connect(this.sfx); o.start(t); o.stop(t + 0.55); }
  woof(p = 0) { [0, 0.16].forEach(o => { this.note('triangle', 60 + p, this.t + o, 0.13, 0.22, this.sfx, 0.006, 52 + p); this.puff(this.t + o, 0.07, 0.06, 'bandpass', 1100, 2); }); }
  suck() { this.puff(this.t, 0.75, 0.13, 'bandpass', 320, 1.6, this.sfx, 2600); [67, 72, 76, 79].forEach((m, i) => this.note('sine', m, this.t + 0.35 + i * 0.07, 0.8, 0.09, this.sfx)); }
  put() { this.note('triangle', 60, this.t, 0.10, 0.2, this.sfx, 0.004, 54); this.chime(1); }
  shake() { for (let i = 0; i < 9; i++) this.puff(this.t + i * 0.085, 0.08, 0.10, 'bandpass', 1500 + (i % 2) * 700, 1.2); }
  fluff() { this.puff(this.t, 0.5, 0.16, 'bandpass', 500, 0.8, this.sfx, 3200); [72, 76, 79, 84, 88].forEach((m, i) => this.note('sine', m, this.t + 0.1 + i * 0.06, 1.4, 0.10, this.sfx)); }
  tap() { this.note('sine', 79, this.t, 0.12, 0.13, this.sfx, 0.004); }
  snap() { this.puff(this.t, 0.05, 0.2, 'highpass', 2500, 1); this.puff(this.t + 0.09, 0.07, 0.15, 'highpass', 1800, 1); }
}
