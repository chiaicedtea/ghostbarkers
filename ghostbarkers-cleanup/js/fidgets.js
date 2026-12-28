// Things to play with for as long as you like: bubbles to pop, a jar with all the slime that was collected, and a lucky cat for whoever finished every room.
import * as T from '../vendor/three.min.js';
import { U } from './engine.js';
import { G, Parts } from './mesher.js';
import { toyMaterial, inkMaterial, makeCat } from './models.js';
import { glowTex } from './finale.js';
import { GOO } from './slime.js';
const { sin, cos, PI, abs, max, min, hypot, random } = Math, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), clamp = x => max(0, min(1, x));

// ---------- Bubbles: slime puffs up like bubble wrap, and soap bubbles drift by at the end ----------
export function makeBubbles(g) {
  const N = 18, M = new T.Matrix4(), Q = new T.Quaternion(), S = V(), w = V(), b = Array.from({ length: N }, () => ({ s: 0, on: false, p: V(), wait: 0 }));
  const geo = new T.SphereGeometry(1, 26, 18), soap = { value: 0 }, m = new T.InstancedMesh(geo, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...GOO, uT: U.uTime, uSoap: soap }, vertexShader: 'varying vec3 n,v,w; varying vec3 lp; void main(){ lp=position; vec4 q=modelMatrix*instanceMatrix*vec4(position,1.); w=q.xyz; vec4 e=viewMatrix*q; n=normalize(mat3(viewMatrix)*mat3(instanceMatrix)*normal); v=normalize(-e.xyz); gl_Position=projectionMatrix*e; }',
    fragmentShader: `varying vec3 n,v,w,lp; uniform vec3 uGl,uGe,uGs,uGd; uniform float uT,uSoap; void main(){ vec3 N=normalize(n); float nv=max(dot(N,normalize(v)),0.),f=pow(1.-nv,2.2);
      vec3 film=.5+.5*cos(6.2832*(nv*1.4+lp.y*.35+sin(lp.x*3.+uT*.7)*.12+vec3(0.,.33,.67))); vec3 c=mix(mix(uGl*.9,uGl*1.25+uGs*.12,smoothstep(-.6,.9,N.y)),film,mix(.22,.75,uSoap)); c=mix(c,mix(uGe*1.15+.12,vec3(1.),uSoap*.5),f*.65);
      float ink=smoothstep(.22,.10,nv)*(1.-uSoap); c=mix(c,uGd*.5,ink*.75); vec2 h=N.xy-vec2(-.38,.46); float hl=smoothstep(.20,.13,length(h*vec2(1.,1.35))); vec2 h2=N.xy-vec2(.42,-.48); hl+=smoothstep(.11,.05,length(h2))*.55; c+=vec3(1.)*hl;
      gl_FragColor=vec4(c,clamp(mix(.74,.10,uSoap)+f*.55+hl+ink,0.,1.)); }` }), N); m.frustumCulled = false; m.renderOrder = 6; m.visible = false; g.scene.add(m); let step = 0, last = 0, now = 0, kind = '';
  const pop = q => { q.on = false; q.s = 0; q.wait = kind === 'soap' ? 0.8 + random() * 2 : 2.2 + random() * 3; if (now - last > 1.6) step = 0; last = now; g.SFX.bubble(step++); g.buzz(9); const c = kind === 'soap' ? 0xffffff : g.css(); for (let i = 0; i < 11; i++) { const a = i / 11 * PI * 2 + random() * 0.4; g.FX.add(w.copy(q.p).add(V(cos(a) * q.r * 0.8, sin(a) * q.r * 0.8, 0.05)), V(cos(a) * 1.1, sin(a) * 1.1 + 0.3, 0.2), 0.07 + random() * 0.09, 0.55, c, i % 3 ? 3 : 1, 1.6); } q.done && q.done(q); };
  return { m, all: b, pop,
    // under the finger, along the whole stroke since the last frame
    hit(x0, y0, x1, y1) { let n = 0; if (!m.visible) return 0; b.forEach(q => { if (!q.on || q.s < 0.45) return; const a = g.toScreen(q.p), e = g.toScreen(w.copy(q.p).add(V(0, q.r * q.s, 0))), R = max(20, abs(e.y - a.y) * 1.05), dx = x1 - x0, dy = y1 - y0, k = clamp(((a.x - x0) * dx + (a.y - y0) * dy) / (dx * dx + dy * dy || 1)); if (hypot(x0 + dx * k - a.x, y0 + dy * k - a.y) < R) { pop(q); n++; } }); return n; },
    clear() { b.forEach((q, i) => { q.on = false; q.s = 0; q.wait = 0.6 + i * 0.35; }); m.visible = false; kind = ''; },
    // want: '' none, 'goo' on the slime, 'soap' drifting by. place(q) finds a spot and returns false if there is none
    update(dt, t, want, place) { now += dt; if (want !== kind) { if (want === '') { b.forEach(q => { if (q.on) { q.on = false; } }); } else { this.clear(); kind = want; soap.value = want === 'soap' ? 1 : 0; b.forEach((q, i) => { q.wait = want === 'soap' ? 4 + i * 1.5 : 0.8 + i * 0.30; }); } kind = want; } const n = want === 'soap' ? 7 : want === 'goo' ? N : 0; let any = false;
      b.forEach((q, i) => { if (!q.on && i < n && (q.wait -= dt) < 0) { q.ph = random() * 6; if (place(q)) { q.on = true; q.t = 0; q.s = 0; q.v = 0; } else q.wait = 1 + random(); }
        if (q.on) { q.t += dt; q.v += ((1 - q.s) * 60 - q.v * 7) * dt; q.s += q.v * dt; if (want === 'soap') { q.p.y += dt * (0.16 + 0.05 * sin(q.ph)); q.p.x += sin(t * 0.7 + q.ph) * dt * 0.12; if (q.t > 16 || q.p.y > 6.3) { q.on = false; q.wait = 1 + random() * 3; } } else if (q.gone && q.gone()) { q.on = false; q.wait = 1; } }
        const r = q.on ? max(0.0001, q.r * q.s) : 0.0001, y = sin(t * 2.3 + q.ph) * 0.045; if (q.on) any = true; M.compose(q.p, Q, S.set(r * (1 - y), r * (1 + y), r)); m.setMatrixAt(i, M); }); m.visible = any; m.instanceMatrix.needsUpdate = true; } };
}

