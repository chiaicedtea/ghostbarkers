// Life in the background: slow things that move while you clean, a few for each room, and soft shapes close to the eye for depth.
// Nothing here can be wiped, tapped or missed. It stays slow and away from the slime, so it never pulls at the player.
import * as T from '../vendor/three.min.js';
import { U } from './engine.js';
import { sdf as S, sculpt, smooth, rgb, mixc, Parts, G } from './mesher.js';
import { toyMaterial } from './models.js';

const { sin, cos, PI, abs, max, min, random, hypot, floor } = Math, TAU = PI * 2, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), clamp = x => max(0, min(1, x)), ease = k => k * k * (3 - 2 * k);

// ---------- Close to the eye: dark, out of focus, in the bottom corners. They slide the furthest when the view moves. ----------
const ink = { uK: { value: 0 }, uC: { value: new T.Color(0x0d0a1c) }, uR: { value: new T.Color(0x39406e) } };
const nearM = new T.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, uniforms: ink, vertexShader: 'varying vec3 n,v; void main(){ vec4 p=modelViewMatrix*vec4(position,1.); n=normalMatrix*normal; v=-p.xyz; gl_Position=projectionMatrix*p; }',
  fragmentShader: 'uniform float uK; uniform vec3 uC,uR; varying vec3 n,v; void main(){ vec3 N=normalize(n); float f=abs(dot(N,normalize(v))); gl_FragColor=vec4(uC+uR*smoothstep(.75,.15,f)*smoothstep(-.3,.9,N.y),uK*smoothstep(.02,.50,f)); }' });
const ball = (p, x, y, z, a, b, c = a, rot = 0) => p.add(G.ball(16, 12), 0xffffff, { at: [x, y, z], sc: [a, b, c], rot: [0, 0, rot] });
const NEAR = {
  // leaves of a house plant
  leaves: (p, s) => { [[-0.42, 0.18, 0.9], [-0.12, 0.42, 0.35], [0.16, 0.36, -0.15], [0.42, 0.16, -0.75]].forEach(([x, y, r]) => ball(p, x * s, y, 0, 0.10, 0.38, 0.05, r * s)); },
  // two cats in the front row, watching
  cats: (p, s) => { [[-0.30 * s, 0.10, 1], [0.34 * s, 0.02, 0.86]].forEach(([x, y, k]) => { ball(p, x, y, 0, 0.27 * k, 0.24 * k, 0.2); [-1, 1].forEach(e => p.add(G.cone(0.10 * k, 0.24 * k, 14), 0xffffff, { at: [x + e * 0.16 * k, y + 0.25 * k, 0], rot: [0, 0, -e * 0.32] })); ball(p, x, y - 0.36, 0, 0.34 * k, 0.24, 0.2); }); },
};
const LOOKS = { apartment: ['leaves', 'cats'], theater: ['cats', 'cats'], garden: ['leaves', 'leaves'], station: ['cats', 'cats'], bakery: ['cats', 'cats'] };

export function makeNear(scene) {
  const made = {}, eye = V(); let k = 0; const build = id => [-1, 1].map((s, i) => { const p = new Parts(); NEAR[LOOKS[id][i]](p, s); const m = new T.Mesh(p.build(), nearM); m.renderOrder = 8; m.frustumCulled = false; m.visible = false; scene.add(m); return m; });
  // edge: half the visible width at distance 1, low: how far down the screen reaches, on: 0 or 1, wake: how light the room is
  return { update(dt, t, id, { cam, look, edge, low, on, wake }) { const g = made[id] ||= build(id); k += (on - k) * (1 - Math.exp(-dt * 2.5)); ink.uK.value = k * 0.92; Object.keys(made).forEach(q => made[q].forEach(m => { m.visible = q === id && k > 0.01; })); if (k < 0.01) return; ink.uC.value.setRGB(0.010 + 0.022 * wake, 0.008 + 0.008 * wake, 0.030 + 0.006 * wake); ink.uR.value.setRGB(0.05 + 0.26 * wake, 0.06 + 0.10 * wake, 0.17 - 0.06 * wake);
      // the bottom corners of the resting view, on a plane near the player
      const Z = 5.0, f = eye.copy(look).sub(cam).normalize(), a = f.y, b = -f.z, dy = a - low * b, dz = -b - low * a, d = (Z - cam.z) / dz; g.forEach((m, i) => { const s = i ? 1 : -1; m.position.set(s * (edge * d + 0.10), cam.y + dy * d - 0.02 + sin(t * 0.8 + i * 2) * 0.012, Z); m.rotation.z = sin(t * 0.55 + i * 1.7) * 0.035; m.scale.setScalar(0.92 + min(0.5, edge * 0.6)); }); } };
}

