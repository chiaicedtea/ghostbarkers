// What makes each room its own game, after the slime is gone.
// Theater: the cats sing, and the player sings it back. Greenhouse: turn tiles until the water reaches every plant.
// Neither can be lost: a wrong note only brings the song back, and a paw shows the way when someone is stuck.
import * as T from '../vendor/three.min.js';
import { U } from './engine.js';
import { smooth, Parts, G } from './mesher.js';
import { toyMaterial, inkMaterial } from './models.js';

const { sin, cos, PI, min, max, abs, random, hypot, floor } = Math, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), ease = k => k * k * (3 - 2 * k), clamp = x => max(0, min(1, x));

// g: what a puzzle may use from the game (cats, room, sounds, sparkles, screen positions). g.done() ends it.
export function makeChoir(g) {
  const NOTE = [72, 74, 77, 79, 81], SPOT = [[-1.32, 2.55], [-0.70, 3.35], [0.0, 2.55], [0.70, 3.35], [1.32, 2.55]], LEN = [3, 4, 5], Z = -0.95;
  let T0 = 0, phase = '', solved = 0, song = [], at = 0, next = 0, slips = 0, quiet = 0, order = [];
  const me = { pips: 3, icon: 'note',
    get solved() { return solved; }, get beads() { return [song.length, at]; }, get listening() { return phase === 'listen'; }, get song() { return song; },
    start() { const cats = g.cats(); T0 = 0; solved = 0; phase = 'arrive'; order = cats.map((c, i) => i); song = []; at = 0; g.open(1); g.SFX.suck(); g.SFX.duck(1); cats.forEach(c => { c.state = 'choir'; c.sing = 0; c.g.visible = false; c.c.set(false); }); },
    compose() { const n = LEN[solved]; song = []; for (let i = 0; i < n; i++) { let k; do k = floor(random() * 5); while (k === song[i - 1] || (i > 1 && k === song[i - 2] && random() < 0.6)); song.push(k); } at = 0; slips = 0; me.listen(0.7); },
    listen(wait = 0.6) { phase = 'listen'; at = 0; next = 0; T0 = -wait; },
    sing(i, soft) { const c = g.cats()[i]; c.sing = 1; g.SFX.sing(NOTE[i], soft ? 0.7 : 1); g.FX.add(c.g.position.clone().add(V(0.05, 0.75, 0.2)), V((random() - 0.5) * 0.3, 0.55, 0.1), 0.30, 1.5, c.col, 7); g.FX.add(c.g.position.clone().add(V(0, 0.3, -0.1)), V(), 1.7, 0.6, c.col, 0); },
    tap() { if (phase !== 'play') return; quiet = 0; let b = -1, bd = g.E.h * 0.085; g.cats().forEach((c, i) => { const s = g.toScreen(c.g.position.clone().add(V(0, 0.32, 0))), d = hypot(s.x - g.ptr.x, s.y - g.ptr.y); if (d < bd) { bd = d; b = i; } }); if (b < 0) { me.listen(0.1); return; }
      me.sing(b); g.buzz(12); if (b === song[at]) { at++; slips = 0; if (at === song.length) { phase = 'yes'; T0 = 0; } } else { slips++; at = 0; phase = 'oops'; T0 = 0; } },
    // stuck: point at the cat that comes next
    hint() { if (phase !== 'play' || (slips < 2 && quiet < 4.5)) return null; const c = g.cats()[song[at]]; return g.toScreen(c.g.position.clone().add(V(0, 0.3, 0))); },
    update(dt, t) { T0 += dt; const cats = g.cats(), trap = g.trap.root.position.clone().add(V(0, 0.32, 0));
      cats.forEach((c, i) => { if (c.state !== 'choir') return; const [x, y] = SPOT[i], to = V(x, y + sin(t * 1.5 + i * 1.3) * 0.05, Z), k = phase === 'arrive' ? clamp((T0 - 0.4 - i * 0.28) / 1.5) : 1; if (phase === 'arrive' && k <= 0) return; c.g.visible = true; const e = ease(k), mid = trap.clone().lerp(to, 0.5).add(V(0, 1.2, 0.9)); c.g.position.copy(trap.clone().lerp(mid, e).lerp(mid.lerp(to, e), e)); c.g.rotation.set(0, (1 - e) * -6.28 - x * 0.12, 0); c.g.scale.setScalar(max(0.01, smooth(0, 0.35, k)));
        c.sing = max(0, (c.sing || 0) - dt * 2.1); const s = c.sing, up = sin(min(1, (1 - s) * 2.4) * PI) * (s > 0 ? 1 : 0); c.c.scale.set(c.s * (1.12 - up * 0.10 + s * 0.10), c.s * (1.10 + up * 0.30), c.s * 1.1); c.c.rotation.z = sin(t * 1.3 + i) * 0.05 + (phase === 'oops' ? sin(T0 * 20) * 0.10 * smooth(0.9, 0.2, T0) : 0); c.c.material.uniforms.uHit.value = s * 0.34; if (k < 1 && random() < dt * 20) g.FX.add(c.g.position, V(0, 0.05, 0), 0.15, 0.9, c.col, 1, 0, 0.3); });
      if (phase === 'arrive' && T0 > 3.3) { g.open(0); me.compose(); }
      else if (phase === 'listen') { const gap = 0.62; if (T0 >= next * gap && next < song.length) { me.sing(song[next++], true); } else if (next >= song.length && T0 > next * gap + 0.1) { phase = 'play'; quiet = 0; } }
      else if (phase === 'play') { quiet += dt; if (quiet > 11) me.listen(0.1); }
      else if (phase === 'oops' && T0 > 1.0) me.listen(0.2);
      else if (phase === 'yes' && T0 > 0.65) { solved++; g.SFX.chime(solved); g.act(solved); g.buzz([12, 50, 18]); for (let i = 0; i < 26; i++) g.FX.add(V((random() - 0.5) * 3.4, 2.2 + random() * 2.4, -0.8), V((random() - 0.5) * 0.5, 0.3, 0.2), 0.24, 1.6, 0xffe2a0, 1, 0.1); phase = solved < 3 ? 'curtain' : 'bow'; T0 = 0; next = 0; }
      else if (phase === 'curtain' && T0 > 1.7) me.compose();
      else if (phase === 'bow') { const tune = [[0], [1], [2], [1, 3], [2, 4], [0, 2, 4]], w = [0.9, 1.25, 1.6, 2.1, 2.6, 3.3]; if (next < tune.length && T0 > w[next]) tune[next++].forEach(i => me.sing(i)); if (T0 > 4.9) { phase = 'home'; T0 = 0; g.open(1); cats.forEach((c, i) => g.later(i * 0.22, () => { c.state = 'go'; c.t = 0; c.a = c.g.position.clone(); c.c.material.uniforms.uHit.value = 0; g.SFX.suck(); })); g.SFX.duck(0); } }
      else if (phase === 'home' && g.caught() === cats.length) { phase = 'end'; g.done(); } } };
  return me;
}

