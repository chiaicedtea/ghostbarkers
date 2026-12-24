// Sculpting tools: smooth shapes from distance fields, and merged colored parts.
import * as T from '../vendor/three.min.js';

const { hypot, max, min, abs, sqrt, floor, ceil } = Math;
export const sdf = {
  sph: (x, y, z, r) => hypot(x, y, z) - r,
  ell: (x, y, z, a, b, c) => { const k0 = hypot(x / a, y / b, z / c), k1 = hypot(x / (a * a), y / (b * b), z / (c * c)); return k1 < 1e-6 ? -min(a, b, c) : k0 * (k0 - 1) / k1; },
  // capsule from a to b with a radius at each end
  cap: (x, y, z, ax, ay, az, bx, by, bz, r1, r2 = r1) => { const px = x - ax, py = y - ay, pz = z - az, dx = bx - ax, dy = by - ay, dz = bz - az; const h = max(0, min(1, (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz))); return hypot(px - dx * h, py - dy * h, pz - dz * h) - (r1 + (r2 - r1) * h); },
  box: (x, y, z, a, b, c, r) => { const qx = abs(x) - a + r, qy = abs(y) - b + r, qz = abs(z) - c + r; return hypot(max(qx, 0), max(qy, 0), max(qz, 0)) + min(max(qx, qy, qz), 0) - r; },
  tor: (x, y, z, R, r) => hypot(hypot(x, z) - R, y) - r,
  un: (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; },
  sub: (a, b, k) => { const h = max(k - abs(-b - a), 0) / k; return max(a, -b) + h * h * k * 0.25; },
};
export const smooth = (a, b, x) => { x = max(0, min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

// Surface nets: turns a distance function into a smooth mesh.
// paint(x,y,z,out) fills out = [r,g,b, extra]
export function sculpt(f, lo, hi, h, paint) {
  const n = [0, 1, 2].map(i => ceil((hi[i] - lo[i]) / h) + 2), [nx, ny, nz] = n, X = nx, XY = nx * ny;
  const d = new Float32Array(nx * ny * nz), B = 4;
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const c = f(lo[0] + (i + 1.5) * h, lo[1] + (j + 1.5) * h, lo[2] + (k + 1.5) * h), far = abs(c) > h * B * 1.7;
    for (let c2 = k; c2 < min(nz, k + B); c2++) for (let b = j; b < min(ny, j + B); b++) for (let a = i; a < min(nx, i + B); a++)
      d[a + b * X + c2 * XY] = far ? c : f(lo[0] + a * h, lo[1] + b * h, lo[2] + c2 * h);
  }
  const id = new Int32Array(d.length).fill(-1), pos = [], idx = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const o = i + j * X + k * XY; let m = 0;
    for (let c = 0; c < 8; c++) if (d[o + (c & 1) + (c >> 1 & 1) * X + (c >> 2) * XY] < 0) m |= 1 << c;
    if (m === 0 || m === 255) continue;
    let sx = 0, sy = 0, sz = 0, cnt = 0;
    for (let c = 0; c < 8; c++) for (let ax = 0; ax < 3; ax++) { const e = c | 1 << ax; if (e === c || (m >> c & 1) === (m >> e & 1)) continue;
      const va = d[o + (c & 1) + (c >> 1 & 1) * X + (c >> 2) * XY], vb = d[o + (e & 1) + (e >> 1 & 1) * X + (e >> 2) * XY], t = va / (va - vb);
      sx += (c & 1) + (ax === 0 ? t : 0); sy += (c >> 1 & 1) + (ax === 1 ? t : 0); sz += (c >> 2) + (ax === 2 ? t : 0); cnt++; }
    id[o] = pos.length / 3; pos.push(lo[0] + (i + sx / cnt) * h, lo[1] + (j + sy / cnt) * h, lo[2] + (k + sz / cnt) * h);
  }
  const quad = (a, b, c, e, flip) => { if (a < 0 || b < 0 || c < 0 || e < 0) return; flip ? idx.push(a, c, b, b, c, e) : idx.push(a, b, c, b, e, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const o = i + j * X + k * XY, s = d[o] < 0;
    if (s !== d[o + 1] < 0) quad(id[o - X - XY], id[o - XY], id[o - X], id[o], !s);
    if (s !== d[o + X] < 0) quad(id[o - 1 - XY], id[o - XY], id[o - 1], id[o], s);
    if (s !== d[o + XY] < 0) quad(id[o - 1 - X], id[o - X], id[o - 1], id[o], !s);
  }
  const nv = pos.length / 3, nor = new Float32Array(pos.length), col = new Float32Array(pos.length), ex = new Float32Array(nv), e = h * 0.6, out = [1, 1, 1, 0], c = new T.Color();
  for (let i = 0; i < nv; i++) {
    let x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    let gx = f(x + e, y, z) - f(x - e, y, z), gy = f(x, y + e, z) - f(x, y - e, z), gz = f(x, y, z + e) - f(x, y, z - e), l = hypot(gx, gy, gz) || 1;
    gx /= l; gy /= l; gz /= l; const v = max(-h, min(h, f(x, y, z)));
    x = pos[i * 3] -= gx * v; y = pos[i * 3 + 1] -= gy * v; z = pos[i * 3 + 2] -= gz * v;
    nor[i * 3] = gx; nor[i * 3 + 1] = gy; nor[i * 3 + 2] = gz;
    out[0] = out[1] = out[2] = 1; out[3] = 0; paint && paint(x, y, z, out, gx, gy, gz);
    c.setRGB(out[0], out[1], out[2], T.SRGBColorSpace); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; ex[i] = out[3];
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3));
  g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setAttribute('aEx', new T.BufferAttribute(ex, 1)); g.setIndex(idx);
  return g;
}
export const rgb = hex => [(hex >> 16 & 255) / 255, (hex >> 8 & 255) / 255, (hex & 255) / 255];
export const mixc = (o, c, k) => { o[0] += (c[0] - o[0]) * k; o[1] += (c[1] - o[1]) * k; o[2] += (c[2] - o[2]) * k; };

