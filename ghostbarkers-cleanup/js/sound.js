// Calm music and soft sounds, all made live with Web Audio (no files to load). The tune is original.
// Each part of the room that wakes up adds a layer: chords, bass, soft taps, music box, sparkle.
// No hiss or crackle anywhere: on a phone speaker, brushes, record crackle and running air all sound like static (owner, 2026-12-28).
// So everything that lasts is made of tones, and noise is only used for short, low, soft moments.
const f = m => 440 * Math.pow(2, (m - 69) / 12);
// One song per room. n: steps in a bar. All stay close to C and F, so chimes and pops always fit.
const SONGS = {
  apartment: { bpm: 72, n: 16, kit: true,
    ch: [[53, 60, 64, 67, 72], [52, 59, 62, 67, 71], [50, 57, 60, 65, 69], [55, 59, 65, 69, 74], [53, 60, 64, 69, 72], [52, 56, 62, 68, 71], [57, 60, 64, 67, 72], [55, 58, 62, 65, 72]], bass: [41, 40, 38, 43, 41, 40, 45, 43],
    tune: [{ 0: 76, 3: 79, 6: 76, 8: 72 }, { 0: 74, 3: 71, 8: 67 }, { 0: 72, 3: 76, 6: 77, 8: 76, 11: 72 }, { 0: 74, 6: 71 }, { 0: 76, 3: 79, 6: 84, 8: 83, 11: 79 }, { 0: 80, 3: 76, 8: 74 }, { 0: 72, 3: 76, 6: 79, 8: 76, 12: 74 }, { 0: 72 }] },
  // a slow waltz on an old theater piano
  theater: { bpm: 80, n: 12, waltz: true,
    ch: [[53, 60, 64, 69], [50, 57, 60, 65], [55, 58, 62, 65], [52, 58, 60, 67], [57, 60, 64, 67], [50, 57, 60, 65], [55, 58, 62, 67], [53, 57, 60, 64]], bass: [41, 38, 43, 36, 45, 38, 36, 41],
    tune: [{ 0: 72, 4: 76, 8: 77 }, { 0: 76, 6: 74, 8: 72 }, { 0: 70, 4: 74, 8: 77 }, { 0: 76 }, { 0: 79, 4: 76, 8: 72 }, { 0: 74, 6: 77, 8: 74 }, { 0: 72, 4: 70, 8: 67 }, { 0: 69 }] },
  // morning air: plucked notes like a thumb piano, long quiet chords
  garden: { bpm: 63, n: 16, pluck: true,
    ch: [[60, 64, 67, 74], [57, 64, 67, 72], [53, 60, 64, 69], [55, 62, 67, 72], [52, 59, 67, 74], [53, 60, 64, 67], [57, 60, 64, 71], [55, 60, 62, 67]], bass: [48, 45, 41, 43, 40, 41, 45, 43],
    tune: [{ 0: 76, 6: 79, 10: 81 }, { 2: 79, 8: 76 }, { 0: 72, 6: 76, 10: 77 }, { 2: 74, 8: 67 }, { 0: 79, 6: 83, 10: 81 }, { 2: 79, 8: 76 }, { 0: 72, 4: 74, 8: 76 }, { 0: 74 }] },
  // a late platform: a double bass walks up and down under soft vibes
  station: { bpm: 84, n: 16, walk: true,
    ch: [[50, 60, 65, 69, 76], [55, 59, 65, 69, 76], [48, 59, 64, 67, 74], [57, 60, 64, 67, 71], [50, 60, 65, 69, 72], [52, 59, 62, 67, 74], [53, 57, 64, 67, 72], [55, 60, 65, 69, 74]], bass: [38, 43, 36, 45, 38, 40, 41, 43], step: [[0, 3, 7, 5], [0, 4, 7, 2], [0, 4, 7, 9], [0, 3, 7, -2], [0, 3, 7, 9], [0, 3, 7, 5], [0, 4, 7, 4], [0, 2, 5, 7]],
    tune: [{ 0: 77, 6: 76, 10: 72 }, { 2: 74, 8: 71 }, { 0: 72, 3: 74, 6: 76, 10: 79 }, { 4: 76 }, { 0: 81, 6: 79, 10: 77 }, { 2: 79, 8: 74 }, { 0: 76, 3: 77, 6: 76, 10: 72 }, { 2: 74 }] },
  // a small guitar that sways, for warm ovens and a snowy street
  bakery: { bpm: 96, n: 16, bossa: true,
    ch: [[60, 64, 67, 71], [57, 60, 64, 67], [62, 65, 69, 72], [59, 62, 65, 67], [64, 67, 71, 74], [57, 60, 67, 69], [53, 57, 60, 64], [55, 59, 62, 65]], bass: [36, 45, 38, 43, 40, 45, 41, 43],
    tune: [{ 0: 79, 4: 76, 7: 79, 10: 83 }, { 0: 81, 6: 76 }, { 2: 77, 5: 81, 8: 84, 12: 81 }, { 0: 79 }, { 0: 83, 4: 79, 7: 76, 10: 79 }, { 0: 76, 6: 72, 10: 74 }, { 2: 72, 5: 76, 8: 81, 12: 79 }, { 0: 74, 8: 71 }] } };
