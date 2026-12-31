// Original music and sound effects, all made live with Web Audio (no files to load).
import { playTune } from './tune.js';
import { MUSIC } from './config.js';
const f = m => 440 * Math.pow(2, (m - 69) / 12);
export class Sound {
  constructor() { this.muted = false; this.level = 0; this.zoom = false; this.bpm = 116; this.playing = false; this.step = 0; }
  init(wake = true) {
    try {
      if (!this.c) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const c = this.c = new A(); this.out = c.createGain(); this.out.gain.value = this.muted ? 0 : 0.8; const cp = c.createDynamicsCompressor(); cp.threshold.value = -14; cp.ratio.value = 5; this.out.connect(cp); cp.connect(c.destination);
        this.mus = c.createGain(); this.mus.gain.value = 0.42; this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 18000; this.mus.connect(this.lp); this.lp.connect(this.out); this.sfx = c.createGain(); this.sfx.gain.value = 0.75; this.sfx.connect(this.out);
        const d = c.createDelay(0.6); d.delayTime.value = 0.26; const fb = c.createGain(); fb.gain.value = 0.3; c.onstatechange = () => this.onwake && this.onwake(); this.dly = c.createGain(); this.dly.gain.value = 0.25; this.dly.connect(d); d.connect(fb); fb.connect(d); d.connect(this.mus);
        const n = this.nb = c.createBuffer(1, c.sampleRate, c.sampleRate), a = n.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; }
      if (wake && this.c.state !== 'running' && this.c.state !== 'closed') this.c.resume().then(() => { const q = this.after; this.after = null; q && q(); }).catch(() => {});
    } catch (e) {}
  }
  get awake() { return !!this.c && this.c.state === 'running'; }
  calm(on) { if (this.c) this.mus.gain.setTargetAtTime(on ? 0.3 : 0.42, this.c.currentTime, 0.15); }   // softer on the menu
  soon(f) { this.c && this.c.state !== 'running' ? (this.after = f) : f(); }   // play once the sound engine is awake
  mute(m) { this.muted = m; if (this.c) this.out.gain.setTargetAtTime(m ? 0 : 0.8, this.c.currentTime, 0.03); }
  hide() { if (this.c && this.c.state === 'running') this.c.suspend().catch(() => {}); }
  muffle(on) { if (this.c) this.lp.frequency.setTargetAtTime(on ? 480 : 18000, this.c.currentTime, 0.12); }
  tone(type, m0, m1, dur, vol, t = 0, dest = this.sfx, q = 0, cut = 0) {
    if (!this.c || this.c.state !== 'running') return; const c = this.c, now = Math.max(c.currentTime, t || c.currentTime), o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f(m0), now); if (m1 !== m0) o.frequency.exponentialRampToValueAtTime(f(m1), now + dur * 0.8);
    g.gain.setValueAtTime(0.0001, now); g.gain.linearRampToValueAtTime(vol, now + 0.006); g.gain.exponentialRampToValueAtTime(0.0008, now + dur); let n = o; if (cut) { const l = c.createBiquadFilter(); l.type = 'lowpass'; l.Q.value = q; l.frequency.setValueAtTime(cut, now); l.frequency.exponentialRampToValueAtTime(Math.max(120, cut * 0.18), now + dur); o.connect(l); n = l; } n.connect(g); g.connect(dest); o.start(now); o.stop(now + dur + 0.03); return g;
  }
  noise(dur, vol, type, fr, q = 1, t = 0, dest = this.sfx, fr2 = fr) { if (!this.c || this.c.state !== 'running') return; const c = this.c, now = Math.max(c.currentTime, t || c.currentTime), s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.nb; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(fr, now); b.frequency.exponentialRampToValueAtTime(fr2, now + dur); g.gain.setValueAtTime(vol, now); g.gain.exponentialRampToValueAtTime(0.0008, now + dur); s.connect(b); b.connect(g); g.connect(dest); s.start(now, Math.random() * 0.5); s.stop(now + dur + 0.02); }
  // ---- Music: a bouncy street-funk loop in D minor. Layers stack up as the run heats up. ----
  start() { this.init(!document.hidden); if (this.playing || !this.c) return; this.playing = true; this.step = 0; this.next = this.c.currentTime + 0.06; this.timer = setInterval(() => this.tick(), 25); }
  stop() { this.playing = false; clearInterval(this.timer); }
  tick() { if (!this.c || this.c.state !== 'running') return; if (this.next < this.c.currentTime - 0.4) this.next = this.c.currentTime + 0.05; while (this.next < this.c.currentTime + 0.13) { const d = 60 / (this.bpm * (this.zoom ? 1.18 : 1)) / 4; this.play(this.step, this.next + (this.step % 2 ? d * 0.12 : 0), d); this.next += d; this.step = (this.step + 1) % 128; } }
  play(s, t, d) {
    if (MUSIC === 'classic') return playTune(this, s, t - (s % 2 ? d * 0.12 : 0), d);
    const k = s % 16, bar = (s >> 4) % 8, L = this.level, up = this.zoom ? 3 : 0, m = this.mus, root = [38, 38, 43, 41, 38, 38, 46, 45][bar] + up, minor = [1, 1, 1, 0, 1, 1, 0, 0][bar];
    if (k % 4 === 0 || (L > 1 && k === 14 && bar % 2)) { this.tone('sine', 50, 26, 0.17, 0.8, t, m); } // kick
    if (L > 0 && (k === 4 || k === 12)) { this.noise(0.15, 0.36, 'bandpass', 1900, 0.8, t, m); this.tone('triangle', 58, 46, 0.09, 0.25, t, m); }
    if (k % 2 === 0 || L > 2) this.noise(k % 4 === 2 ? 0.07 : 0.028, k % 4 === 2 ? 0.13 : 0.06, 'highpass', 8000, 0.7, t, m);
    if (L > 1 && (k === 3 || k === 6 || k === 11)) this.tone('sine', 86 + (k === 6 ? 5 : 0), 80, 0.06, 0.12, t, m); // conga
    const b = [0, -1, 12, -1, -1, 0, -1, 7, -1, 10, 12, -1, 0, -1, 7, 10][k]; if (b >= 0) { this.tone('sawtooth', root + b, root + b, d * 1.35, 0.34, t, m, 7, 1500 + L * 350); this.tone('sine', root + b, root + b, d * 1.5, 0.3, t, m); }
    if (L > 0 && [2, 5, 10, 13].includes(k)) [12, minor ? 15 : 16, 19, 22].forEach(n => this.tone('square', root + 12 + n, root + 12 + n, 0.075, 0.042, t, m, 3, 3600)); // chop chords
    const hook = [[74, , , 77, , , 79, , 81, , 79, , 77, , 74, ,], [, , 72, , 74, , , , , , , , 69, , 72, ,], [74, , , 77, , , 79, , 82, , 81, , 79, , 77, ,], [81, , , , 79, , 77, , 76, , , , , , , ,]][bar % 4];
    if (L > 1 && hook[k]) { const g = this.tone('sawtooth', hook[k] + up, hook[k] + up, d * 1.9, 0.10, t, m, 2, 4200); this.tone('square', hook[k] + up + 0.08, hook[k] + up + 0.08, d * 1.7, 0.05, t, m, 2, 3000); g && g.connect(this.dly); }
    if ((L > 2 || this.zoom) && k % 2 === 0) { const a = [0, minor ? 3 : 4, 7, 12, 7, 12, minor ? 15 : 16, 12][k / 2]; const g = this.tone('triangle', root + 36 + a, root + 36 + a, d * 1.2, 0.09, t, m); g && g.connect(this.dly); }
  }
  // ---- Effects ----
  bark(p = 0) { p += this.voice || 0; [0, 0.13].forEach((o, i) => { const t = (this.c?.currentTime || 0) + o + 0.001; this.tone('sawtooth', 62 + p + i * 2, 72 + p, 0.06, 0.3, t, this.sfx, 5, 2600); this.tone('sawtooth', 72 + p, 57 + p, 0.10, 0.24, t + 0.04, this.sfx, 5, 2100); this.noise(0.07, 0.12, 'bandpass', 1500, 2, t); }); }
  bust(combo) { const sc = [0, 3, 5, 7, 10], n = Math.min(combo, 24), m = 69 + sc[n % 5] + 12 * Math.floor(n / 5) * 0.5; const t = this.c?.currentTime || 0; this.tone('triangle', m, m, 0.16, 0.28, t); this.tone('triangle', m + 7, m + 7, 0.18, 0.2, t + 0.05); this.tone('sine', 52, 30, 0.14, 0.4, t); this.noise(0.12, 0.2, 'bandpass', 2600, 1, t, this.sfx, 600); }
  bone(n) { const m = 81 + [0, 2, 4, 7, 9, 12, 14, 16][Math.min(n, 7)]; this.tone('sine', m, m, 0.10, 0.17); this.tone('sine', m + 12, m + 12, 0.07, 0.07); }
  jump() { this.tone('sine', 57, 74, 0.17, 0.22); this.noise(0.12, 0.08, 'bandpass', 900, 1, 0, this.sfx, 2600); }
  swish() { this.noise(0.11, 0.12, 'bandpass', 1200, 1.4, 0, this.sfx, 3800); }
  land() { this.tone('sine', 45, 30, 0.09, 0.25); }
  hit() { this.tone('sawtooth', 52, 28, 0.35, 0.42, 0, this.sfx, 4, 1800); this.noise(0.3, 0.4, 'lowpass', 1600, 1, 0, this.sfx, 200); this.tone('triangle', 82, 70, 0.22, 0.22, (this.c?.currentTime || 0) + 0.06); }
  close() { const t = this.c?.currentTime || 0; this.tone('sine', 86, 86, 0.1, 0.18, t); this.tone('sine', 93, 93, 0.14, 0.18, t + 0.06); this.noise(0.2, 0.18, 'bandpass', 700, 1, t, this.sfx, 2600); }
  gate() { [69, 74, 77, 81, 86].forEach((m, i) => this.tone('triangle', m, m, 0.3, 0.2, (this.c?.currentTime || 0) + i * 0.05)); }
  ready() { [74, 81, 86].forEach((m, i) => this.tone('square', m, m, 0.12, 0.09, (this.c?.currentTime || 0) + i * 0.07)); }
  zoomies() { this.bark(3); this.noise(0.8, 0.35, 'bandpass', 300, 1.2, 0, this.sfx, 5000); [62, 69, 74, 77, 81, 86].forEach((m, i) => this.tone('sawtooth', m, m, 0.25, 0.1, (this.c?.currentTime || 0) + i * 0.04, this.sfx, 2, 5000)); }
  smash() { this.noise(0.22, 0.4, 'lowpass', 3000, 1, 0, this.sfx, 300); this.tone('square', 55, 34, 0.14, 0.2); }
  warn() { const t = this.c?.currentTime || 0; [0, 0.15].forEach(o => this.tone('sawtooth', 76, 88, 0.12, 0.13, t + o, this.sfx, 2, 5000)); }
  meow(low = 0) { const t = this.c?.currentTime || 0; this.tone('sawtooth', 57 - low, 68 - low, 0.22, 0.3, t, this.sfx, 8, 2200); this.tone('sawtooth', 68 - low, 54 - low, 0.5, 0.28, t + 0.17, this.sfx, 8, 1900); }
  sizzle() { this.noise(0.07, 0.10, 'bandpass', 3600 + Math.random() * 1800, 2); }
  boom() { this.tone('sine', 48, 16, 0.9, 0.8); this.noise(0.9, 0.5, 'lowpass', 2400, 1, 0, this.sfx, 90); }
  launch() { this.noise(0.9, 0.35, 'bandpass', 400, 1.2, 0, this.sfx, 6000); this.tone('sine', 50, 86, 0.5, 0.3); [74, 78, 81, 86, 90].forEach((m, i) => this.tone('triangle', m, m, 0.3, 0.13, (this.c?.currentTime || 0) + 0.12 + i * 0.07)); }
  streak(n) { const t = this.c?.currentTime || 0; [0, 4, 7].forEach((o, i) => this.tone('square', 66 + n * 2 + o, 66 + n * 2 + o, 0.12, 0.09, t + i * 0.05, this.sfx, 2, 4200)); }
  clank() { this.tone('square', 64, 52, 0.07, 0.16, 0, this.sfx, 3, 2600); this.noise(0.09, 0.3, 'bandpass', 2600, 2); this.tone('sine', 43, 32, 0.12, 0.4); }
  suck(d) { const t = this.c?.currentTime || 0; this.noise(d, 0.42, 'bandpass', 350, 1.6, t, this.sfx, 5200); this.tone('sawtooth', 38, 74, d, 0.12, t, this.sfx, 6, 1800); [0, 0.45, 0.85].forEach((o, i) => { this.tone('sawtooth', 58 + i * 5, 72 + i * 5, 0.16, 0.22, t + o + 0.15, this.sfx, 8, 2400); this.tone('sawtooth', 72 + i * 5, 60 + i * 5, 0.3, 0.2, t + o + 0.3, this.sfx, 8, 2200); }); }
  stomp() { this.tone('sine', 40, 22, 0.14, 0.5); }
  mission() { [78, 83, 90].forEach((m, i) => this.tone('square', m, m, 0.16, 0.1, (this.c?.currentTime || 0) + i * 0.09)); }
  win() { [62, 66, 69, 74, 78, 81, 86].forEach((m, i) => { const t = (this.c?.currentTime || 0) + i * 0.09; this.tone('sawtooth', m, m, 0.5, 0.13, t, this.sfx, 2, 4000); this.tone('triangle', m + 12, m + 12, 0.5, 0.12, t); }); }
  lose() { [69, 67, 65, 62].forEach((m, i) => this.tone('triangle', m, m - 0.6, 0.32, 0.24, (this.c?.currentTime || 0) + i * 0.17)); }
  click() { this.tone('sine', 79, 84, 0.06, 0.2); }
  tick2(n) { this.tone('sine', 76 + n, 76 + n, 0.04, 0.12); }
  beam(on) { if (!this.c || on === this.bOn) return; this.bOn = on; const c = this.c, t = c.currentTime; if (on) { this.bg = c.createGain(); this.bg.gain.setValueAtTime(0.0001, t); this.bg.gain.linearRampToValueAtTime(0.05, t + 0.05); const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = 1100; b.Q.value = 1.2; b.connect(this.bg); this.bg.connect(this.sfx); this.bo = [45, 57.1, 64].map(m => { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f(m); o.connect(b); o.start(); return o; }); } else if (this.bg) { this.bg.gain.setTargetAtTime(0.0001, t, 0.03); this.bo.forEach(o => o.stop(t + 0.2)); } }
}
