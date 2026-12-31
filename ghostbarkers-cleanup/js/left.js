// Where is there still slime? Near the end every patch that is left gets a soft golden light with a ring that opens around it, one after the other, so nobody has to search.
import * as T from '../vendor/three.min.js';
const { min, max, hypot, sqrt } = Math, N = 10, GAP = 0.085, FEW = 8;

export function makeLeft(g) {
  const geo = new T.InstancedBufferGeometry(), sq = new T.PlaneGeometry(1, 1), at = new T.InstancedBufferAttribute(new Float32Array(N * 4), 4), kn = new T.InstancedBufferAttribute(new Float32Array(N * 2), 2); geo.index = sq.index; geo.setAttribute('position', sq.attributes.position); geo.setAttribute('aP', at); geo.setAttribute('aK', kn); geo.instanceCount = N;
  // drawn over everything, so a patch behind the dog or a chair shows too
  const m = new T.Mesh(geo, new T.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { uT: { value: 0 } },
    vertexShader: 'attribute vec4 aP; attribute vec2 aK; varying vec2 q,k; void main(){ q=position.xy*2.; k=aK; vec4 e=viewMatrix*vec4(aP.xyz,1.); e.xy+=position.xy*aP.w; gl_Position=projectionMatrix*e; }',
    fragmentShader: `varying vec2 q,k; uniform float uT; void main(){ float r=length(q); if(r>1.||k.x<.004) discard; float w=fract(uT*.42+k.y), rr=.34+.60*(1.-pow(1.-w,2.2)), ring=smoothstep(.055,.0,abs(r-rr))*(1.-w)*smoothstep(0.,.12,w), dark=smoothstep(.12,.0,abs(r-rr))*(1.-w)*.30, glow=exp(-r*r*5.)*(.30+.12*sin(uT*2.6+k.y*6.28));
      vec3 c=vec3(1.,.80,.36); float fade=smoothstep(1.,.8,r)*k.x; gl_FragColor=vec4(c*(ring*1.15+glow)*fade,(ring*.9+dark+glow*.30)*fade); }` }), N); m.frustumCulled = false; m.renderOrder = 8; m.visible = false; g.scene.add(m);
  const slot = Array.from({ length: N }, (_, i) => ({ k: 0, q: null, p: new T.Vector3(), s: 0.5, ph: i * 0.381966 % 1 })); let list = [], wait = 0, shown = 0, more = 0, k = 0;
  return {
    get list() { return list; }, get n() { return shown; }, get k() { return k; },   // n: how many spots to show, 0 while there is still slime all over the place
    clear() { list = []; shown = more = wait = k = 0; slot.forEach(s => { s.k = 0; s.q = null; }); m.visible = false; },
    // room: the slime. share: how much is left. lumps: loose lumps that are left, as {u, v, r}. dry: seconds since the player last hit any
    update(dt, room, share, lumps, dry, on) {
      if (on && (wait -= dt) < 0) { wait = 0.3; list = [];
        if (share < 0.45) { const all = room.patches(45, share < 0.30 ? 0.12 : 0).concat(lumps.map(l => ({ u: l.u, v: l.v, r: l.r, n: 400 }))).sort((a, b) => b.n - a.n); all.forEach(p => { const near = list.find(q => hypot((q.u - p.u) * room.asp, q.v - p.v) < GAP + (q.r + p.r) * 0.5); if (near) { near.n += p.n; near.r = max(near.r, p.r); } else list.push({ ...p }); }); }
        // a patch wiped through the middle is two for a moment: only count up when it stays that way
        const n = share < 0.30 && list.length <= FEW ? list.length : 0; if (n > shown && shown) { if ((more += 0.3) > 1.4) { shown = n; more = 0; } } else { shown = n; more = 0; } }
      if (!on) list = [];
      const goal = !on ? 0 : max(share < 0.30 && list.length ? min(1, 0.45 + (0.30 - share) * 3.5) : 0, dry > 3 && list.length ? 1 : 0); k += (goal - k) * (1 - Math.exp(-dt * 2.2));
      const free = list.slice(0, N); slot.forEach(s => { const q = s.q && free.find(p => hypot((p.u - s.q.u) * room.asp, p.v - s.q.v) < 0.10); if (q) { free.splice(free.indexOf(q), 1); s.q = q; } else { s.q = null; } }); free.forEach(p => { const s = slot.find(x => !x.q && x.k < 0.02); if (s) { s.q = p; g.spot(p.u, p.v, 0.12, s.p); s.s = 0; } });
      slot.forEach((s, i) => { s.k += ((s.q ? k : 0) - s.k) * (1 - Math.exp(-dt * 5)); if (s.q) { g.spot(s.q.u, s.q.v, 0.12, g.tmp); s.p.lerp(g.tmp, 1 - Math.exp(-dt * 6)); const w = min(2.6, max(1.1, s.q.r * 13)); s.s += (w - s.s) * (1 - Math.exp(-dt * 6)); } at.setXYZW(i, s.p.x, s.p.y, s.p.z, max(0.001, s.s)); kn.setXY(i, s.k, s.ph); }); at.needsUpdate = kn.needsUpdate = true; m.material.uniforms.uT.value += dt; m.visible = slot.some(s => s.k > 0.01);
    },
    // the patch closest to x, y on the screen; the same one until it is gone
    nearest(x, y) { let b = null, bd = 1e9; list.forEach(p => { const s = g.toScreen(g.spot(p.u, p.v, 0, g.tmp)), d = hypot(s.x - x, s.y - y) * (this.at && hypot(this.at.u - p.u, this.at.v - p.v) < 0.06 ? 0.4 : 1); if (d < bd) { bd = d; b = p; b.x = s.x; b.y = s.y; } }); this.at = b; return b; } };
}