export class Sound {
  constructor() { this.muted = false; this.layer = 0; this.step = 0; this.tune('apartment'); }
  init() {
    if (!this.c) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const c = this.c = window.AC || new A({ latencyHint: matchMedia('(pointer: coarse)').matches ? 0.12 : 'interactive' }), g = v => { const n = c.createGain(); n.gain.value = v; return n; }; this.last = new Map();   // phones get a longer sound buffer: with the shortest one a busy moment tears the sound, and that crackles
      this.out = g(this.muted ? 0 : 0.9); const cp = c.createDynamicsCompressor(); cp.threshold.value = -12; cp.ratio.value = 2.5; cp.attack.value = 0.02; cp.release.value = 0.35; const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = matchMedia('(pointer: coarse)').matches ? 105 : 45; hp.Q.value = 0.6; this.out.connect(hp); hp.connect(cp); cp.connect(c.destination);   // deep notes make a phone's small speaker rattle, and a fast limiter makes them buzz
      this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 700; this.mus = g(0); this.mus.connect(this.lp); this.lp.connect(this.out); this.sfx = g(0.8); this.sfx.connect(this.out);
      const nb = this.nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), a = nb.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
      // a small warm room echo
      const ir = c.createBuffer(2, c.sampleRate * 1.8, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); let l = 0; for (let i = 0; i < d.length; i++) { l += ((Math.random() * 2 - 1) - l) * 0.35; d[i] = l * Math.pow(1 - i / d.length, 3); } }
      this.rev = c.createConvolver(); this.rev.buffer = ir; const rg = g(0.55); this.rev.connect(rg); rg.connect(this.out); const s1 = g(0.35), s2 = g(0.30); this.lp.connect(s1); s1.connect(this.rev); this.sfx.connect(s2); s2.connect(this.rev);
      // the beam: a warm hum of three tones that breathes. Sponge and shower: soft, low air. Petting: a purr
      const loop = (fr, q) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), b2 = c.createBiquadFilter(), v = g(0); s.buffer = nb; s.loop = true; b.type = 'bandpass'; b.frequency.value = fr; b.Q.value = q; b2.type = 'lowpass'; b2.frequency.value = fr * 1.6; s.connect(b); b.connect(b2); b2.connect(v); v.connect(this.sfx); s.start(); return v; }, osc = (type, fr, to) => { const o = c.createOscillator(); o.type = type; o.frequency.value = fr; o.connect(to); o.start(); return o; };
      this.water = loop(620, 0.6); this.scrub = loop(520, 0.9);
      this.hum = g(0); const breath = g(0.8), sway = g(0.2); osc('sine', 0.7, sway); sway.connect(breath.gain); breath.connect(this.hum); this.hum.connect(this.sfx); this.humT = [['triangle', 98, 1], ['sine', 196.4, 0.55], ['sine', 293.6, 0.30]].map(([k, fr, v]) => { const q = g(v); q.connect(breath); return osc(k, fr, q); });
      this.pur = g(0); const am = g(0.5), lfo = g(0.5); osc('sine', 23, lfo); lfo.connect(am.gain); [['triangle', 69, 0.55], ['triangle', 138.5, 0.30], ['sine', 208, 0.16]].forEach(([k, fr, v]) => { const q = g(v); q.connect(am); osc(k, fr, q); }); am.connect(this.pur); this.pur.connect(this.sfx); }
    if (this.c.state !== 'running') this.c.resume().catch(() => {});
  }
  get t() { return this.c ? this.c.currentTime : 0; }
  to(p, v, k = 0.06) { if (!this.c || Math.abs((this.last.get(p) ?? NaN) - v) <= Math.abs(v) * 0.02) return; this.last.set(p, v); p.setTargetAtTime(v, this.t, k); }   // only when something changes: this is called on every frame
  mute(m) { this.muted = m; if (this.c) this.to(this.out.gain, m ? 0 : 0.9); }
  hide(h) { if (this.c) h ? this.c.suspend().catch(() => {}) : this.c.resume().catch(() => {}); }
  start() { this.init(); if (this.timer || !this.c) return; this.next = this.t + 0.1; this.timer = setInterval(() => this.tick(), 40); }
  open(k) { this.c && this.to(this.lp.frequency, 700 + k * k * 9000, 0.8); }   // the music clears up as the room does
  note(type, m, t, dur, vol, dest = this.mus, atk = 0.008, m2 = m) { if (!this.c || this.c.state !== 'running') return; const c = this.c, o = c.createOscillator(), g = c.createGain(); t = Math.max(t, c.currentTime); o.type = type; o.frequency.setValueAtTime(f(m), t); if (m2 !== m) o.frequency.exponentialRampToValueAtTime(f(m2), t + dur * 0.8);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + atk); g.gain.exponentialRampToValueAtTime(0.0004, t + dur); o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05); }
  puff(t, dur, vol, type, fr, q = 1, dest = this.sfx, fr2 = fr) { if (!this.c || this.c.state !== 'running') return; const c = this.c, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); t = Math.max(t, c.currentTime); s.buffer = this.nb; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(fr, t); b.frequency.exponentialRampToValueAtTime(fr2, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0004, t + dur); s.connect(b); b.connect(g); g.connect(dest); s.start(t, Math.random()); s.stop(t + dur + 0.03); }
  low(m, t, dur, vol, atk) { this.note('sine', m, t, dur, vol, this.mus, atk); this.note('sine', m + 12, t, dur * 0.8, vol * 0.42, this.mus, atk); }   // a round bass: the upper tone carries it on a phone
  wood(m, t, vol, dest = this.mus) { this.note('sine', m, t, 0.07, vol, dest, 0.003, m - 3); this.note('sine', m + 16, t, 0.03, vol * 0.3, dest, 0.002); }   // a soft tap on wood, in place of brushes and cymbals
  keys(m, t, dur, vol) { this.note('sine', m, t, dur, vol, this.mus, 0.012); this.note('sine', m + 12, t, dur * 0.45, vol * 0.28, this.mus, 0.006); this.note('triangle', m, t, dur * 0.7, vol * 0.25, this.mus, 0.012); }
  tick() { if (!this.c || this.c.state !== 'running') return; if (!this.faded) { this.faded = true; this.next = this.t + 0.05; this.mus.gain.setTargetAtTime(this.quiet ? 0.16 : 0.95, this.t, 0.9); }   // the music comes in gently
    const d = 60 / this.bpm / 4; if (this.next < this.t - 0.4) this.next = this.t + 0.05; while (this.next < this.t + 0.3) { this.play(this.step, this.next + (this.step % 2 ? d * 0.16 : 0), d); this.next += d; this.step = (this.step + 1) % (this.song.n * 8); } }
  // Change the song: the new one starts from its first bar
  tune(id) { this.fun = 0; this.song = SONGS[id] || SONGS.apartment; this.bpm = this.song.bpm; this.step = 0; this.amb = {}; }
  play(s, t, d) { const S = this.song, n = S.n, k = s % n, bar = (s / n | 0) % S.ch.length, c = S.ch[bar], L = this.layer, h = () => (Math.random() - 0.5) * 0.018, tn = S.tune[bar][k];
    if (S.waltz) { if (k === 0) this.keys(c[0], t + 0.01, 2.6, 0.10); if (k === 4 || k === 8) c.slice(1).forEach((m, i) => this.keys(m, t + i * 0.018 + 0.01, 1.3, k === 4 ? 0.058 : 0.046)); }
    else if (S.walk) { if (k === 0 || k === 10) c.slice(1).forEach((m, i) => { const v = k ? 0.026 : 0.044; this.note('sine', m, t + i * 0.03 + 0.01, k ? 1.4 : 3.4, v, this.mus, 0.02); this.note('sine', m + 12, t + i * 0.03 + 0.01, 0.8, v * 0.35, this.mus, 0.004); }); }
    else if (S.bossa) { if (k === 0 || k === 6 || k === 11) c.forEach((m, i) => { const at = t + i * 0.022 + 0.01; this.note('sine', m, at, k ? 0.85 : 1.5, k ? 0.042 : 0.060, this.mus, 0.010); this.note('triangle', m, at, 0.5, 0.012, this.mus, 0.006); this.note('sine', m + 12, at, 0.20, 0.010, this.mus, 0.004); }); }   // few, soft strums: five short ones a bar fluttered
    else if (S.pluck) { if (k === 0) c.forEach((m, i) => { this.note('sine', m, t + i * 0.05, 4.4, 0.055, this.mus, 0.5); this.note('triangle', m - 12, t, 4.2, 0.020, this.mus, 0.9); }); }
    else { if (k === 0) c.forEach((m, i) => this.keys(m, t + i * 0.022 + h() + 0.01, 3.2, i ? 0.075 : 0.10)); if (k === 10) c.slice(1, 4).forEach((m, i) => this.keys(m, t + i * 0.015, 1.4, 0.04)); }
    if (L > 0) { if (S.walk) { if (k % 4 === 0) { this.low(S.bass[bar] + S.step[bar][k / 4], t + h() + 0.01, 0.62, 0.18, 0.016); } } else if (S.bossa) { if (k === 0 || k === 8) this.low(S.bass[bar] + (k ? 7 : 0), t, 1.1, 0.16, 0.025); } else if (S.kit && (k === 0 || k === 7 || k === 10)) this.low(S.bass[bar] + (k === 10 ? 7 : 0), t, k ? 0.5 : 1.1, 0.19, 0.02); else if (k === 0) this.low(S.bass[bar], t, S.waltz ? 1.5 : 3.4, 0.16, 0.03); }
    if (L > 1) { if (S.kit) { if (k === 0 || k === 9) this.note('sine', 45, t, 0.22, 0.34, this.mus, 0.005, 28); if (k === 4 || k === 12) this.wood(67, t, 0.085); if (k % 4 === 2) this.wood(76, t, 0.028); }
      if (S.walk) { if (k % 8 === 4) this.wood(69, t, 0.055); if (k % 8 === 7) this.wood(74, t, 0.026); }
      if (S.bossa) { if (k === 4 || k === 12) this.wood(74, t, 0.034); else if (k === 7 || k === 14) this.wood(79, t, 0.018); }
      if (S.waltz && (k === 4 || k === 8)) this.wood(k === 4 ? 69 : 72, t, 0.040);
      if (S.pluck && k % 2 === 0) { const m = c[[0, 2, 1, 3, 2, 1, 3, 2][k >> 1]] + 12; this.note('sine', m, t + h() + 0.01, 0.9, 0.060, this.mus, 0.004); this.note('sine', m + 28, t, 0.10, 0.012, this.mus, 0.002); } }
    if (L > 2 && tn) { const m = tn + 12; this.note('sine', m, t + h() + 0.01, 1.3, 0.075); this.note('sine', m + 19, t, 0.35, 0.014); }   // no second, slightly higher tone here: two notes that are almost the same beat against each other, and that sounds like something vibrating
    if (L > 3 && k % 4 === 2) this.note('sine', c[1 + ((k >> 2) + bar) % (c.length - 1)] + 24, t, 0.7, 0.022);
    if (this.fun) { // the party at the end: a soft beat, claps and a bright run of notes on top of the room's own song
      const q = 4, b = k / q | 0; if (k % q === 0 && (!S.waltz || b === 0)) this.note('sine', 48, t, 0.24, 0.42, this.mus, 0.004, 29); if (S.waltz ? k % q === 0 && b : k === 4 || k === 12) { this.puff(t, 0.10, 0.11, 'bandpass', 850, 1.2, this.mus); this.wood(67, t, 0.10); this.wood(72, t + 0.012, 0.05); } if (k % 4 === 2) this.wood(84, t, 0.035);
      if (k % 2 === 0) { const m = c[1 + (k / 2) % (c.length - 1)] + 12 + (k % 8 === 6 ? 12 : 0); this.note('triangle', m, t + 0.005, 0.32, 0.040, this.mus, 0.004); } if (k % q === 2) this.note('triangle', S.bass[bar] + 12, t, 0.18, 0.12, this.mus, 0.006); }
    if (this.amb.birds && Math.random() < 0.045) { const b = 88 + Math.random() * 10; for (let i = 0; i < 2 + Math.random() * 3; i++) this.note('sine', b + (i % 2) * 2, t + i * 0.12, 0.09, 0.022, this.sfx, 0.012, b + 3 - (i % 2) * 5); }
    if (this.amb.corn && Math.random() < 0.10) { const m = 64 + Math.random() * 10; this.note('sine', m, t + Math.random() * d, 0.05, 0.035, this.sfx, 0.003, m + 7); }
    if (this.amb.fire && Math.random() < 0.035) this.note('sine', 52 + Math.random() * 9, t + Math.random() * d, 0.07, 0.050, this.sfx, 0.004, 45);   // now and then a log settles
    if (this.amb.brook && Math.random() < 0.10) { const m = [67, 69, 72, 74, 76, 79][Math.random() * 6 | 0]; this.note('sine', m - 5, t + Math.random() * d, 0.12, 0.022, this.sfx, 0.006, m); }   // drops, not running water
  }
  // ---- Hands ----
  vac(on, got = 0, sp = 0) { if (!this.c) return; const w = on ? Math.min(1, got) : 0, up = Math.round((w * 0.5 + Math.min(1, sp) * 0.5) * 6) / 6; this.to(this.hum.gain, on ? 0.050 + w * 0.030 : 0, 0.09); this.humT.forEach((o, i) => this.to(o.frequency, [98, 196.4, 293.6][i] * (1 + up * 0.12), 0.12));
    if (w > 0.12 && this.t > (this.bub || 0)) { this.bub = this.t + 0.07 + Math.random() * 0.13 / (0.4 + w); const m = [60, 62, 64, 67, 69, 72, 74, 76][Math.random() * 8 | 0]; this.note('sine', m - 7, this.t, 0.10 + Math.random() * 0.06, 0.045 + w * 0.04, this.sfx, 0.006, m + 5); } }
  rub(k) { this.c && this.to(this.scrub.gain, Math.round(k * 5) / 5 * 0.10, 0.07); }
  rain(k) { if (!this.c) return; this.to(this.water.gain, k * 0.075, 0.10); if (k && this.t > (this.wet || 0)) { this.wet = this.t + 0.06 + Math.random() * 0.12; const m = [72, 74, 76, 79, 81, 84][Math.random() * 6 | 0]; this.note('sine', m - 5, this.t, 0.09, 0.030, this.sfx, 0.004, m); } }
  purr(k) { this.c && this.to(this.pur.gain, k * 0.30, 0.12); }
  // What the room itself sounds like: fire, brook, birds, popcorn
  room(kind) { if (kind) this.amb[kind] = true; }
  // ---- Moments. All notes belong to the music's scale, so nothing ever clashes. ----
  chime(n = 0) { const s = [72, 76, 79, 84, 86, 88, 91, 96], b = n % 4; [0, 1, 2, 3].forEach(i => this.note('sine', s[b + i], this.t + i * 0.085, 1.5, 0.12 - i * 0.012, this.sfx)); }
  pop() { const m = [72, 74, 76, 79, 81, 84][Math.random() * 6 | 0]; this.note('sine', m - 16, this.t, 0.16, 0.20, this.sfx, 0.004, m); this.puff(this.t, 0.07, 0.07, 'bandpass', 1300, 2, this.sfx, 2600); }
  plop() { this.note('sine', 48, this.t, 0.2, 0.3, this.sfx, 0.004, 66); this.puff(this.t, 0.3, 0.16, 'lowpass', 1200, 1, this.sfx, 260); }
  mew(p = 0) { const c = this.c; if (!c || c.state !== 'running') return; const t = this.t, o = c.createOscillator(), b = c.createBiquadFilter(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f(70 + p), t); o.frequency.linearRampToValueAtTime(f(77 + p), t + 0.14); o.frequency.linearRampToValueAtTime(f(71 + p), t + 0.46); b.type = 'bandpass'; b.Q.value = 2.4; b.frequency.setValueAtTime(800, t); b.frequency.linearRampToValueAtTime(1900, t + 0.18); b.frequency.linearRampToValueAtTime(750, t + 0.46); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.17, t + 0.07); g.gain.exponentialRampToValueAtTime(0.001, t + 0.5); o.connect(b); b.connect(g); g.connect(this.sfx); o.start(t); o.stop(t + 0.55); }
  woof(p = 0) { [0, 0.16].forEach(o => { this.note('triangle', 60 + p, this.t + o, 0.13, 0.22, this.sfx, 0.006, 52 + p); this.puff(this.t + o, 0.07, 0.06, 'bandpass', 1100, 2); }); }
  suck() { this.puff(this.t, 0.75, 0.13, 'bandpass', 320, 1.6, this.sfx, 1300); [67, 72, 76, 79].forEach((m, i) => this.note('sine', m, this.t + 0.35 + i * 0.07, 0.8, 0.09, this.sfx)); }
  put() { this.note('triangle', 60, this.t, 0.10, 0.2, this.sfx, 0.004, 54); this.chime(1); }
  shake() { for (let i = 0; i < 9; i++) this.puff(this.t + i * 0.085, 0.08, 0.10, 'bandpass', 700 + (i % 2) * 300, 1.2); }
  duck(k) { this.quiet = k; this.c && this.to(this.mus.gain, k ? 0.16 : 0.95, 0.5); }   // the band waits while the cats sing
  // ---- Fidgets: short, dry and soft, so they stay pleasant the hundredth time ----
  click(p = 0) { this.wood(79 + p, this.t, 0.06, this.sfx); this.note('sine', 62 + p, this.t, 0.055, 0.11, this.sfx, 0.002, 58 + p); }
  clunk() { this.note('sine', 43, this.t, 0.22, 0.42, this.sfx, 0.003, 36); this.puff(this.t, 0.06, 0.22, 'bandpass', 900, 1.4); this.wood(72, this.t + 0.045, 0.08, this.sfx); }
  horn() { [0, 0.34].forEach((d, n) => [60, 64, 67, 69].forEach(m => { this.note('triangle', m, this.t + d, n ? 0.9 : 0.26, 0.055, this.sfx, 0.03); this.note('sine', m - 12, this.t + d, n ? 0.9 : 0.26, 0.05, this.sfx, 0.03); })); }   // a soft train horn
  whoosh() { this.puff(this.t, 0.7, 0.12, 'bandpass', 320, 1.2, this.sfx, 1100); }
  boing(k = 0) { this.note('sine', 52 + k * 5, this.t, 0.30, 0.20, this.sfx, 0.004, 64 + k * 5); this.note('sine', 64 + k * 5, this.t + 0.09, 0.26, 0.10, this.sfx, 0.01, 57 + k * 5); }
  squish() { this.puff(this.t, 0.20, 0.13, 'lowpass', 900, 1, this.sfx, 240); this.note('sine', 50 + Math.random() * 4, this.t, 0.16, 0.12, this.sfx, 0.01, 43); }
  stretch(s = 0.4) { const m = 57 - s * 18; this.note('sine', m, this.t, 0.26, 0.09, this.sfx, 0.02, m + 9); this.puff(this.t, 0.18, 0.05, 'lowpass', 500, 2, this.sfx, 1300); }
  // bubble wrap: each pop in a row is one step higher
  bubble(i) { const s = [0, 2, 4, 7, 9], m = 60 + 12 * Math.floor((i % 13) / 5) + s[(i % 13) % 5]; this.note('sine', m - 7, this.t, 0.10, 0.22, this.sfx, 0.002, m + 5); this.note('sine', m + 12, this.t + 0.02, 0.7, 0.07, this.sfx, 0.003); this.wood(84, this.t, 0.05, this.sfx); }
  gloop(k = 0.5) { const m = 45 + k * 14; this.note('sine', m, this.t, 0.17, 0.20, this.sfx, 0.006, m + 11); this.note('sine', m + 5, this.t + 0.09, 0.12, 0.10, this.sfx, 0.006, m + 17); this.puff(this.t, 0.12, 0.05, 'lowpass', 700, 2, this.sfx, 1500); }
  spark() { if (this.t < (this.sp || 0)) return; this.sp = this.t + 0.16; const m = [84, 86, 88, 91, 93, 96][Math.random() * 6 | 0]; this.note('sine', m, this.t, 0.22, 0.016, this.sfx, 0.004); }   // a glint, not a crackle
  whip() { this.puff(this.t, 0.22, 0.07, 'bandpass', 1100, 1.5, this.sfx, 320); }
  rustle() { for (let i = 0; i < 4; i++) this.puff(this.t + i * 0.045 + Math.random() * 0.02, 0.07, 0.07, 'bandpass', 900 + Math.random() * 500, 1); }
  splash() { this.puff(this.t, 0.24, 0.10, 'bandpass', 900, 1, this.sfx, 400); this.drip(Math.random() * 6 | 0); }
  // one step of a scale that fits every room's song
  scale(i, kind) { i %= 16; const s = [0, 2, 4, 7, 9], m = 60 + 12 * Math.floor(i / 5) + s[((i % 5) + 5) % 5]; if (kind === 'key') { this.note('triangle', m, this.t, 1.1, 0.15, this.sfx, 0.004); this.note('sine', m + 12, this.t, 0.5, 0.05, this.sfx, 0.004); } else { this.note('sine', m + 12, this.t, 1.5, 0.12, this.sfx, 0.004); this.note('sine', m + 12 + 28, this.t, 0.28, 0.022, this.sfx, 0.002); } }
  stone(i) { this.puff(this.t, 0.09, 0.16, 'bandpass', 420, 1.4, this.sfx, 260); this.note('sine', [60, 62, 65, 67][i % 4], this.t + 0.02, 0.22, 0.09, this.sfx, 0.004); }
  drip(n) { [0, 1, 2].forEach(i => { const m = [72, 74, 77, 79, 81, 84][(n + i) % 6]; this.note('sine', m - 6, this.t + 0.05 + i * 0.08, 0.13, 0.09, this.sfx, 0.004, m); }); }
  party(bpm) { if (bpm) { this.fun = 1; this.layer = 5; this.bpm = bpm; this.step = 0; this.next = this.t + 0.02; } else if (this.fun) { this.fun = 0; this.bpm = this.song.bpm; } }
  boom() { this.note('sine', 50, this.t, 0.7, 0.45, this.sfx, 0.004, 26); this.puff(this.t, 0.7, 0.14, 'bandpass', 700, 0.8, this.sfx, 250); [72, 76, 79, 84, 88, 91].forEach((m, i) => this.note('sine', m, this.t + i * 0.05, 1.6, 0.09, this.sfx)); }
  cheer() { for (let i = 0; i < 26; i++) this.wood(64 + Math.random() * 12, this.t + Math.random() * 2.2, 0.035 * (1 - i / 40), this.sfx); [0, 0.5, 1.1].forEach((d, i) => this.note('sine', 74 + i * 2, this.t + d, 0.30, 0.05, this.sfx, 0.05, 86 + i)); }
  fluff() { this.puff(this.t, 0.4, 0.14, 'bandpass', 400, 1, this.sfx, 1200); [72, 76, 79, 84, 88].forEach((m, i) => this.note('sine', m, this.t + 0.1 + i * 0.06, 1.4, 0.10, this.sfx)); }
  touch(x) { const s = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84], m = s[Math.max(0, Math.min(10, x * 11 | 0))]; this.note('sine', m, this.t, 1.6, 0.075, this.sfx, 0.01); this.note('sine', m + 12, this.t, 0.7, 0.022, this.sfx, 0.01); }
  tap() { this.note('sine', 79, this.t, 0.12, 0.13, this.sfx, 0.004); }
  snap() { this.puff(this.t, 0.05, 0.2, 'bandpass', 1500, 1); this.puff(this.t + 0.09, 0.07, 0.15, 'bandpass', 1100, 1); }
}