// ---------- What moves in each room ----------
const coat = (sl, o) => sl.coat(toyMaterial(o));
const LIFE = {
  // A wooden mouse on wheels trundles along the wall, stops, looks around and goes on. Meowmallow strolls past the window (in the window's own picture).
  apartment({ mesh, root }, R) {
    const g = new T.Group(), p = new Parts(), w = { rough: 0.5 }; root.add(g); p.add(G.ball(20, 14), 0xf2b45c, { at: [0, 0.17, 0], sc: [0.24, 0.15, 0.13], ...w }).add(G.cone(0.10, 0.18, 16), 0xf2b45c, { at: [0.25, 0.15, 0], rot: [0, 0, -PI / 2], ...w }).add(G.ball(10, 8), 0xd8455f, { at: [0.35, 0.15, 0], sc: 0.032 });
    [-1, 1].forEach(s => p.add(G.cyl(0.085, 0.085, 0.025, 20), 0xf7cf8c, { at: [0.08, 0.31, s * 0.09], rot: [PI / 2, 0, 0], ...w }).add(G.cyl(0.05, 0.05, 0.03, 16), 0xf08aa0, { at: [0.08, 0.31, s * 0.09 + 0.003], rot: [PI / 2, 0, 0] }).add(G.ball(8, 6), 0x1b1024, { at: [0.22, 0.22, s * 0.075], sc: 0.022 }));
    for (let i = 0; i < 7; i++) p.add(G.ball(8, 6), 0xd8455f, { at: [-0.24 - i * 0.045, 0.15 + sin(i * 0.9) * 0.03, 0], sc: 0.022 }); mesh(p.build(), { to: g, ink: 0.008 });
    const wh = [[0.13, 0.12], [0.13, -0.12], [-0.13, 0.12], [-0.13, -0.12]].map(([x, z]) => mesh(new Parts().add(G.cyl(0.065, 0.065, 0.03, 18), 0x4f9f9a, { rot: [PI / 2, 0, 0] }).add(G.box(0.10, 0.02, 0.034, 0.004, 1), 0xfff2dc).build(), { to: g, at: [x, 0.065, z], ink: 0.005 })); let x = -2.0, dir = 1, stop = 2, turn = 0;
    return (dt, t, FX) => { if (stop > 0) { stop -= dt; g.rotation.z = max(0, sin(t * 9)) * 0.05 * (stop < 1.2 && stop > 0.5 ? 1 : 0); } else { const v = 0.42 * dir * dt; x += v; wh.forEach(m => { m.rotation.z -= abs(v) / 0.065; }); g.position.y = abs(sin(t * 11)) * 0.006; if (abs(x) > 2.35) { dir = x > 0 ? -1 : 1; stop = 1.6 + random() * 2; } else if (random() < dt * 0.16) stop = 1.2 + random() * 1.8; }
      turn += ((dir > 0 ? 0 : PI) - turn) * (1 - Math.exp(-dt * 4)); g.rotation.y = turn; g.position.x = x; g.position.z = 2.75; };
  },
  // Spotlights are being tried out on the curtain, and somebody walks up and down behind it
  theater({ root, mesh }, R, sl) {
    const spot = [0xffd9a0, 0xb8a0ff].map((c, i) => { const m = new T.Mesh(new T.CircleGeometry(0.72, 40), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { c: { value: new T.Color(c) }, k: { value: 0 } }, vertexShader: 'varying vec2 q; void main(){ q=position.xy/.72; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform vec3 c; uniform float k; varying vec2 q; void main(){ float r=length(q); gl_FragColor=vec4(c*k*(smoothstep(1.,.86,r)*.75+smoothstep(1.,.2,r)*.35),1.); }' })); m.renderOrder = 3; m.position.z = -1.22; root.add(m); return m; });
    // the shadow of a cat, lit from behind the cloth
    const cat = new T.Mesh(new T.PlaneGeometry(3.7, 2.6), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { x: { value: 0 }, d: { value: 1 }, w: { value: 0 }, k: { value: 0 }, sit: { value: 0 }, uT: U.uTime }, vertexShader: 'varying vec2 q; void main(){ q=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform float x,d,w,k,sit,uT; varying vec2 q; float cap(vec2 p,vec2 a,vec2 b,float r){ vec2 u=p-a,v=b-a; return length(u-v*clamp(dot(u,v)/dot(v,v),0.,1.))-r; } float mn(float a,float b){ float h=clamp(.5+.5*(b-a)/.09,0.,1.); return mix(b,a,h)-.09*h*(1.-h); }
      void main(){ vec2 p=q-vec2(x,-.10+abs(sin(w))*.025); p.x*=d; float s=mix(0.,.22,sit); vec2 hd=vec2(.44,.34+s*.7); float f=cap(p,vec2(-.28,0.),vec2(.26,.05+s),.19); f=mn(f,length((p-hd)*vec2(.92,1.))-.21); vec2 e=p-hd; for(int i=0;i<2;i++){ float o=i==0?-.13:.12; vec2 u=e-vec2(o,.14); f=min(f,max(abs(u.x-u.y*o*.8)-.085*(1.-u.y/.20),-u.y)); }
        for(int i=0;i<4;i++){ float g=float(i), h=(g<2.?-.30:.24)+mod(g,2.)*.10, a=sin(w+(mod(g,2.)+floor(g/2.)*.5)*3.1416)*.15*(1.-sit); f=mn(f,cap(p,vec2(h,-.05),vec2(h+a,-.40),.055)); }
        float t=sin(uT*1.7)*.10; f=mn(f,cap(p,vec2(-.42,.05),vec2(-.66,.30),.050)); f=mn(f,cap(p,vec2(-.66,.30),vec2(-.62+t,.62),.045)); gl_FragColor=vec4(.10,.0,.06,smoothstep(.05,-.03,f)*k*.68); }` })); cat.position.set(0, 2.55, -1.21); cat.renderOrder = 4; root.add(cat); const u = cat.material.uniforms; let px = -2.8, goal = 0.4, wait = 0, sit = 0;
    return (dt, t, FX) => { const lit = R.on.crest, shut = 1 - clamp(R.on.curtain * 3), aw = 1 - 0.85 * sl.u.uSlZ.value * (1 - lit); spot.forEach((m, i) => { m.position.x = sin(t * (0.31 + i * 0.07) + i * 2.4) * 1.25; m.position.y = 3.0 + sin(t * (0.43 - i * 0.05) + i) * 0.9; m.scale.set(1 + 0.12 * sin(t * 0.31), 1.1, 1); m.material.uniforms.k.value = (0.05 + 0.20 * lit) * shut * aw; m.visible = shut > 0.02; });
      cat.visible = shut > 0.02; if (!cat.visible) return; if (wait > 0) { wait -= dt; sit += ((wait > 0.5 ? 1 : 0) - sit) * (1 - Math.exp(-dt * 4)); } else { const q = goal - px; u.d.value = q > 0 ? 1 : -1; px += u.d.value * min(abs(q), dt * 0.42); u.w.value += dt * 5.2; sit *= Math.exp(-dt * 6); if (abs(q) < 0.01) { if (abs(px) > 2.4) { goal = (random() - 0.5) * 1.8; wait = 1 + random() * 3; } else { wait = 2.5 + random() * 2; goal = random() < 0.5 ? -2.7 : 2.7; } } }
      u.x.value = px; u.sit.value = sit; u.k.value = shut * aw * smooth(2.1, 1.3, abs(px)); }; },
  // Balloons drift over the city at dawn, one of them with cat ears
  garden({ root, mesh }, R, sl) {
    const M = coat(sl), make = (c1, c2, cat) => { const g = new T.Group(); root.add(g); const p = new Parts(); for (let i = 0; i < 12; i++) p.add(new T.SphereGeometry(0.5, 4, 18, i / 12 * TAU, TAU / 12), i % 2 ? c1 : c2, { sc: [1, 1.08, 1], rough: 0.7 }); p.add(G.cone(0.30, 0.34, 18), c1, { at: [0, -0.56, 0], rot: [PI, 0, 0], rough: 0.7 }).add(G.box(0.20, 0.15, 0.20, 0.03), 0xb98450, { at: [0, -0.95, 0], rough: 0.9 }); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => p.add(G.cyl(0.006, 0.006, 0.26, 4), 0x6b4a3a, { at: [a * 0.09, -0.78, b * 0.09] }));
      if (cat) { [-1, 1].forEach(s => p.add(G.cone(0.17, 0.32, 4), c2, { at: [s * 0.28, 0.54, 0], rot: [0, 0, -s * 0.42], rough: 0.7 }).add(G.ball(10, 8), 0x3a2440, { at: [s * 0.17, 0.06, 0.475], sc: [0.035, 0.055, 0.02] })); p.add(G.ball(10, 8), 0xf08aa0, { at: [0, -0.04, 0.50], sc: [0.04, 0.028, 0.02] }); } mesh(p.build(), { to: g, mat: M, ink: 0.012, cast: false }); return g; };
    const L = [[make(0xfff3e2, 0xffc0c8, true), 1.0, -3.9, 4.35, 0.10, 0.5], [make(0xf2a65a, 0xfff0d0), 0.62, -4.5, 3.7, 0.075, 4.6], [make(0x8fb8f0, 0xf4e6ff), 0.48, -4.8, 4.9, 0.055, 8.2]];
    return (dt, t) => { L.forEach(([g, s, z, y, v, ph], i) => { const W = 11, x = ((t * v + ph) % W) - W / 2; g.position.set(x * (i === 1 ? -1 : 1) + U.uEye.value.x * (0.18 + i * 0.2), y + sin(t * 0.4 + ph) * 0.10, z); g.scale.setScalar(s); g.rotation.set(0, sin(t * 0.2 + ph) * 0.35, sin(t * 0.5 + ph) * 0.03); }); };
  },
  // A pigeon walks up and down the platform and pecks at crumbs, moths circle the lamps, and trains go by on another line
  station({ root, mesh }, R, sl) {
    const g = new T.Group(), head = new T.Group(), w = { rough: 0.6 }; root.add(g); g.add(head); mesh(new Parts().add(G.ball(20, 14), 0x8d97b8, { at: [0, 0.20, 0], sc: [0.19, 0.13, 0.12], rot: [0, 0, 0.18], ...w }).add(G.ball(14, 10), 0x6c7599, { at: [-0.05, 0.22, 0], sc: [0.17, 0.085, 0.135], rot: [0, 0, 0.10], ...w }).add(G.cone(0.075, 0.24, 12), 0x5b6388, { at: [-0.24, 0.17, 0], rot: [0, 0, 1.42], sc: [1, 1, 0.9], ...w }).build(), { to: g, ink: 0.007 });
    mesh(new Parts().add(G.cap(0.062, 0.12), 0x4fa89a, { at: [0, 0.02, 0], rot: [0, 0, -0.25], rough: 0.3 }).add(G.ball(16, 12), 0x8d97b8, { at: [0.035, 0.13, 0], sc: 0.082, ...w }).add(G.cone(0.028, 0.085, 10), 0xf0b050, { at: [0.135, 0.12, 0], rot: [0, 0, -PI / 2] }).add(G.ball(8, 6), 0xff8a4a, { at: [0.065, 0.15, 0.066], sc: 0.022 }).add(G.ball(8, 6), 0xff8a4a, { at: [0.065, 0.15, -0.066], sc: 0.022 }).add(G.ball(8, 6), 0x1b1024, { at: [0.070, 0.15, 0.080], sc: 0.012 }).build(), { to: head, ink: 0.007 }); const feet = [1, -1].map(s => mesh(new Parts().add(G.cyl(0.011, 0.011, 0.10, 6), 0xf08a60, { at: [0, 0.05, 0] }).add(G.box(0.07, 0.012, 0.05, 0.004, 1), 0xf08a60, { at: [0.015, 0.006, 0] }).build(), { to: g, at: [0.01, 0, s * 0.045], ink: 0 }));
    let x = 2.1, dir = -1, turn = PI, wait = 1, step = 0, peck = 0; const moth = [0, 1, 2].map(i => { const m = new T.Mesh(new T.SphereGeometry(0.030, 8, 6), new T.MeshBasicMaterial({ color: [0xffe6b0, 0xffd0e0, 0xd0f0ff][i] })); m.scale.set(1.6, 0.7, 1); root.add(m); return m; });
    // the windows of a passing train, thrown on the tiles
    const pass = new T.Mesh(new T.PlaneGeometry(12.6, 2.6), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { k: { value: 0 }, s: { value: 0 } }, vertexShader: 'varying vec2 q; void main(){ q=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform float k,s; varying vec2 q; void main(){ float x=q.x+q.y*.18+s; vec2 c=vec2(mod(x,1.7)-.85,q.y); float d=max(abs(c.x)-.50,abs(c.y)-.62); gl_FragColor=vec4(vec3(1.,.72,.40)*smoothstep(.22,-.10,d)*k*smoothstep(6.2,4.4,abs(q.x)),1.); }' })); pass.position.set(0, 1.75, -2.33); pass.renderOrder = 2; root.add(pass); let next = 5, go = 0;
    return (dt, t) => { if (wait > 0) { wait -= dt; step *= Math.exp(-dt * 8); peck += dt; } else { peck = 0; step += dt * 11; x += dir * dt * 0.36; if (abs(x) > 2.3) { dir = x > 0 ? -1 : 1; } if (random() < dt * 0.35) wait = 1.4 + random() * 2.2; } turn += ((dir > 0 ? 0 : PI) - turn) * (1 - Math.exp(-dt * 6)); g.rotation.y = turn; g.position.set(x, 0.02 + abs(sin(step)) * 0.008, 2.78); feet.forEach((f, i) => { const a = sin(step + i * PI); f.position.x = 0.01 + a * 0.05; f.position.y = max(0, cos(step + i * PI)) * 0.03 * (wait > 0 ? 0 : 1); });
      const p = wait > 0 && peck > 0.5 ? max(0, sin((peck - 0.5) * 7)) * (sin(peck * 1.3) > 0 ? 1 : 0) : 0; head.position.set(0.15 + (wait > 0 ? 0 : sin(step * 2) * 0.025) + p * 0.05, 0.27 - p * 0.13, 0); head.rotation.z = -p * 1.35; head.rotation.y = wait > 0 && !p ? sin(t * 1.9) * 0.6 : 0;
      moth.forEach((m, i) => { const L = R.globes[i % 2], a = t * (1.5 + i * 0.37) + i * 2.1; m.position.set(L.position.x + cos(a) * (0.42 + 0.08 * sin(t * 2.3 + i)), L.userData.y + sin(a * 1.7) * 0.22, L.position.z + sin(a) * 0.40); m.rotation.z = sin(t * 26 + i) * 0.7; m.visible = R.on.lamps > 0.3; });
      const quiet = R.on.train < 0.1; if (quiet && (next -= dt) < 0) { next = 13 + random() * 6; go = 4.2; } go = max(0, go - dt); pass.visible = go > 0; if (go > 0) { pass.material.uniforms.s.value += dt * 3.4; pass.material.uniforms.k.value = min(1, go * 1.2, (4.2 - go) * 1.2) * (0.10 + 0.16 * R.on.lamps) * (1 - 0.6 * sl.u.uSlZ.value); } }; },
};
export const addLife = (id, K, sl, R) => { const f = LIFE[id] && LIFE[id](K, R, sl), old = R.update; if (f) R.update = (dt, t, clean, FX) => { old(dt, t, clean, FX); f(dt, t, FX); }; };