// Merge many simple shapes into one mesh. Each part has its own color, roughness, metalness and glow.
export class Parts {
  constructor() { this.p = []; this.n = []; this.c = []; this.s = []; this.i = []; }
  add(geo, color, { at = [0, 0, 0], rot = [0, 0, 0], sc = 1, rough = 0.55, metal = 0, glow = 0 } = {}) {
    const m = new T.Matrix4().compose(new T.Vector3(...at), new T.Quaternion().setFromEuler(new T.Euler(...rot)), Array.isArray(sc) ? new T.Vector3(...sc) : new T.Vector3(sc, sc, sc));
    const g = geo.clone().applyMatrix4(m), P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color && color === null ? g.attributes.color : null, b = this.p.length / 3, k = new T.Color(color ?? 0xffffff);
    for (let i = 0; i < P.count; i++) { this.p.push(P.getX(i), P.getY(i), P.getZ(i)); this.n.push(N.getX(i), N.getY(i), N.getZ(i)); C ? this.c.push(C.getX(i), C.getY(i), C.getZ(i)) : this.c.push(k.r, k.g, k.b); this.s.push(rough, metal, glow); }
    if (g.index) for (let i = 0; i < g.index.count; i++) this.i.push(b + g.index.getX(i)); else for (let i = 0; i < P.count; i++) this.i.push(b + i);
    return this;
  }
  build() {
    const g = new T.BufferGeometry(), f = (a, n) => new T.BufferAttribute(new Float32Array(a), n);
    g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('color', f(this.c, 3)); g.setAttribute('aSurf', f(this.s, 3)); g.setIndex(this.i); return g;
  }
}
const cache = new Map(), memo = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
// Rounded primitives (soft edges catch the light, so props look like nice toys)
export const G = {
  ball: (w = 20, h = 14) => memo('b' + w + h, () => new T.SphereGeometry(1, w, h)),
  cyl: (a = 1, b = 1, h = 1, s = 18) => memo('c' + [a, b, h, s], () => new T.CylinderGeometry(a, b, h, s)),
  cone: (r = 1, h = 1, s = 16) => memo('k' + [r, h, s], () => new T.ConeGeometry(r, h, s)),
  tor: (R, r, a = Math.PI * 2, s = 24, t = 10) => memo('t' + [R, r, a, s, t], () => new T.TorusGeometry(R, r, t, s, a)),
  cap: (r, l, s = 14) => memo('p' + [r, l, s], () => new T.CapsuleGeometry(r, l, 6, s)),
  box: (w, h, d, r = 0.04, seg = 2) => memo('x' + [w, h, d, r, seg], () => {
    const s = 2 * seg + 1, g = new T.BoxGeometry(1, 1, 1, s, s, s), P = g.attributes.position, N = g.attributes.normal; r = min(r, w / 2, h / 2, d / 2);
    const half = [w / 2, h / 2, d / 2], v = [0, 0, 0], q = [0, 0, 0];
    for (let i = 0; i < P.count; i++) {
      const a = [P.getX(i), P.getY(i), P.getZ(i)];
      for (let k = 0; k < 3; k++) { const t = Math.round((a[k] + 0.5) * s), lo = t <= seg; const ang = lo ? 1 - t / seg : (t - seg - 1) / seg; const dir = Math.tan(ang * Math.PI / 4); v[k] = lo ? -(half[k] - r) : half[k] - r; q[k] = lo ? -dir : dir; }
      const l = hypot(...q) || 1; P.setXYZ(i, v[0] + q[0] / l * r, v[1] + q[1] / l * r, v[2] + q[2] / l * r); N.setXYZ(i, q[0] / l, q[1] / l, q[2] / l);
    }
    return g;
  }),
  extr: (key, pts, d, bevel = 0.02) => memo('e' + key, () => { const s = new T.Shape(); pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); const g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, steps: 1 }); g.translate(0, 0, -d / 2); return g; }),
};
