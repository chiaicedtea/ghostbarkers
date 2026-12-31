// Fidgets: nearly everything in a room answers a finger. Cushions squish, bulbs and piano keys play, stars swing, petals fall.
// Drag across the bulbs, the shells or the keys to play them like a harp. Each toy is a small spring laid over what the room already does.
import * as T from '../vendor/three.min.js';
const { sin, abs, max, min, hypot, random } = Math, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);

// at: place in the room. r: reach in metres. m: what moves (one mesh or group, or none). how: squish, sway, swing, spin or none.
// live: the room itself moves it every frame, so the spring is only added on top. hit(q): sound and sparkle.
export function makeToys(g) {
  let last = null, act = [], bx = 0, by = 0; const w = V();
  const place = q => q.of ? q.of.getWorldPosition(w) : w.set(...q.at);
  // where every toy is on screen right now, then the one under the finger
  const scan = () => g.toys().filter(q => !q.when || q.when()).map(q => { const p = place(q), a = g.toScreen(p), e = g.toScreen(p.add(V(0, q.r, 0))); return { q, x: a.x, y: a.y, r: max(q.small ? 13 : 24, abs(e.y - a.y)) }; });
  const find = (x, y, all) => { let b = null, bd = 1e9; all.forEach(s => { const d = hypot(s.x - x, s.y - y), k = d / s.r - (s.q.top || 0); if (d < s.r && k < bd) { bd = k; b = s.q; } }); return b; };
  const base = q => { if (!q.m || q.b || q.live) return; q.b = { s: q.m.scale.clone(), r: q.m.rotation.clone() }; };
  const poke = (q, k = 1, dir = 1) => { base(q); q.x ||= 0; q.v = (q.v || 0) + k * (q.push || 9) * (q.how === 'squish' ? 1 : dir); if (!act.includes(q)) act.push(q); q.hit && q.hit(q, dir); g.buzz(q.small ? 5 : 10); };
  return { used: false, get moving() { return act; }, scan,
    // true if a toy took the touch
    down() { bx = g.ptr.x; by = g.ptr.y; last = find(bx, by, scan()); if (last) { this.used = true; poke(last, 1, random() < 0.5 ? -1 : 1); } return !!last; },
    drag() { const x0 = bx, y0 = by, dx = g.ptr.x - x0, dy = g.ptr.y - y0, d = hypot(dx, dy); if (d < 4) return !!last; const n = min(14, Math.ceil(d / 9)), all = scan(); bx = g.ptr.x; by = g.ptr.y; for (let i = 1; i <= n; i++) { const q = find(x0 + dx * i / n, y0 + dy * i / n, all); if (q && q !== last) poke(q, 0.8, dx < 0 ? -1 : 1); last = q; } return !!last; },
    clear() { act.forEach(q => { q.x = q.v = 0; q.k = 0; put(q); q.b = null; }); act = []; last = null; },
    // after the room has moved everything for this frame
    update(dt) { act = act.filter(q => { const n = 2; for (let i = 0; i < n; i++) { q.v += (-q.x * (q.stiff || 190) - q.v * (q.damp || 7)) * dt / n; q.x += q.v * dt / n; } if (abs(q.x) + abs(q.v) * 0.05 < 0.002) { q.x = q.v = 0; put(q); q.b = null; return false; } put(q); return true; }); } };
  function put(q) { const m = q.m, x = q.x; if (q.set) return q.set(x); if (!m) return; const b = q.b, a = q.amp || 1;
    if (q.how === 'squish') { const s = Math.max(-0.4, Math.min(0.4, x * 0.55 * a)); b ? m.scale.set(b.s.x * (1 + s * 0.6), b.s.y * (1 - s), b.s.z * (1 + s * 0.6)) : (m.scale.x *= 1 + s * 0.6, m.scale.y *= 1 - s); }
    else if (q.how === 'spin') m.rotation.y += x * 0.25; else { const r = x * 0.5 * a; b ? m.rotation.z = b.r.z + r : m.rotation.z += r; } }
}
