// Building kit shared by the three rooms: painted surfaces, soft furniture, plants, frames, light.
import * as T from '../vendor/three.min.js';
import { U } from './engine.js';
import { sdf as S, sculpt, smooth, rgb, mixc, Parts, G } from './mesher.js';
import { toyMaterial, inkMaterial } from './models.js';

const { sin, cos, PI, abs, hypot, max, min, random } = Math, TAU = PI * 2;
export const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
// Repeatable random numbers, so the room is the same for everyone
export const seeded = s => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
export const paw = (x, a, b, r) => { x.beginPath(); x.ellipse(a, b + r * 0.35, r * 0.55, r * 0.46, 0, 0, 7); x.fill(); [[-0.62, -0.18], [-0.23, -0.55], [0.23, -0.55], [0.62, -0.18]].forEach(([p, q]) => { x.beginPath(); x.ellipse(a + p * r, b + q * r, r * 0.19, r * 0.26, p * 0.5, 0, 7); x.fill(); }); };

// ---------- Painted surfaces ----------
export const wallTex = (bg = '#3f6f73', ln = '226,196,140') => canvas(1024, 1024, (x, W, H) => { // damask wallpaper: paws and little cat ghosts in a quiet lattice
  x.fillStyle = bg; x.fillRect(0, 0, W, H); for (let i = 0; i < 1500; i++) { x.fillStyle = `rgba(${i % 2 ? '255,240,210' : '10,30,50'},.018)`; x.fillRect(random() * W, 0, 1 + random() * 2, H); }
  const N = 4, s = W / N; x.lineWidth = 3; for (let j = -1; j <= N; j++) for (let i = -1; i <= N; i++) { const a = (i + 0.5) * s, b = (j + 0.5) * s;
    x.strokeStyle = `rgba(${ln},.50)`; x.beginPath(); x.moveTo(a, b - s / 2); x.bezierCurveTo(a + s * 0.36, b - s * 0.34, a + s * 0.36, b - s * 0.14, a + s / 2, b); x.bezierCurveTo(a + s * 0.36, b + s * 0.14, a + s * 0.36, b + s * 0.34, a, b + s / 2); x.bezierCurveTo(a - s * 0.36, b + s * 0.34, a - s * 0.36, b + s * 0.14, a - s / 2, b); x.bezierCurveTo(a - s * 0.36, b - s * 0.14, a - s * 0.36, b - s * 0.34, a, b - s / 2); x.stroke();
    x.fillStyle = `rgba(${ln},.62)`; paw(x, a, b, s * 0.13); x.beginPath(); x.arc(a, b - s / 2, 6, 0, 7); x.fill(); x.strokeStyle = `rgba(${ln},.4)`;
    [[-1, 0.27], [1, 0.27]].forEach(([k, o]) => { x.beginPath(); x.moveTo(a, b + s * 0.38); x.quadraticCurveTo(a + k * s * o, b + s * 0.32, a + k * s * 0.17, b + s * 0.16); x.stroke(); x.beginPath(); x.ellipse(a + k * s * 0.19, b + s * 0.23, 12, 5, k * 0.9, 0, 7); x.fill(); x.beginPath(); x.ellipse(a + k * s * 0.12, b - s * 0.24, 11, 5, -k * 0.9, 0, 7); x.fill(); }); } });
export const floorTex = (wood = ['#9a6238', '#a86d40', '#8d5831', '#b0764a', '#96603a', '#a4693d'], gap = '#5a3520') => canvas(1024, 1024, (x, W) => { // herringbone oak
  const R = seeded(7), L = W / 4, B = L / 4; x.fillStyle = gap; x.fillRect(0, 0, W, W);
  const plank = (a, b, w, h) => { x.save(); x.beginPath(); x.rect(a + 1.5, b + 1.5, w - 3, h - 3); x.clip(); x.fillStyle = wood[R() * 6 | 0]; x.fillRect(a, b, w, h); for (let i = 0; i < 13; i++) { x.strokeStyle = `rgba(${R() < 0.5 ? '60,30,14' : '255,214,160'},${0.05 + R() * 0.12})`; x.lineWidth = 1 + R() * 2; x.beginPath(); const o = R(); if (w > h) { x.moveTo(a, b + o * h); x.bezierCurveTo(a + w * 0.3, b + o * h + R() * 10 - 5, a + w * 0.6, b + o * h + R() * 10 - 5, a + w, b + o * h); } else { x.moveTo(a + o * w, b); x.bezierCurveTo(a + o * w + R() * 10 - 5, b + h * 0.3, a + o * w + R() * 10 - 5, b + h * 0.6, a + o * w, b + h); } x.stroke(); } x.restore(); };
  for (let k = -10; k < 26; k++) for (let j = -6; j < 8; j++) { const a = k * B + j * L, b = k * B - j * L; plank(a, b, L, B); plank(a, b + B, B, L); } });
