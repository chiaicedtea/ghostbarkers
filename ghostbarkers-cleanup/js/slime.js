// Glowing slime. It is a picture (the mask) projected from the player's eye onto everything in the room,
// so wiping the screen wipes exactly what is under the finger. 1 = thick slime, 0 = clean.
import * as T from '../vendor/three.min.js';
import { U } from './engine.js';

// Colours of the slime, set by each room
export const GOO = { uGd: { value: new T.Vector3(0.006, 0.20, 0.22) }, uGl: { value: new T.Vector3(0.07, 0.66, 0.42) }, uGe: { value: new T.Vector3(0.45, 0.34, 0.92) }, uGs: { value: new T.Vector3(0.75, 1, 0.45) },
  uBm: { value: new T.Vector4(0, 0, 0, 0) }, uBc: { value: new T.Vector3(1, 1, 1) },   // light of the proton beam: where it touches, how strong, its colour
  uLf: { value: 0 },   // near the end: how strongly the last slime glows
  uRp: { value: new T.Vector4(0, 0, 0, 0) } };   // the wobble that follows the beam: where, how strong
export const GOOS = {
  apartment: { deep: [0.006, 0.20, 0.22], lit: [0.07, 0.66, 0.42], edge: [0.45, 0.34, 0.92], speck: [0.75, 1, 0.45] },
  theater: { deep: [0.20, 0.010, 0.14], lit: [0.92, 0.20, 0.52], edge: [0.55, 0.45, 1.0], speck: [1.0, 0.62, 0.75] },
  garden: { deep: [0.07, 0.03, 0.34], lit: [0.34, 0.24, 0.90], edge: [1.0, 0.50, 0.85], speck: [0.70, 0.85, 1.0] },
  station: { deep: [0.10, 0.17, 0.005], lit: [0.62, 0.78, 0.05], edge: [0.35, 0.85, 0.75], speck: [1.0, 1.0, 0.62] },
  bakery: { deep: [0.02, 0.12, 0.36], lit: [0.10, 0.60, 0.92], edge: [0.75, 0.50, 1.0], speck: [0.75, 0.95, 1.0] },
};
export const setGoo = g => { GOO.uGd.value.set(...g.deep); GOO.uGl.value.set(...g.lit); GOO.uGe.value.set(...g.edge); GOO.uGs.value.set(...g.speck); };
const GN = `uniform vec3 uGd,uGl,uGe,uGs,uBc; uniform vec4 uBm; uniform float uLf;
float beamAt(vec3 p){ vec3 d=p-uBm.xyz; return uBm.w*exp(-dot(d,d)*1.7); }
float gh(vec3 p){ p=fract(p*vec3(.1031,.11369,.13787)); p+=dot(p,p.yzx+19.19); return fract((p.x+p.y)*p.z); }
float gn(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(mix(gh(i),gh(i+vec3(1,0,0)),f.x),mix(gh(i+vec3(0,1,0)),gh(i+vec3(1,1,0)),f.x),f.y),mix(mix(gh(i+vec3(0,0,1)),gh(i+vec3(1,0,1)),f.x),mix(gh(i+vec3(0,1,1)),gh(i+vec3(1,1,1)),f.x),f.y),f.z); }
// Looks of the slime: deep teal where thick, mint where the light catches it, pearly pink and violet at the edges
vec3 goo(vec3 N,vec3 V,float h,vec3 p){ float nv=max(dot(N,V),0.), f=pow(1.-nv,2.6), sw=gn(p*1.7+vec3(0.,uGT*.12,0.));
  vec3 c=mix(uGd,uGl,smoothstep(.15,.95,h*.55+N.y*.22+sw*.38)); c=mix(c,uGe,f*.6*sw);
  c+=uGs*pow(gn(p*3.1-vec3(0.,uGT*.2,0.)),5.)*.75;
  vec3 L=normalize(vec3(-.35,.75,.55)), H=normalize(L+V); float s=max(dot(N,H),0.); c*=.62+.45*max(dot(N,L),0.); c+=vec3(1.,1.,.95)*(pow(s,70.)*1.6+pow(s,14.)*.16)+vec3(1.,.72,.95)*f*.22;
  float bl=beamAt(p); c+=(uGl*1.1+uBc*.35)*bl*(.45+.75*sw);
  if(uLf>.004){ float pu=.62+.38*sin(uGT*2.6-p.y*2.+p.x*1.3); c=mix(c,c*1.10+uGl*.16+vec3(.05,.03,.0),uLf*pu*.8); c+=vec3(1.,.72,.28)*pow(1.-nv,2.2)*uLf*pu*1.1; }   // the last bits glow, with a golden edge
  return c; }`;