// ---------- Water tiles ----------
const DIR = [[0, -1], [1, 0], [0, 1], [-1, 0]], turn = (m, n) => { for (let i = 0; i < n; i++) m = (m << 1 | m >> 3) & 15; return m; }, bits = m => (m & 1) + (m >> 1 & 1) + (m >> 2 & 1) + (m >> 3 & 1);
export const GRID = { n: 4, s: 0.66, x0: -0.81, z0: 0.63, src: 2, out: [[0, 1, 3], [3, 2, 1], [0, 3, 3]] };   // out: column, row, side the plant stands on
const { n: N, s: SZ } = GRID, id = (x, y) => y * N + x;
// A watering plan that is always solvable: a random tree over the tiles, cut back to what the plants need
export function plan() { for (;;) { const m = new Array(N * N).fill(0), seen = new Set([id(GRID.src, 0)]), par = {}, st = [id(GRID.src, 0)]; while (st.length) { const c = st[random() < 0.7 ? st.length - 1 : floor(random() * st.length)], x = c % N, y = c / N | 0, o = DIR.map(([a, b], d) => [x + a, y + b, d]).filter(([a, b]) => a >= 0 && b >= 0 && a < N && b < N && !seen.has(id(a, b))); if (!o.length) { st.splice(st.indexOf(c), 1); continue; } const [a, b, d] = o[floor(random() * o.length)]; seen.add(id(a, b)); par[id(a, b)] = [c, d]; st.push(id(a, b)); }
    m[id(GRID.src, 0)] |= 1; GRID.out.forEach(([x, y, d]) => { let c = id(x, y); m[c] |= 1 << d; while (par[c]) { const [p, e] = par[c]; m[c] |= 1 << (e + 2) % 4; m[p] |= 1 << e; c = p; } }); const used = m.filter(Boolean).length; if (used < 9 || used > 13 || m.includes(15)) continue;
    const sol = m.slice(); for (let i = 0; i < m.length; i++) if (!m[i]) m[i] = random() < 0.25 ? 0 : [3, 5, 3][floor(random() * 3)]; const rot = m.map((q, i) => { if (!q) return 0; let r = floor(random() * 4); if (sol[i] && turn(q, r) === q && random() < 0.85) r = (r + 1) % 4; return r; }); const p = { base: m, sol, rot }; if (flow(p).wet.filter(w => w).length > 3) continue; return p; } }