export const rugTex = (A = '#e9c98f', B = '#7c2f47', C = '#a8455c', D = '#f3dcb2') => canvas(1024, 1024, (x, W) => { const c = W / 2, ring = (r, k) => { x.fillStyle = k; x.beginPath(); x.arc(c, c, r, 0, 7); x.fill(); };
  ring(508, A); ring(488, B); ring(420, A); ring(408, C); ring(268, A); ring(256, B); x.fillStyle = D; for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; x.save(); x.translate(c + cos(a) * 338, c + sin(a) * 338); x.rotate(a + PI / 2); if (i % 2) paw(x, 0, 0, 44); else { x.beginPath(); [-1, 1].forEach(k => { x.moveTo(k * 26, 0); x.arc(k * 32, -11, 13, 0, 7); x.moveTo(k * 26, 0); x.arc(k * 32, 11, 13, 0, 7); }); x.rect(-30, -9, 60, 18); x.fill('nonzero'); } x.restore(); }
  for (let i = 0; i < 40; i++) { const a = i / 40 * TAU; x.beginPath(); x.arc(c + cos(a) * 454, c + sin(a) * 454, 9, 0, 7); x.fill(); } paw(x, c, c - 8, 150);
  for (let i = 0; i < 26000; i++) { const a = random() * TAU, r = 505 * Math.sqrt(random()); x.fillStyle = random() < 0.5 ? 'rgba(255,235,200,.10)' : 'rgba(40,5,20,.13)'; x.fillRect(c + cos(a) * r, c + sin(a) * r, 2, 5); } });
export const FLAT = `#include <opaque_fragment>`;
export function paintMaterial(map, rough = 0.8, gloss = 0) { // flat painted surface that follows the room's light
  const m = new T.MeshStandardMaterial({ map, roughness: rough, metalness: 0, envMapIntensity: 0.4 }); m.onBeforeCompile = sh => { sh.uniforms.uAmb = U.uAmb; sh.uniforms.uSuck = U.uSuck; sh.uniforms.uBend = U.uBend; sh.uniforms.uScroll = U.uScroll; sh.vertexShader = 'uniform vec2 uBend; uniform float uScroll;\n' + sh.vertexShader;
    sh.fragmentShader = 'uniform vec3 uAmb;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', `outgoingLight=outgoingLight*.72+diffuseColor.rgb*uAmb*${gloss ? '.20' : '.30'};\n` + FLAT); }; m.customProgramCacheKey = () => 'paint' + gloss; return m; }


