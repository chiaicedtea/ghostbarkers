// The tune from the first Ghostbarkers game, moved over note for note.
// Switch to the original street-funk track with MUSIC = 'funk' in config.js.
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
const BASS = [47, 0, 47, 51, 0, 47, 45, 0, 44, 0, 42, 0, 47, 0, 0, 0], TURN = [47, 0, 47, 51, 0, 47, 45, 0, 40, 0, 42, 44, 47, 0, 45, 47];
const CALL = { 0: [71, .9], 2: [71, .9], 3: [75, 1.4], 5: [71, 1.1], 6: [69, 1.4], 8: [68, 2.2] }, LEAD = [CALL, { 6: [66, 1.4], 8: [68, 1.6], 10: [71, 1.5], 12: [71, 2.4] }, CALL, { 4: [75, 1.3], 6: [73, 1.3], 8: [71, 1.5], 10: [69, 1.4], 12: [71, 2.6] }];
const B = [59, 63, 66], A = [57, 61, 64], E = [56, 59, 64], STAB = [{ 10: A, 12: B }, { 0: B, 4: E }, { 10: A, 12: B }, { 0: B, 12: B }];
export function playTune(s, step, t, d) {
  const c = s.c, out = s.mus, k = step % 16, bar = (step >> 4) % 4, up = s.zoom ? 2 : 0;
  const voice = (types, freqs, dur, vol, q, cuts, atk = 0) => { const f = c.createBiquadFilter(), g = c.createGain(); f.type = 'lowpass'; f.Q.value = q; f.frequency.setValueAtTime(cuts[0], t); if (cuts[2]) f.frequency.linearRampToValueAtTime(cuts[2], t + .03); f.frequency.exponentialRampToValueAtTime(cuts[1], t + dur * .9);
    if (atk) { g.gain.setValueAtTime(.001, t); g.gain.linearRampToValueAtTime(vol, t + atk); } else g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); f.connect(g); g.connect(out); freqs.forEach((fr, i) => { const o = c.createOscillator(); o.type = types[i % types.length]; o.frequency.value = fr; o.connect(f); o.start(t); o.stop(t + dur + .02); }); };
  if (k % 4 === 0 || (bar === 3 && k === 14)) s.tone('sine', 50, 28, .16, .8, t, out);
  if (k === 4 || k === 12) { s.noise(.16, .42, 'bandpass', 1820, .85, t, out); s.tone('triangle', 57, 45, .08, .3, t, out); }
  if (k % 2 === 0 || (s.level >= 2 && k % 4 === 3)) s.noise(k % 4 === 2 ? .06 : .03, k % 4 === 2 ? .12 : .065, 'highpass', 7500, .7, t, out);
  const b = (bar === 3 ? TURN : BASS)[k]; if (b) { const f = hz(b + up); voice(['sawtooth', 'square'], [f, f * 2], k === 12 && bar < 3 ? d * 1.6 : d * .95, .33, 5.2, [1950, 260]); }
  const l = LEAD[bar][k]; if (l) { const f = hz(l[0] + up); voice(['sawtooth', 'square'], [f, f * 1.004], d * l[1], .2, 1, [2400, 1100], .015); }
  const ch = STAB[bar][k]; if (ch) voice(['sawtooth'], ch.map(m => hz(m + up)), d * 1.45, .16, 1, [620, 860, 2900], .02);
  if ((s.zoom || s.level > 2) && k % 2 === 0) s.tone('triangle', [71, 75, 78, 83, 78, 83, 87, 83][k / 2] + up, [71, 75, 78, 83, 78, 83, 87, 83][k / 2] + up, d * 1.2, .08, t, out);
}