// ---------- The slime jar: one colour for each clean room. Swirl it and the colours marble, leave it and they settle ----------
export function makeJar(g, COL) {
  const root = new T.Group(), body = new T.Group(); root.add(body); root.visible = false; g.scene.add(root); const R = 0.30, H = 0.74;
  const u = { uT: U.uTime, uL: { value: 0 }, uS: { value: new T.Vector2() }, uA: { value: 0 }, uM: { value: 0 }, uN: { value: 1 }, uC: { value: [V(), V(), V(), V(), V()] }, uD: { value: [V(), V(), V(), V(), V()] }, uE: { value: V() }, uB: { value: 0 } };
  const pts = [[0.001, 0.02], [0.22, 0.02], [0.285, 0.05], [R, 0.12], [R, H - 0.16], [0.285, H - 0.09], [0.23, H - 0.03], [0.22, H]].map(q => new T.Vector2(...q));
  const glass = new T.Mesh(new T.LatheGeometry(pts, 44), new T.ShaderMaterial({ transparent: true, uniforms: u, vertexShader: 'varying vec3 p,n; void main(){ p=position; n=normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 p,n; uniform vec3 uC[5],uD[5],uE; uniform vec2 uS; uniform float uT,uL,uA,uM,uN,uB;
    float h(vec3 q){ q=fract(q*vec3(.1031,.11369,.13787)); q+=dot(q,q.yzx+19.19); return fract((q.x+q.y)*q.z); }
    float ns(vec3 q){ vec3 i=floor(q),f=fract(q); f=f*f*(3.-2.*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
    vec3 pick(float k,bool dk){ vec3 c=dk?uD[0]:uC[0]; for(int i=1;i<5;i++) c=mix(c,dk?uD[i]:uC[i],smoothstep(float(i)-.15,float(i)+.15,k)); return c; }
    float top(vec2 q){ return uL+dot(uS,q)+(sin(q.x*16.+uT*6.)+sin(q.y*14.-uT*5.))*.010*min(1.,uM+uB); }
    void main(){ vec3 N=normalize(n),d=normalize(p-uE),c=vec3(0.); float a=0.,nv=abs(dot(N,d)),t0=top(p.xz); bool in0=p.y<t0; vec3 q=p; float lit=1.;
      if(!in0){ float den=d.y-dot(uS,d.xz); float t=(t0-p.y)/min(den,-1e-4); vec3 z=p+d*t; if(den<-1e-4&&t>0.&&length(z.xz)<${(R - 0.012).toFixed(3)}){ q=z; in0=true; lit=1.45; } }
      if(in0){ // marbling: the noise is wound up by the spin
        float s=sin(uA*(1.2-length(q.xz)*2.)),k0=cos(uA*(1.2-length(q.xz)*2.)); vec3 z=vec3(q.x*k0-q.z*s,q.y,q.x*s+q.z*k0); float w=ns(z*vec3(7.,5.,7.)+uT*.12),w2=ns(z*vec3(13.,9.,13.)-uT*.10+w*2.);
        float k=clamp(q.y/max(uL,.02),0.,.999)*uN+(w-.5)*(.25+uM*3.2)+(w2-.5)*uM*1.4-.0; k=clamp(k,0.,uN-.01)-.5+.5; c=mix(pick(k,true),pick(k,false),smoothstep(.10,.75,w2*.65+.35*(q.y/.6)+.12)); c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,1.35)*.78*lit;
        float gl=pow(ns(z*31.+vec3(0.,uT*.35,0.)),9.)*5.+pow(ns(z*17.-vec3(0.,uT*.22,0.)),10.)*7.; c+=vec3(1.,.95,.8)*gl*(.20+uM*.35); c+=pick(k,false)*(.04+uB*.45)+pow(1.-nv,2.)*pick(k,false)*.30; if(lit<1.2) c+=vec3(1.)*smoothstep(.022,.0,t0-p.y)*.35; a=.95; }
      float f=pow(1.-nv,2.5); c=mix(c,vec3(.85,.95,1.),f*.45*(1.-a*.4)); a=max(a,.10+f*.6); float ang=atan(p.x-.0,p.z); float hl=smoothstep(.10,.05,abs(ang+.75))*smoothstep(.10,.16,p.y)*smoothstep(.62,.54,p.y)+smoothstep(.045,.02,abs(ang+.52))*smoothstep(.3,.34,p.y)*smoothstep(.56,.5,p.y)*.7; c+=vec3(1.)*hl*.75; a=max(a,hl*.8);
      float ink=smoothstep(.30,.20,nv)*step(.03,p.y); c=mix(c,vec3(.10,.06,.15),ink*.9); a=max(a,ink*.9);   // the same drawn outline as everything else
      gl_FragColor=vec4(c,a); }` })); glass.renderOrder = 5; body.add(glass);
  const lid = new T.Mesh(new Parts().add(G.cyl(0.255, 0.255, 0.10, 36), 0xe8b85c, { at: [0, H + 0.03, 0], metal: 0.55, rough: 0.28 }).add(G.tor(0.255, 0.022, PI * 2, 40, 8), 0xffd98a, { at: [0, H - 0.015, 0], rot: [PI / 2, 0, 0], metal: 0.55, rough: 0.28 }).add(G.cone(0.10, 0.17, 4), 0xe8b85c, { at: [-0.14, H + 0.14, 0], rot: [0, PI / 4, 0.25], sc: [1, 1, 0.6], metal: 0.55, rough: 0.28 }).add(G.cone(0.10, 0.17, 4), 0xe8b85c, { at: [0.14, H + 0.14, 0], rot: [0, PI / 4, -0.25], sc: [1, 1, 0.6], metal: 0.55, rough: 0.28 }).add(G.tor(0.285, 0.020, PI * 2, 44, 8), 0xe8b85c, { at: [0, 0.03, 0], rot: [PI / 2, 0, 0], metal: 0.55, rough: 0.28 }).build(), toyMaterial()); lid.castShadow = true; lid.add(new T.Mesh(lid.geometry, inkMaterial(0.010))); body.add(lid);
  let tx = 0, tz = 0, vx = 0, vz = 0, lx = 0, lz = 0, wx = 0, wz = 0, spin = 0, mix = 0, lev = 0, goal = 0, pop = 0, pv = 0, held = false, px = 0, py = 0, out = 0, glug = 0, sq = 0, sv = 0; const inv = new T.Matrix4();
  return { root, get held() { return held; }, get level() { return lev; }, get mix() { return mix; },
    show(at, rooms, fresh) { root.position.set(...at); root.visible = true; pop = 0; pv = 0; mix = fresh ? 1 : 0.3; tx = tz = vx = vz = lx = lz = wx = wz = spin = sq = sv = 0; held = false; const n = max(1, rooms.length); u.uN.value = n; for (let i = 0; i < 5; i++) { const c = COL(rooms[min(i, n - 1)]); u.uC.value[i].set(...c.lit); u.uD.value[i].set(...c.deep).multiplyScalar(1.5); } goal = 0.18 + n * 0.082; lev = fresh ? max(0.04, goal - 0.082) : goal; if (n === 1 && fresh) lev = 0.03; out = 0; },
    hide() { root.visible = false; held = false; },
    near(x, y) { if (!root.visible || pop < 0.6) return false; const a = g.toScreen(root.position.clone().add(V(0, 0.40, 0))), e = g.toScreen(root.position.clone().add(V(0, 0.92, 0))), r = max(30, abs(e.y - a.y)); return hypot((x - a.x) * 1.25, y - a.y) < r; },
    down() { held = true; px = g.ptr.x; py = g.ptr.y; sv += 5; g.SFX.gloop(random()); g.buzz(12); u.uB.value = 1; for (let i = 0; i < 5; i++) g.FX.add(root.position.clone().add(V((random() - 0.5) * 0.3, lev * 0.9, 0.3)), V((random() - 0.5) * 0.3, 0.5 + random() * 0.4, 0.1), 0.10, 1.4, 0xffffff, 3); },
    update(dt, t) { if (!root.visible) return; out += dt; pv += ((1 - pop) * 120 - pv * 10) * dt; pop += pv * dt; if (out > 0.8) { const f = min(goal - lev, dt * 0.11); if (f > 0.0002) { lev += f; glug -= dt; if (glug < 0) { glug = 0.34; g.SFX.gloop(lev / goal); } } }
      if (held && !g.ptr.on) { held = false; } if (held) { const dx = (g.ptr.x - px) / g.E.h, dy = (g.ptr.y - py) / g.E.h; px = g.ptr.x; py = g.ptr.y; vx += dx * 70; vz += dy * 45; spin += dx * 26 + dy * 8; mix = min(1, mix + hypot(dx, dy) * 2.6); glug -= hypot(dx, dy) * 6; if (glug < 0) { glug = 1; g.SFX.gloop(random()); g.buzz(6); } }
      // the jar leans on a spring, the slime leans the other way and a little later
      const n = max(1, Math.ceil(dt * 90)), h = dt / n; for (let i = 0; i < n; i++) { vx += (-tx * 90 - vx * 6) * h; vz += (-tz * 90 - vz * 6) * h; tx += vx * h; tz += vz * h; wx += ((tx * 1.9 - lx) * 70 - wx * 2.6) * h; wz += ((tz * 1.9 - lz) * 70 - wz * 2.6) * h; lx += wx * h; lz += wz * h; sv += (-sq * 200 - sv * 8) * h; sq += sv * h; }
      tx = max(-0.5, min(0.5, tx)); tz = max(-0.4, min(0.4, tz)); lx = max(-0.8, min(0.8, lx)); lz = max(-0.8, min(0.8, lz)); mix = max(0, mix - dt * (held ? 0 : 0.10)); u.uB.value = max(0, u.uB.value - dt * 1.6); spin *= Math.exp(-dt * 0.7); u.uA.value += spin * dt; if (abs(u.uA.value) > 9) u.uA.value -= Math.sign(u.uA.value) * (abs(u.uA.value) - 9) * min(1, dt * 2);
      body.rotation.set(tz * 0.55, 0, -tx * 0.55); const s = max(0.001, pop); root.scale.set(s * (1 + sq * 0.35), s * (1 - sq * 0.35), s * (1 + sq * 0.35)); u.uL.value = lev; u.uS.value.set(lx * 0.9, -lz * 0.9); u.uM.value = mix; root.updateMatrixWorld(true); u.uE.value.copy(g.E.camera.position).applyMatrix4(inv.copy(glass.matrixWorld).invert()); } };
}


// The extra for all five rooms: a golden lucky cat that comes to every ending from then on. It drifts around the dog, follows a finger a little, and a tap makes it spin and throw stars.
export function makeLucky(g) {
  const root = new T.Group(), cat = makeCat('gold', 0xffb51f, 0xffef9a), halo = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: glowTex(), color: 0xffc860, transparent: true, opacity: 0.35, depthWrite: false, blending: T.AdditiveBlending })); halo.scale.setScalar(1.5); halo.position.set(0, 0.25, -0.2); cat.scale.setScalar(0.34); root.add(cat, halo); root.visible = false; g.scene.add(root); let T0 = 0, spin = 0, sv = 0, n = 0, wait = 0; const at = V(), to = V();
  return { root, get on() { return root.visible; },
    show(delay = 0, around = [0.46, 1.70]) { root.visible = true; T0 = 0; wait = delay; spin = sv = 0; to.set(around[0], 0, around[1]); at.set(3.6, 4.4, 1.2); root.position.copy(at); root.scale.setScalar(0.001); },
    hide() { root.visible = false; },
    tap() { if (!root.visible || wait > 0) return false; const a = g.toScreen(root.position.clone().add(V(0, 0.22, 0))); if (hypot(a.x - g.ptr.x, a.y - g.ptr.y) > g.E.h * 0.062) return false; sv += 13; g.SFX.mew(n % 5); [0, 1, 2].forEach(i => g.later(i * 0.07, () => g.SFX.scale(7 + (n % 4) * 2 + i * 2))); n++; g.buzz([10, 30, 10]); for (let i = 0; i < 16; i++) { const w = i / 16 * PI * 2; g.FX.add(root.position.clone().add(V(cos(w) * 0.2, 0.25 + sin(w) * 0.2, 0.2)), V(cos(w) * 1.1, sin(w) * 1.1 + 0.5, 0.2), 0.14, 1.3, i % 2 ? 0xffd34a : 0xfff0b0, 1, 0.9); } return true; },
    update(dt, t) { if (!root.visible) return; if (wait > 0) { wait -= dt; if (wait <= 0) { g.SFX.chime(4); g.SFX.mew(3); } return; } T0 += dt; const w = T0 * 0.42 + 0.6, P = V(to.x + cos(w) * 1.02, 1.42 + sin(T0 * 0.8) * 0.16, to.z + sin(w) * 0.55 - 0.1), k = 1 - Math.exp(-dt * min(2.4, 0.5 + T0)); at.lerp(P, k); root.position.copy(at); root.scale.setScalar(min(1, T0 * 1.6)); spin += sv * dt; sv *= Math.exp(-dt * 1.7); if (abs(sv) < 0.6) spin += (Math.round(spin / (PI * 2)) * PI * 2 - spin) * min(1, dt * 3); cat.rotation.set(0, spin - sin(w) * 0.35, sin(t * 1.7) * 0.10); halo.material.opacity = 0.30 + 0.08 * sin(t * 2.2); if (random() < dt * (T0 < 2.5 ? 26 : 3)) g.FX.add(at.clone().add(V((random() - 0.5) * 0.3, 0.1 + random() * 0.3, 0)), V(0, -0.12, 0), 0.10, 1.6, 0xffe08a, 1); } };
}
