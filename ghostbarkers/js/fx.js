// Particles, blaster beams, rings and lane warnings.
import * as T from '../vendor/three.min.js';
import { U, BEND_GLSL } from './engine.js';
import { NOISE } from './models.js';

const share = m => { Object.keys(U).forEach(k => { m.uniforms[k] = U[k]; }); return m; };
const premul = { transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendEquation: T.AddEquation };

export class Particles {
  constructor(scene, max = 1400) {
    this.max = max; this.i = 0; const g = this.g = new T.BufferGeometry();
    this.p = new Float32Array(max * 3); this.c = new Float32Array(max * 4); this.s = new Float32Array(max * 2); this.v = new Float32Array(max * 3); this.l = new Float32Array(max * 4);
    const at = (n, a, k) => { const b = new T.BufferAttribute(a, k); b.setUsage(T.DynamicDrawUsage); g.setAttribute(n, b); }; at('position', this.p, 3); at('aCol', this.c, 4); at('aS', this.s, 2);
    this.scale = { value: 600 };
    const m = share(new T.ShaderMaterial({ ...premul, uniforms: { uPx: this.scale }, vertexShader: `attribute vec4 aCol; attribute vec2 aS; varying vec4 vC; varying float vK; uniform float uPx; ${BEND_GLSL} void main(){ vC=aCol; vK=aS.y; vec3 w=(modelMatrix*vec4(position,1.)).xyz; vec4 mv=viewMatrix*vec4(bendWorld(w),1.); gl_Position=projectionMatrix*mv; gl_PointSize=min(aS.x*uPx/max(.5,-mv.z),220.); if(aS.x<=0.) gl_Position=vec4(2.,2.,2.,1.); }`,
      fragmentShader: `varying vec4 vC; varying float vK; void main(){ vec2 d=gl_PointCoord-.5; float r=length(d)*2.; float a;
        if(vK<.5){ a=pow(max(1.-r,0.),2.2)+smoothstep(.35,.0,r)*.8; gl_FragColor=vec4(vC.rgb*a*vC.a,0.); }             // glow
        else if(vK<1.5){ a=smoothstep(1.,.82,r)*vC.a; float l=.72+.45*smoothstep(.6,-.5,d.y*2.+d.x); gl_FragColor=vec4(vC.rgb*l*a,a); }  // solid bit
        else if(vK<2.5){ a=pow(max(1.-r,0.),1.5)*vC.a; gl_FragColor=vec4(vC.rgb*a,a*.6); }                                 // smoke
        else { float q=max(1.-abs(d.x)*14.*(1.+abs(d.y)*4.),0.)*max(1.-abs(d.y)*2.,0.)+max(1.-abs(d.y)*14.*(1.+abs(d.x)*4.),0.)*max(1.-abs(d.x)*2.,0.); gl_FragColor=vec4(vC.rgb*q*vC.a,0.); } }` }));
    this.pts = new T.Points(g, m); this.pts.frustumCulled = false; this.pts.renderOrder = 5; scene.add(this.pts); this.tmp = new T.Color();
  }
  // kind: 0 glow, 1 solid, 2 smoke, 3 sparkle
  emit(x, y, z, vx, vy, vz, size, life, color, kind = 0, boost = 2.2, grav = 0) {
    const i = this.i = (this.i + 1) % this.max, c = this.tmp.set(color), k = kind === 1 || kind === 2 ? 1 : boost; this.p.set([x, y, z], i * 3); this.v.set([vx, vy, vz], i * 3); this.c.set([c.r * k, c.g * k, c.b * k, 1], i * 4); this.s.set([size, kind], i * 2); this.l.set([life, life, size, grav], i * 4);
  }
  burst(x, y, z, color, n = 20, speed = 6, size = 0.35, kind = 0, grav = 9) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, u = Math.random() * 2 - 1, r = Math.sqrt(1 - u * u), s = speed * (0.35 + Math.random() * 0.75); this.emit(x, y, z, Math.cos(a) * r * s, u * s + speed * 0.35, Math.sin(a) * r * s, size * (0.5 + Math.random() * 0.8), 0.35 + Math.random() * 0.45, color, kind, 2.4, grav); } }
  update(dt, scroll) {
    const { p, v, l, s, c } = this; for (let i = 0; i < this.max; i++) { const L = l[i * 4]; if (L <= 0) { if (s[i * 2]) s[i * 2] = 0; continue; } const n = l[i * 4] = L - dt, k = Math.max(0, n / l[i * 4 + 1]), d = Math.exp(-dt * 2.2);
      v[i * 3] *= d; v[i * 3 + 2] *= d; v[i * 3 + 1] = v[i * 3 + 1] * d - l[i * 4 + 3] * dt; p[i * 3] += v[i * 3] * dt; p[i * 3 + 1] += v[i * 3 + 1] * dt; p[i * 3 + 2] += v[i * 3 + 2] * dt + scroll; if (p[i * 3 + 1] < 0.05 && l[i * 4 + 3] > 0) { p[i * 3 + 1] = 0.05; v[i * 3 + 1] *= -0.45; }
      s[i * 2] = n <= 0 ? 0 : l[i * 4 + 2] * (s[i * 2 + 1] === 2 ? 1.6 - k * 0.8 : 0.25 + 0.75 * k); c[i * 4 + 3] = Math.min(1, k * 1.8); }
    const a = this.g.attributes; a.position.needsUpdate = a.aCol.needsUpdate = a.aS.needsUpdate = true;
  }
  clear() { this.l.fill(0); this.s.fill(0); }
}