export function flow(p) { const cur = p.base.map((q, i) => turn(q, p.rot[i] % 4)), wet = new Array(N * N).fill(0), s = id(GRID.src, 0); if (cur[s] & 1) { wet[s] = 1; const q = [s]; while (q.length) { const c = q.shift(), x = c % N, y = c / N | 0; DIR.forEach(([a, b], d) => { const X = x + a, Y = y + b; if (!(cur[c] >> d & 1) || X < 0 || Y < 0 || X >= N || Y >= N) return; const e = id(X, Y); if (!wet[e] && cur[e] >> (d + 2) % 4 & 1) { wet[e] = wet[c] + 1; q.push(e); } }); } } return { cur, wet, out: GRID.out.map(([x, y, d]) => wet[id(x, y)] && cur[id(x, y)] >> d & 1 ? wet[id(x, y)] : 0) }; }

export function makePipes(g, root) {
  const all = new T.Group(); root.add(all); all.visible = false; const TOY = toyMaterial(), W = 0.19, H = SZ / 2;
  const groove = (mask, w, y, c) => { const p = new Parts(); p.add(G.cyl(w / 2 + 0.012, w / 2 + 0.012, 0.004, 20), c, { at: [0, y, 0], rough: 0.4 }); DIR.forEach(([a, b], d) => { if (mask >> d & 1) p.add(G.box(a ? H : w, 0.004, a ? w : H, 0.001, 1), c, { at: [a * H / 2, y, b * H / 2], rough: 0.4 }); }); return p.build(); };
  const waterM = () => new T.ShaderMaterial({ transparent: true, uniforms: { uT: U.uTime, uW: { value: 0 } }, vertexShader: 'varying vec3 w; void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }', fragmentShader: 'varying vec3 w; uniform float uT,uW; void main(){ float a=sin(w.x*21.+uT*3.)+sin(w.z*23.-uT*3.4)+sin((w.x+w.z)*15.+uT*2.6); vec3 c=mix(vec3(.10,.52,.86),vec3(.36,.86,1.),.5+.18*a); c+=vec3(1.)*smoothstep(1.5,2.5,a)*.75; gl_FragColor=vec4(c*1.12,uW); }' });
  const slab = new Parts().add(G.box(SZ - 0.035, 0.10, SZ - 0.035, 0.035), 0xf0e2c8, { rough: 0.6 }).build(), slabPaw = (() => { const p = new Parts().add(G.box(SZ - 0.035, 0.10, SZ - 0.035, 0.035), 0xe8a294, { rough: 0.6 }); p.add(G.ball(14, 6), 0xfbe6d4, { at: [0, 0.05, 0.06], sc: [0.11, 0.012, 0.09] }); [[-0.13, -0.03], [-0.05, -0.10], [0.05, -0.10], [0.13, -0.03]].forEach(([x, z]) => p.add(G.ball(10, 5), 0xfbe6d4, { at: [x, 0.05, z], sc: [0.038, 0.012, 0.05] })); return p.build(); })(), cache = {};
  const slot = (mask, k = '') => cache[mask + k] ||= [groove(mask, W, 0.0505, 0x7d6656), groove(mask, W - 0.05, 0.054, 0xffffff)];
  const tiles = Array.from({ length: N * N }, (_, i) => { const m = new T.Group(); m.position.set(GRID.x0 + (i % N) * SZ, 0.07, GRID.z0 + (i / N | 0) * SZ); const s = new T.Mesh(slab, TOY), o = new T.Mesh(slab, inkMaterial(0.009)), a = new T.Mesh(slab, TOY), b = new T.Mesh(slab, waterM()); s.castShadow = s.receiveShadow = a.receiveShadow = true; b.renderOrder = 2; s.add(o); m.add(s, a, b); all.add(m); return { m, s, o, a, b, r: 0, w: 0, hop: 0 }; });
  // fixed channels: from the fountain, and out to the plants
  const fixed = (x, z, w, d) => { const a = new T.Mesh(new Parts().add(G.box(w + (w < d ? 0.09 : 0), 0.08, d + (w < d ? 0 : 0.09), 0.03), 0xe2cfae, { rough: 0.6 }).add(G.box(w - (w < d ? 0.02 : 0), 0.012, d - (w < d ? 0 : 0.02), 0.003), 0x7d6656, { at: [0, 0.040, 0] }).build(), TOY), b = new T.Mesh(new T.BoxGeometry(w - (w < d ? 0.06 : 0), 0.006, d - (w < d ? 0 : 0.06)), waterM()); b.position.y = 0.050; b.renderOrder = 2; a.add(b, new T.Mesh(a.geometry, inkMaterial(0.007))); a.position.set(x, 0.06, z); a.receiveShadow = true; all.add(a); return { b, w: 0, a }; };
  const sx = GRID.x0 + GRID.src * SZ, top = GRID.z0 - H, src = fixed(sx, top - 0.14, W, 0.30), outs = GRID.out.map(([x, y, d]) => fixed(GRID.x0 + x * SZ + DIR[d][0] * (H + 0.10), GRID.z0 + y * SZ, 0.22, W));
  let p = null, f = null, T0 = 0, phase = '', best = 0, tries = 0, quiet = 0, had = [0, 0, 0];
  const me = { pips: 3, icon: 'flower', all, get solved() { return f ? f.out.filter(Boolean).length : 0; }, get plan() { return p; }, get tiles() { return tiles; },
    start() { p = plan(); f = flow(p); T0 = 0; phase = 'rise'; best = 0; tries = 0; quiet = 0; had = [0, 0, 0]; all.visible = true; tiles.forEach((q, i) => { const k = p.base[i]; q.s.geometry = q.o.geometry = k ? slab : slabPaw; q.a.visible = q.b.visible = !!k; if (k) [q.a.geometry, q.b.geometry] = slot(k); q.r = p.rot[i]; q.m.rotation.y = -q.r * PI / 2; q.w = 0; q.hop = 0; q.wait = 0; }); [src, ...outs].forEach(q => { q.w = 0; }); g.SFX.plop(); },
    hide() { all.visible = false; phase = ''; f = null; },
    tap() { if (phase !== 'play') return; g.E.camera.updateMatrixWorld(); const o = g.aim(), k = (0.12 - o.origin.y) / o.direction.y, x = o.origin.x + o.direction.x * k, z = o.origin.z + o.direction.z * k, c = Math.round((x - GRID.x0) / SZ), r = Math.round((z - GRID.z0) / SZ); if (c < 0 || r < 0 || c >= N || r >= N) return; const i = id(c, r), q = tiles[i]; quiet = 0; q.hop = 1; if (!p.base[i]) { g.SFX.mew(4); return; }
      p.rot[i]++; tries++; g.SFX.stone(i); g.buzz(9); const was = f.wet.filter(Boolean).length; f = flow(p); const now = f.wet.filter(Boolean).length; tiles.forEach((q2, j) => { if (f.wet[j] && q2.w < 0.05) q2.wait = max(0, f.wet[j] - f.wet[i]) * 0.09 + 0.12; }); if (now > was) g.SFX.drip(now); if (now > best) { best = now; tries = 0; }
      f.out.forEach((w, j) => { if (w && !had[j]) { g.SFX.chime(j + 1); g.buzz([12, 50, 18]); const a = outs[j].a.position; g.FX.ring(V(a.x + (GRID.out[j][2] === 1 ? 0.3 : -0.3), 0.8, a.z), 20, 1.0, 0.20, 0xffc0d8, 1, -0.1, 1.3); } had[j] = w; g.wet(j, w ? 1 : 0); }); if (f.out.every(Boolean)) { phase = 'won'; T0 = 0; } },
    // stuck: point at the first tile, counted from the fountain, that is turned the wrong way
    hint() { if (phase !== 'play' || (quiet < 8 && tries < 22)) return null; const q = [[id(GRID.src, 0), -1]], ok = i => turn(p.base[i], p.rot[i] % 4) === p.sol[i]; while (q.length) { const [c, from] = q.shift(); if (!ok(c)) return g.toScreen(tiles[c].m.position); const x = c % N, y = c / N | 0; DIR.forEach(([a, b], d) => { const X = x + a, Y = y + b; if (p.sol[c] >> d & 1 && X >= 0 && Y >= 0 && X < N && Y < N && id(X, Y) !== from) q.push([id(X, Y), c]); }); } return null; },
    update(dt, t) { if (!all.visible) return; T0 += dt; quiet += dt; tiles.forEach((q, i) => { const k = phase === 'rise' ? clamp((T0 - 0.7 - i * 0.055) / 0.45) : phase === 'sink' ? 1 - clamp((T0 - i * 0.03) / 0.4) : 1, tgt = -p.rot[i] * PI / 2; q.m.rotation.y += (tgt - q.m.rotation.y) * (1 - Math.exp(-dt * 13)); q.hop = max(0, q.hop - dt * 3.4); q.m.position.y = 0.07 + sin(q.hop * PI) * 0.07 - (1 - k) * 0.25; q.m.scale.setScalar(max(0.001, ease(k))); if (q.wait > 0) q.wait -= dt; q.w += ((f.wet[i] && !(q.wait > 0) && phase !== 'rise' ? 1 : 0) - q.w) * (1 - Math.exp(-dt * (f.wet[i] ? 9 : 5))); q.b.material.uniforms.uW.value = q.w; });
      const all1 = phase === 'rise' ? clamp((T0 - 0.5) / 0.5) : phase === 'sink' ? 1 - clamp(T0 / 0.5) : 1; [src, ...outs].forEach((q, j) => { q.a.scale.setScalar(max(0.001, all1)); q.w += (((j ? f.out[j - 1] : phase !== 'rise') ? 1 : 0) - q.w) * (1 - Math.exp(-dt * 5)); q.b.material.uniforms.uW.value = q.w; });
      if (phase === 'rise' && T0 > 2.1) { phase = 'play'; quiet = 0; } if (phase === 'won' && T0 > 1.0) { phase = 'bloom'; g.act(3); g.SFX.chime(3); } if (phase === 'bloom' && T0 > 3.6) { phase = 'sink'; T0 = 0; g.leave(); } if (phase === 'sink' && T0 > 1.4) { me.hide(); g.done(); } } };
  return me;
}