const max01 = v => Math.max(0, Math.min(1, v));
export class Slime {
  // pos / look: the eye it is projected from. tx, ty: half width and height of the picture at distance 1
  constructor(w, h, pos, look, tx, ty) {
    this.w = w; this.h = h; this.tx = tx; this.ty = ty; this.m = new Float32Array(w * h); this.start = new Float32Array(w * h); this.fr = new Float32Array(w * h); this.px = new Uint8Array(w * h * 4); this.aw = new Float32Array(w * h); this.as = new Float32Array(w * h); this.stir = 0; this.sleepy = false;   // aw: how awake each spot is, as: the same, a moment later
    this.fades = [];
    const t = this.tex = new T.DataTexture(this.px, w, h, T.RGBAFormat, T.UnsignedByteType); t.magFilter = t.minFilter = T.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true;
    const c = this.cam = new T.PerspectiveCamera(2 * Math.atan(ty) * 180 / Math.PI, tx / ty, 0.1, 100); c.position.copy(pos); c.lookAt(look); c.updateMatrixWorld(); c.updateProjectionMatrix();
    this.mat = new T.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); this.asp = tx / ty; this.v = new T.Vector3();
    this.u = { uSlT: { value: t }, uSlM: { value: this.mat }, uSlP: { value: new T.Vector2(1 / w, 1 / h) }, uGT: U.uTime, uSlZ: { value: 0 }, ...GOO };
  }
  // The room sleeps in moonlight, and wakes up around every spot that is touched
  nap() { this.aw.fill(0); this.as.fill(0); this.dirty = true; }
  rouse(u, v, r) { const a = this.aw; this.each(u, v, r, (i, d) => { const q = d < 0.4 ? 1 : (1 - d) / 0.6; if (q > a[i]) { a[i] = q; this.stir = 1.6; } }); }
  // where a point of the room sits on the mask, 0 to 1
  uv(p) { const v = this.v.copy(p).applyMatrix4(this.mat); return [v.x * 0.5 + 0.5, v.y * 0.5 + 0.5]; }
  fill(f) { const { w, h, m } = this; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) m[y * w + x] = Math.max(0, Math.min(1, f(x / w, y / h))); this.start.set(m); this.fr.fill(0); this.total = m.reduce((a, v) => a + (v > 0.35 ? 1 : 0), 0) || 1; this.push(); }
  each(u, v, r, f) { // r is a share of the height
    const { w, h, asp } = this, x0 = Math.max(0, Math.floor((u - r / asp) * w)), x1 = Math.min(w - 1, Math.ceil((u + r / asp) * w)), y0 = Math.max(0, Math.floor((v - r) * h)), y1 = Math.min(h - 1, Math.ceil((v + r) * h));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const d = Math.hypot(((x + 0.5) / w - u) * asp, (y + 0.5) / h - v) / r; if (d < 1) f(y * w + x, d); }
  }
  wipe(u, v, r, k) { let got = 0; const m = this.m; this.each(u, v, r, (i, d) => { if (m[i] > 0) { const q = Math.min(m[i], k * (1 - d * d) * (1.15 - d * 0.3)); if (m[i] > 0.3 && m[i] - q <= 0.3) { this.fr[i] = 1; this.glow = 1.4; } m[i] -= q; got += q; } }); if (this.sleepy) this.rouse(u, v, r * 2.1); this.dirty = true; return got; }
  left(u, v, r) { let a = 0, n = 0; this.each(u, v, r, i => { if (this.start[i] > 0.35) { n++; if (this.m[i] > 0.35) a++; } }); return n ? a / n : 0; }
  fade(u, v, r) { this.fades.push([u, v, r, 1]); if (this.sleepy) this.rouse(u, v, r * 1.7); }
  // Lets go of specks: patches smaller than `most` dots that are cut off from the rest
  crumbs(most) { const { w, m } = this, n = m.length, seen = this.seen ||= new Uint8Array(n), st = []; seen.fill(0); for (let i = 0; i < n; i++) { if (seen[i] || m[i] <= 0.35) continue; const all = [i]; seen[i] = 1; st.push(i); while (st.length) { const c = st.pop(), x = c % w; for (const q of [x ? c - 1 : -1, x < w - 1 ? c + 1 : -1, c - w, c + w]) if (q >= 0 && q < n && !seen[q] && m[q] > 0.35) { seen[q] = 1; st.push(q); all.push(q); } } if (all.length < most) { const c = all[all.length >> 1]; this.fades.push([(c % w + 0.5) / w, ((c / w | 0) + 0.5) / this.h, 0.022, 0.8]); } } }
  // The patches that are left, each with a point that really has slime on it, and its size
  // firm: thickens thin leftovers a little each time, because a film that is only just slime can be too thin to see
  patches(least, firm = 0) { const { w, h, m } = this, n = m.length, seen = this.seen ||= new Uint8Array(n), st = [], out = []; seen.fill(0); for (let i = 0; i < n; i++) { if (seen[i] || m[i] <= 0.35) continue; const all = [i]; let sx = 0, sy = 0; seen[i] = 1; st.push(i); while (st.length) { const c = st.pop(), x = c % w; sx += x; sy += c / w | 0; for (const q of [x ? c - 1 : -1, x < w - 1 ? c + 1 : -1, c - w, c + w]) if (q >= 0 && q < n && !seen[q] && m[q] > 0.35) { seen[q] = 1; st.push(q); all.push(q); } }
      if (all.length < least) continue; if (firm) for (const c of all) if (m[c] < 0.62) { m[c] = Math.min(0.62, m[c] + firm); this.dirty = true; } sx /= all.length; sy /= all.length; let b = i, bd = 1e9; for (const c of all) { const d = Math.hypot(c % w - sx, (c / w | 0) - sy); if (d < bd) { bd = d; b = c; } } out.push({ u: (b % w + 0.5) / w, v: ((b / w | 0) + 0.5) / h, r: Math.sqrt(all.length / Math.PI) / h, n: all.length }); } return out; }
  clear() { this.fades.push([0.5, 0.5, 2, 1.2]); }
  share() { let a = 0; const m = this.m; for (let i = 0; i < m.length; i++) if (m[i] > 0.35) a++; return a / this.total; }
  // Leave slime only where this screen can show it. lim: half the visible width, hi and lo: top and bottom, all at distance 1
  clip(lim, hi = 9, lo = -9) { const { w, h, m, start, tx, ty } = this; let n = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const X = Math.abs((x + 0.5) / w * 2 - 1) * tx, Y = ((y + 0.5) / h * 2 - 1) * ty, e = 0.012 + 0.010 * Math.sin(x * 0.11) + 0.007 * Math.sin(x * 0.29 + 2), k = max01((lim - X) / 0.022) * max01((hi - e - Y) / 0.022) * max01((Y - lo) / 0.022), i = y * w + x; if (k < 1) { m[i] *= k; start[i] *= k; } if (start[i] > 0.35) n++; } this.total = n || 1; this.push(); }
  // middle of the biggest patch that is left, to show where to go next
  biggest() { const { w, h, m } = this, B = 24; let best = 0, at = null; for (let y = 0; y < h; y += B) for (let x = 0; x < w; x += B) { let s = 0; for (let j = 0; j < B; j += 3) for (let i = 0; i < B; i += 3) s += m[Math.min(h - 1, y + j) * w + Math.min(w - 1, x + i)] > 0.35 ? 1 : 0; if (s > best) { best = s; at = [(x + B / 2) / w, (y + B / 2) / h]; } } return at; }
  update(dt) { if (this.fades.length) { this.fades = this.fades.filter(f => { this.each(f[0], f[1], f[2], i => { const v = this.m[i]; if (v > 0) { const n = this.m[i] = Math.max(0, v - dt * 1.5); if (v > 0.3 && n <= 0.3) { this.fr[i] = 1; this.glow = 1.4; } } }); return (f[3] -= dt) > 0; }); this.dirty = true; } if (this.glow > 0) { this.glow -= dt; const f = this.fr, k = this.glow > 0 ? dt * 0.85 : 9; for (let i = 0; i < f.length; i++) if (f[i] > 0) f[i] = Math.max(0, f[i] - k); this.dirty = true; } if (this.stir > 0) { this.stir -= dt; const a = this.aw, b = this.as, k = this.stir > 0 ? 1 - Math.exp(-dt * 3.2) : 1; for (let i = 0; i < a.length; i++) b[i] += (a[i] - b[i]) * k; this.dirty = true; } if (this.dirty) this.push(); }
  push() { const { m, fr, as, px } = this; for (let i = 0, j = 0; i < m.length; i++, j += 4) { px[j] = m[i] * 255; px[j + 1] = fr[i] * 255; px[j + 2] = as[i] * 255; } this.tex.needsUpdate = true; this.dirty = false; }
  // Make a material able to carry this slime
  coat(mat) {
    const old = mat.onBeforeCompile, key = mat.customProgramCacheKey.bind(mat)(), me = this;
    mat.onBeforeCompile = function (sh, r) { old.call(this, sh, r); Object.assign(sh.uniforms, me.u);
      sh.vertexShader = 'uniform mat4 uSlM; varying vec4 vSl; varying vec3 vSw;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n { vec4 q=vec4(transformed,1.);\n#ifdef USE_INSTANCING\n q=instanceMatrix*q;\n#endif\n q=modelMatrix*q; vSw=q.xyz; vSl=uSlM*q; }');
      sh.fragmentShader = 'uniform sampler2D uSlT; uniform vec2 uSlP; uniform float uGT; uniform vec4 uRp; uniform float uSlZ; varying vec4 vSl; varying vec3 vSw;\n' + GN + sh.fragmentShader.replace('#include <opaque_fragment>', `{ vec2 u=vSl.xy/vSl.w*.5+.5;
        // asleep: only shapes in moonlight, no colours. A warm edge runs ahead where the room wakes up
        if(uSlZ>.003){ float aw=texture2D(uSlT,clamp(u,.004,.996)).b+(gn(vSw*2.6)-.5)*.30, kz=uSlZ*(1.-smoothstep(.28,.72,aw)); float lz=dot(outgoingLight,vec3(.3,.55,.15)); lz=lz/(lz+.30); float rz=pow(1.-abs(dot(normalize(normal),normalize(vViewPosition))),3.);
          outgoingLight=mix(outgoingLight,vec3(.017,.017,.056)+vec3(.036,.048,.125)*lz+vec3(.055,.070,.160)*rz+vec3(.060,.075,.150)*(.25+lz)*exp(-dot(vSw.xy-vec2(-.3,1.2),vSw.xy-vec2(-.3,1.2))*.10-max(0.,.6-vSw.z)*.35),kz)+vec3(.30,.17,.06)*uSlZ*smoothstep(.15,.42,aw)*smoothstep(.80,.48,aw)*step(.02,aw)*.38; } if(uRp.w>.0004){ vec3 rd=vSw-uRp.xyz; u+=uRp.w*exp(-dot(rd,rd)*.8)*vec2(sin(vSw.y*6.+uGT*9.),cos(vSw.x*6.-uGT*8.)); }
        if(vSl.w>0.&&u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.){ vec2 mf=texture2D(uSlT,u).rg; float m=mf.x, fresh=mf.y; if(m>.08){ float a=gn(vSw*5.5), h=m+(a-.5)*.22+(gn(vSw*17.)-.5)*.07, k=smoothstep(.29,.36,h);
          outgoingLight*=1.-.5*smoothstep(.14,.30,h);
          if(k>0.){ vec2 e=uSlP*2.; float gx=texture2D(uSlT,u+vec2(e.x,0.)).r-texture2D(uSlT,u-vec2(e.x,0.)).r, gy=texture2D(uSlT,u+vec2(0.,e.y)).r-texture2D(uSlT,u-vec2(0.,e.y)).r; float ed=1.-smoothstep(.33,.52,h);
            vec3 b=vec3(gn(vSw*4.3+7.)-.5,gn(vSw*4.3+31.)-.5,0.), N=normalize(normalize(normal)+vec3(-gx,-gy,0.)*(2.2+ed*5.)+b*1.1);
            outgoingLight=mix(outgoingLight*vec3(.55,1.05,.9),goo(N,normalize(vViewPosition),h,vSw)+vec3(1.,.74,.30)*ed*ed*uLf*(.50+.35*sin(uGT*2.6-vSw.y*2.+vSw.x*1.3)),k*(.70+.28*smoothstep(.45,.85,h))); } }
          if(fresh>.01){ float s=pow(gn(vSw*21.+vec3(0.,0.,uGT*1.6)),7.)*fresh; outgoingLight+=(outgoingLight*.55+vec3(.10,.075,.035))*fresh*fresh+vec3(1.,.86,.58)*s*2.6; } } }
        if(uBm.w>.01) outgoingLight+=(outgoingLight*1.5+uBc*.05)*beamAt(vSw);
        #include <opaque_fragment>`); };
    mat.customProgramCacheKey = () => key + 'slime'; return mat;
  }
}
// Loose slime: lumps, drips and the bits that fly into the vacuum
export const gooMaterial = () => new T.ShaderMaterial({ uniforms: { ...GOO, uGT: U.uTime, uPull: { value: new T.Vector3() }, uWob: { value: 0 }, uPh: { value: Math.random() * 9 } },
  vertexShader: `uniform float uGT,uWob,uPh; uniform vec3 uPull; varying vec3 vN,vV,vW; void main(){ vec3 p=position; float w=.022+uWob; p+=normal*(sin(p.y*7.+uGT*2.1+uPh)*w+sin(p.x*8.-uGT*(1.7+uWob*60.)+uPh)*w); vec4 q=vec4(p,1.); vec3 n=normal;
    #ifdef USE_INSTANCING
      q=instanceMatrix*q; n=mat3(instanceMatrix)*n;
    #endif
    q=modelMatrix*q; float pl=length(uPull); if(pl>.001){ vec3 c=modelMatrix[3].xyz,dr=uPull/pl,d=q.xyz-c; float h=dot(d,dr)/length(modelMatrix[0].xyz),a=smoothstep(-.7,1.,h); d=dr*dot(d,dr)+(d-dr*dot(d,dr))*(1.-min(.45,pl*.55)*a); q.xyz=c+d+uPull*a*a; }
    vW=q.xyz; vec4 mv=viewMatrix*q; vN=normalize(mat3(viewMatrix)*mat3(modelMatrix)*n); vV=-mv.xyz; gl_Position=projectionMatrix*mv; }`,
  fragmentShader: 'uniform float uGT; varying vec3 vN,vV,vW;\n' + GN + 'void main(){ gl_FragColor=vec4(goo(normalize(vN),normalize(vV),.75,vW),1.); }' });