// Glowing ribbon that always faces the camera
const beamGeo = (() => { const N = 28, p = [], i = []; for (let k = 0; k <= N; k++) p.push(k / N, -1, 0, k / N, 1, 0); for (let k = 0; k < N; k++) i.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2); const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(p), 3)); g.setIndex(i); return g; })();
export class Beam {
  constructor(scene, width = 0.75) {
    this.u = { uA: { value: new T.Vector3() }, uB: { value: new T.Vector3() }, uW: { value: width }, uK: { value: 0 }, uC1: { value: new T.Color(0x46ffd8) }, uC2: { value: new T.Color(0xff7a2f) }, uSeed: { value: Math.random() * 20 }, uThin: { value: 0 } };
    this.m = new T.Mesh(beamGeo, share(new T.ShaderMaterial({ ...premul, side: T.DoubleSide, uniforms: this.u, vertexShader: `varying vec2 q; varying float vLen; uniform vec3 uA,uB; uniform float uW; ${BEND_GLSL} void main(){ q=position.xy; vec3 p=mix(uA,uB,q.x); vLen=distance(uA,uB); vec3 w=bendWorld(p); vec3 t=normalize(uB-uA); vec3 v=normalize(cameraPosition-w); vec3 s=normalize(cross(t,v)); w+=s*q.y*uW*(.35+.65*smoothstep(0.,.12,q.x)); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
      fragmentShader: `varying vec2 q; varying float vLen; uniform vec3 uC1,uC2; uniform float uTime,uK,uSeed,uThin; ${NOISE}
        float bolt(float x,float amp,float fr,float sp,float sd,float w){ float c=(vn(vec3(x*fr-uTime*sp,sd,uTime*5.))-.5)*amp+sin(x*fr*2.2-uTime*sp*2.4+sd)*amp*.32; return w/(abs(q.y-c)+w*.55); }
        void main(){ float x=q.x*vLen; float e=smoothstep(1.,.55,abs(q.y)); float env=smoothstep(0.,.08,q.x); vec3 c=vec3(0.);
          float core=.055/(abs(q.y+ (vn(vec3(x*.8-uTime*9.,1.,uSeed))-.5)*.10*env)+.03); c+=mix(uC1,vec3(1.),.6)*pow(core,1.5)*.65*(1.-uThin);
          c+=uC1*bolt(x,.85*env,.75,7.,uSeed,.026)*.8; c+=uC2*bolt(x,1.05*env,.6,9.,uSeed+7.,.022)*(1.-uThin*.8); c+=mix(uC1,uC2,.5)*exp(-q.y*q.y*7.)*.30*(1.-uThin*.6);
          float pulse=.8+.35*sin(x*1.6-uTime*46.); gl_FragColor=vec4(c*e*uK*pulse*1.25,0.); }` }))); this.m.frustumCulled = false; this.m.visible = false; this.m.renderOrder = 6; scene.add(this.m);
  }
  set(a, b, k = 1) { this.u.uA.value.copy(a); this.u.uB.value.copy(b); this.u.uK.value = k; this.m.visible = k > 0.01; }
  hide() { this.m.visible = false; }
}

// Swirling funnel of light above the open ghost trap
export class Funnel {
  constructor(scene) {
    const g = new T.CylinderGeometry(1, 0.13, 1, 40, 14, true); g.translate(0, 0.5, 0); this.u = { uK: { value: 0 } };
    this.m = new T.Mesh(g, share(new T.ShaderMaterial({ ...premul, side: T.DoubleSide, uniforms: this.u, vertexShader: `varying vec2 q; varying float vF; ${BEND_GLSL} void main(){ q=uv; vec4 w=modelMatrix*vec4(position,1.); vec3 n=normalize(mat3(modelMatrix)*normal); vF=abs(dot(n,normalize(cameraPosition-w.xyz))); w.xyz=bendWorld(w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `varying vec2 q; varying float vF; uniform float uTime,uK; ${NOISE} void main(){ float s=.5+.5*sin((q.x*4.+q.y*2.2+uTime*2.4)*6.2832); float n=vn(vec3(cos(q.x*6.2832)*2.,sin(q.x*6.2832)*2.,q.y*5.+uTime*6.)); vec3 c=mix(vec3(.25,1.,.85),vec3(1.,.85,.5),n); float f=pow(1.-q.y,1.1)*smoothstep(0.,.35,vF); gl_FragColor=vec4(c*(.16+s*s*.55*n+n*.22)*f*uK*1.5,0.); }` }))); this.m.visible = false; this.m.frustumCulled = false; this.m.renderOrder = 4; scene.add(this.m);
  }
  set(x, y, z, k, r = 4.2, h = 11) { this.m.visible = k > 0.01; this.u.uK.value = k; this.m.position.set(x, y, z); this.m.scale.set(r, h, r); }
}

// Flat effects on the street: expanding rings, lane warnings, corgi aura
export class Decals {
  constructor(scene) { this.scene = scene; this.rings = []; this.lanes = [];
    const g = new T.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2); this.g = g; const lg = new T.PlaneGeometry(1, 1, 1, 30); lg.rotateX(-Math.PI / 2); this.lg = lg;
    for (let i = 0; i < 10; i++) { const m = new T.Mesh(g, this.mat(`float r=length(q)*2.; float w=.10+.12*uT; c=uC*smoothstep(w,0.,abs(r-.85))*(1.-uT)*2.6+uC*smoothstep(.9,.2,r)*(1.-uT)*.25;`)); m.visible = false; m.frustumCulled = false; scene.add(m); this.rings.push({ m, t: 1, d: 1 }); }
    for (let i = 0; i < 6; i++) { const m = new T.Mesh(lg, this.mat(`float e=smoothstep(.5,.40,abs(q.x)); float ar=fract((q.y*uL)*.35+abs(q.x)*1.1+uTime*2.6); c=uC*e*(smoothstep(.5,.55,ar)*.85+.22+smoothstep(.40,.47,abs(q.x))*1.2)*uT*(.7+.3*sin(uTime*22.))*smoothstep(.5,.3,abs(q.y));`)); m.visible = false; m.frustumCulled = false; scene.add(m); this.lanes.push(m); } }
  // Soft dark patch where something touches the street
  contact() { const n = 28, g = this.g.clone(), a = this.ca = new Float32Array(n), m = share(new T.ShaderMaterial({ ...premul, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: `attribute float aK; varying float vK; varying vec2 q; ${BEND_GLSL} void main(){ q=uv-.5; vK=aK; vec4 w=modelMatrix*instanceMatrix*vec4(position,1.); w.xyz=bendWorld(w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }`, fragmentShader: `varying vec2 q; varying float vK; void main(){ vec2 p=abs(q)*2.; float r=pow(pow(p.x,2.6)+pow(p.y,2.6),1./2.6); gl_FragColor=vec4(0.,0.,0.,smoothstep(1.,.35,r)*vK); }` }));
    g.setAttribute('aK', new T.InstancedBufferAttribute(a, 1)); const o = this.con = new T.InstancedMesh(g, m, n); o.frustumCulled = false; o.count = 0; o.renderOrder = 1; this.scene.add(o); this.cm = new T.Matrix4(); return o; }
  touch(list) { const o = this.con; let i = 0; for (const [x, z, w, l, k] of list) { if (i >= 28) break; o.setMatrixAt(i, this.cm.makeScale(w, 1, l).setPosition(x, 0.035, z)); this.ca[i++] = k; } o.count = i; o.visible = i > 0; if (i) { o.instanceMatrix.needsUpdate = true; o.geometry.attributes.aK.needsUpdate = true; } }
  mat(body) { return share(new T.ShaderMaterial({ ...premul, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { uC: { value: new T.Color() }, uT: { value: 0 }, uL: { value: 1 } }, vertexShader: `varying vec2 q; ${BEND_GLSL} void main(){ q=uv-.5; vec4 w=modelMatrix*vec4(position,1.); w.xyz=bendWorld(w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }`, fragmentShader: `varying vec2 q; uniform vec3 uC; uniform float uT,uTime,uL; void main(){ vec3 c; ${body} gl_FragColor=vec4(c,0.); }` })); }
  ring(x, y, z, color, size = 5, dur = 0.5) { const r = this.rings.reduce((a, b) => (b.t > a.t ? b : a)); r.t = 0; r.d = dur; r.s = size; r.m.position.set(x, y, z); r.m.material.uniforms.uC.value.set(color); r.m.visible = true; }
  lane(i, x, z0, z1, k, color = 0xff3a20) { const m = this.lanes[i]; m.visible = k > 0; if (k <= 0) return; m.position.set(x, 0.06, (z0 + z1) / 2); m.scale.set(2.1, 1, Math.abs(z1 - z0)); const u = m.material.uniforms; u.uT.value = k; u.uC.value.set(color); u.uL.value = Math.abs(z1 - z0); }
  update(dt, scroll) { this.rings.forEach(r => { if (r.t >= 1) { r.m.visible = false; return; } r.t = Math.min(1, r.t + dt / r.d); r.m.position.z += scroll; const s = r.s * (0.2 + 0.8 * (1 - Math.pow(1 - r.t, 3))); r.m.scale.set(s, 1, s); r.m.material.uniforms.uT.value = r.t; }); }
}

// Power-up: a small dog tag floating over its lane, so the street behind it stays in view
export function makeTag(color, icon) {
  const g = new T.Group(), c = document.createElement('canvas'); c.width = 256; c.height = 296; const x = c.getContext('2d'), disc = (r, f) => { x.fillStyle = f; x.beginPath(); x.arc(128, 172, r, 0, 7); x.fill(); };
  x.lineWidth = 30; x.strokeStyle = '#1b1024'; x.beginPath(); x.arc(128, 44, 25, 0, 7); x.stroke(); x.lineWidth = 14; x.strokeStyle = '#ffd257'; x.stroke();
  disc(122, '#1b1024'); disc(112, '#fff4e0'); disc(96, color); x.fillStyle = '#ffffff30'; x.beginPath(); x.arc(128, 172, 96, Math.PI * 0.85, Math.PI * 1.75); x.arc(150, 200, 96, Math.PI * 1.62, Math.PI * 0.98, true); x.fill(); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; icon(x);
  const tex = new T.CanvasTexture(c); tex.anisotropy = 4; tex.colorSpace = T.SRGBColorSpace;
  const m = new T.Mesh(new T.PlaneGeometry(1.36, 1.57), share(new T.ShaderMaterial({ ...premul, side: T.DoubleSide, uniforms: { map: { value: tex }, uK: { value: 1 } }, vertexShader: `varying vec2 q; ${BEND_GLSL} void main(){ q=uv; vec4 w=modelMatrix*vec4(position,1.); w.xyz=bendWorld(w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying vec2 q; uniform sampler2D map; uniform float uTime,uK; void main(){ vec4 t=texture2D(map,q); float s=smoothstep(.10,.0,abs(fract(q.x*.5+q.y*.35-uTime*.45)-.5)); gl_FragColor=vec4(t.rgb*t.a*(1.15+s*.5)*uK,t.a*uK); }` })));
  m.position.y = 1.35; m.frustumCulled = false; m.renderOrder = 4; g.add(m); g.userData.k = m.material.uniforms.uK; g.userData.tag = m; return g;
}