// ---------- Kit: one per room ----------
// Lights are shared by all rooms, so changing rooms never makes the phone rebuild its shaders
export function makeRig(scene) {
  const L = {}; ['a', 'b', 'c'].forEach(k => { L[k] = new T.PointLight(0xffffff, 0, 10, 1.6); scene.add(L[k]); });
  L.moon = new T.DirectionalLight(0x8fa8ff, 0.9); L.moon.position.set(-3.5, 7.5, 6.5); L.moon.target.position.set(0, 0.6, 0); scene.add(L.moon, L.moon.target); L.moon.castShadow = true; Object.assign(L.moon.shadow.camera, { left: -5.2, right: 5.2, top: 6.4, bottom: -5, near: 1, far: 20 }); L.moon.shadow.mapSize.set(1536, 1536); L.moon.shadow.bias = -0.0006; L.moon.shadow.normalBias = 0.03; L.moon.shadow.radius = 5;
  L.sky = new T.HemisphereLight(0x7488d8, 0x3a2a4a, 0.9); scene.add(L.sky); return L;
}
export function makeKit(sl, scene, rig, dog) {
  const R = { items: [], solids: [], root: new T.Group(), on: {}, goal: {} }, root = R.root; root.visible = false; scene.add(root);
  const TOY = sl.coat(toyMaterial()), PAINT = (m, r, g) => sl.coat(paintMaterial(m, r, g));
  const mesh = (geo, { ink = 0.014, cast = true, at = [0, 0, 0], rot = [0, 0, 0], sc = 1, to = root, mat = TOY } = {}) => { const m = new T.Mesh(geo, mat); m.position.set(...at); m.rotation.set(...rot); m.scale.setScalar(sc); m.castShadow = cast; m.receiveShadow = true; if (ink) { const o = new T.Mesh(geo, inkMaterial(ink)); o.userData.ink = true; m.add(o); } to.add(m); return m; };
  const solid = (a, b) => R.solids.push(new T.Box3(new T.Vector3(...a), new T.Vector3(...b)));
  const surf = g => { const n = g.attributes.position.count, s = new Float32Array(n * 3); for (let i = 0; i < n; i++) s[i * 3] = 0.85; g.setAttribute('aSurf', new T.BufferAttribute(s, 3)); return g; };   // sculpted cloth
  const soft = (f, lo, hi, h, col, col2) => surf(sculpt(f, lo, hi, h, (x, y, z, o) => { mixc(o, rgb(col), 1); if (col2) mixc(o, rgb(col2), smooth(-0.3, 0.9, y)); }));

  const plane = (w, h, mat, at, rot, ru, rv) => { const g = new T.PlaneGeometry(w, h), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * ru, uv.getY(i) * rv); const m = new T.Mesh(g, mat); m.position.set(...at); m.rotation.set(...rot); m.receiveShadow = true; root.add(m); return m; };
  // Soft shade where furniture meets the floor
  const shade = canvas(128, 128, x => { const g = x.createRadialGradient(64, 64, 10, 64, 64, 64); g.addColorStop(0, 'rgba(18,8,24,.75)'); g.addColorStop(0.55, 'rgba(18,8,24,.38)'); g.addColorStop(1, 'rgba(18,8,24,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }), shM = new T.MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
  R.shade = (x, z, w, d, to = root) => { const m = new T.Mesh(new T.PlaneGeometry(w, d), shM); m.rotation.x = -PI / 2; m.position.set(x, 0.035, z); m.renderOrder = 1; to.add(m); return m; };
  const item = (key, m, at, rot, home, hrot, r) => { m.position.set(...at); m.rotation.set(...rot); R.items.push({ key, m, at: new T.Vector3(...at), home: new T.Vector3(...home), q0: new T.Quaternion().setFromEuler(new T.Euler(...rot)), q1: new T.Quaternion().setFromEuler(new T.Euler(...hrot)), r, done: false }); return m; };

  // The picked dog's portrait in a gold frame
  const portrait = (at, tilt, k = 1) => {
  const pic = new T.TextureLoader().load(`img/${dog}.jpg`); pic.colorSpace = T.SRGBColorSpace; const pf = new T.Group(); root.add(pf); const pg = new Parts(), gold = { metal: 0.45, rough: 0.35 }; [[0, 0.74, 1.62, 0.18], [0, -0.74, 1.62, 0.18], [0.72, 0, 0.18, 1.62], [-0.72, 0, 0.18, 1.62]].forEach(([x, y, w, h]) => pg.add(G.box(w, h, 0.14, 0.05), 0xdca94e, { at: [x, y, 0], ...gold }).add(G.box(w - (w > h ? 0.3 : 0.1), h - (w > h ? 0.1 : 0.3), 0.18, 0.03), 0xf0c878, { at: [x * 0.99, y * 0.99, 0], ...gold })); [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([a, b]) => pg.add(G.ball(14, 10), 0xf0c878, { at: [a * 0.72, b * 0.74, 0.04], sc: 0.14, ...gold })); mesh(pg.build(), { to: pf }); const pt = new T.Mesh(new T.PlaneGeometry(1.34, 1.38), PAINT(pic, 0.7)); pt.position.z = 0.03; pf.add(pt); R.pic = m => { const n = new T.TextureLoader().load(`img/${m}.jpg`); n.colorSpace = T.SRGBColorSpace; pt.material.map = n; };
  pf.scale.setScalar(k); item('frame', pf, at, [0, 0, tilt], at, [0, 0, 0], 0.95 * k); return pf; };
  const cushion = (c1 = 0x3f8f98, c2 = 0x6fc4c0) => {
  const cu = mesh(soft((x, y, z) => { const e = 1 - 0.18 * smooth(0.2, 0.45, min(abs(x), abs(y))); return hypot(max(abs(x) - 0.26 * (0.86 + 0.5 * y * y), 0), max(abs(y) - 0.26 * (0.86 + 0.5 * x * x), 0), z * 1.0 / e) - 0.14 * (1 - 0.8 * smooth(0.12, 0.42, max(abs(x), abs(y)))) - 0.028; }, [-0.52, -0.52, -0.28], [0.52, 0.52, 0.28], 0.032, c1, c2)); mesh((() => { const p = new Parts(); p.add(G.ball(14, 8), 0xffe6b8, { at: [0, -0.055, 0], sc: [0.105, 0.085, 0.03] }); [[-0.12, 0.035], [-0.045, 0.10], [0.045, 0.10], [0.12, 0.035]].forEach(([x, y]) => p.add(G.ball(10, 6), 0xffe6b8, { at: [x, y, 0], sc: [0.036, 0.048, 0.025] })); return p.build(); })(), { to: cu, at: [0, 0, 0.165], ink: 0, cast: false });
  return cu; };
  const leafGeo = (() => { let g; return () => g ||= (() => { const g = new T.PlaneGeometry(1, 1, 8, 12), p = g.attributes.position, c = new Float32Array(p.count * 3), a = new T.Color(0x2f7f58), b = new T.Color(0x7cc47a), q = new T.Color(); for (let i = 0; i < p.count; i++) { const v = p.getY(i) + 0.5, u = p.getX(i) * 2, w = 0.23 * Math.pow(sin(PI * Math.pow(v, 0.75)), 0.8); p.setXYZ(i, u * w, v * 0.86, 0.10 * abs(u) * (1 - v) + 0.02 - v * v * 0.34); q.copy(a).lerp(b, abs(u) < 0.13 ? 1 : 0.25 + 0.45 * v + 0.2 * (sin(v * 40 - abs(u) * 5) > 0.75 ? 1 : 0)); c.set([q.r, q.g, q.b], i * 3); } g.setAttribute('color', new T.BufferAttribute(c, 3)); g.computeVertexNormals(); const h = g.clone(); h.index.array.reverse(); h.computeVertexNormals(); return new Parts().add(g, null, { rough: 0.5 }).add(h, null, { rough: 0.5, at: [0, 0, -0.004] }).build(); })(); })();
  const flower = (petal = 0xffa9c0, eye = 0xffd76a) => {
  const fl = new Parts(); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; fl.add(G.ball(12, 8), petal, { at: [cos(a) * 0.10, sin(a) * 0.10, 0], sc: [0.075, 0.075, 0.035], rough: 0.6 }); } fl.add(G.ball(12, 8), eye, { at: [0, 0, 0.03], sc: 0.05, glow: 0.4 }); return fl.build(); };
  const curtain = (s, c1 = 0x8c2f55, c2 = 0x4a1738) => { const g = new T.PlaneGeometry(1, 1, 60, 40), p = g.attributes.position, c = new Float32Array(p.count * 3), k1 = new T.Color(c1), k2 = new T.Color(c2), q = new T.Color(); for (let i = 0; i < p.count; i++) { const u = p.getX(i) + 0.5, v = 0.5 - p.getY(i), tie = Math.exp(-(((v - 0.60) / 0.12) ** 2)), wd = 0.80 - 0.42 * tie - 0.06 * v, fo = sin(u * TAU * 4.5 + sin(v * 3) * 0.5), x = s * (0.42 - u * wd); p.setXYZ(i, x, -v * 4.95, 0.10 + fo * 0.055 * (1 - tie * 0.45) + tie * 0.05); q.copy(k2).lerp(k1, 0.5 + 0.5 * fo); c.set([q.r, q.g, q.b], i * 3); } g.setAttribute('color', new T.BufferAttribute(c, 3)); if (s < 0) g.index.array.reverse(); surf(g); g.computeVertexNormals(); if (g.attributes.normal.getZ(200) < 0) { g.index.array.reverse(); g.computeVertexNormals(); } return g; };
  // Light: from the room's sleeping colours to its waking ones. k: point lights as [name, colour, place, reach, strength]
  const mood = (m, k) => { const C = o => o.isColor ? o : new T.Color(...(Array.isArray(o) ? o : [o])), c = Object.fromEntries(Object.entries(m).map(([n, v]) => [n, v.map(C)])), P = ['a', 'b', 'c'];
    R.enter = () => k.forEach(([, col, at, reach], i) => { const l = rig[P[i]]; l.color.set(col); l.position.set(...at); l.distance = reach; });
    R.shine = (dt, clean, fk = 1) => { const o = R.on, n = Object.keys(o); n.forEach(q => { o[q] += (R.goal[q] - o[q]) * (1 - Math.exp(-dt * 1.8)); }); const w = clean * 0.55 + n.reduce((a, q) => a + o[q], 0) / n.length * 0.45;
      U.uAmb.value.copy(c.amb[0]).lerp(c.amb[1], w); rig.moon.color.copy(c.key[0]).lerp(c.key[1], w); rig.moon.intensity = 0.85 + w * 1.0; rig.sky.color.copy(c.sky[0]).lerp(c.sky[1], w); rig.sky.groundColor.copy(c.ground[0]).lerp(c.ground[1], w); rig.sky.intensity = 0.75 + w * 0.65; k.forEach(([q, , , , s], i) => { rig[P[i]].intensity = o[q] * s * (i === 1 ? fk : 1); }); return w; }; };
  return { R, root, TOY, PAINT, mesh, solid, surf, soft, plane, item, portrait, cushion, leafGeo, flower, curtain, mood, shade: R.shade };
}
