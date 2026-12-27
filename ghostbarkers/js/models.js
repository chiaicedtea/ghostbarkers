// The dogs, the ghosts, Meowmallow, treats and street obstacles.
import * as T from '../vendor/three.min.js';
import { U, BEND_GLSL, patchBend } from './engine.js';
import { sdf as S, sculpt, smooth, rgb, mixc, Parts, G } from './mesher.js';

// ---------- Materials ----------
export const NOISE = /* glsl */`
float h31(vec3 p){ p=fract(p*vec3(.1031,.11369,.13787)); p+=dot(p,p.yzx+19.19); return fract((p.x+p.y)*p.z); }
vec3 h33(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
float vn(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
`;
// One material for every prop: roughness / metalness / glow come from the mesh
export function toyMaterial(opts = {}, range = null) {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, ...opts });
  m.onBeforeCompile = sh => {
    patchBend(sh);
    if (range) { sh.uniforms.uRange = { value: range }; sh.vertexShader = '#define USE_SCROLL\nuniform vec2 uRange;\n' + sh.vertexShader; }
    sh.uniforms.uGlowA = U.uGlowA; sh.uniforms.uGlowB = U.uGlowB;
    sh.vertexShader = 'attribute vec3 aSurf; varying vec3 vSurf;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vSurf=aSurf;');
    sh.fragmentShader = 'varying vec3 vSurf; uniform vec3 uGlowA,uGlowB; uniform float uScroll;\n' + sh.fragmentShader
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vSurf.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vSurf.y;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vColor.rgb*vSurf.z;')
      .replace('#include <opaque_fragment>', `{ float nl=dot(normalize(normal),normalize(vec3(-.40,.72,.58))); vec3 tn=diffuseColor.rgb*mix(vec3(.50,.45,.62),vec3(.94,.92,.96),smoothstep(-.12,.10,nl+.10)); outgoingLight=mix(outgoingLight,tn,${range ? '0.' : '.42'}*(1.-vSurf.y)*step(vSurf.z,.01));
        // glossy top coat: the street's lights glide over smooth paint and metal as you run
        float gl=smoothstep(.55,.2,vSurf.x)*step(vSurf.z,.01); if(gl>0.){ vec3 V=normalize(vViewPosition),N=normalize(normal),R=reflect(-V,N); float f=.10+.90*pow(1.-saturate(dot(N,V)),3.),u=atan(R.x,abs(R.z)+.2)*2.2+R.y*2.6-uScroll*.10,b=pow(.5+.5*sin(u*3.),14.)+.6*pow(.5+.5*sin(u*7.+1.),22.); outgoingLight+=mix(uGlowA,uGlowB,.5+.5*sin(u*1.3))*b*f*gl*1.5; } }
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'toy' + !!range;
  return m;
}
export const TOY = toyMaterial();
export const TOY_NOFOG = toyMaterial({ fog: false });

// ---------- Illustrated look ----------
// The dogs are drawn like the owner's artwork: flat painted colour, one soft-edged shadow, dark ink outline.
const TOON = fur => `{ vec3 Nn=normalize(normal), Vn=normalize(vViewPosition); float nl=dot(Nn,normalize(vec3(-.40,.72,.58)))${fur ? '+(vn(vO*vec3(24.,9.,24.))-.5)*.20+(vn(vO*vec3(60.,22.,60.))-.5)*.08' : ''};
  vec3 dk=diffuseColor.rgb*vec3(.50,.45,.62), tn=mix(dk,diffuseColor.rgb*vec3(.94,.92,.96),smoothstep(-.12,.10,nl+.10)); tn*=1.+.14*smoothstep(.66,.86,nl); float rm=pow(1.-saturate(dot(Nn,Vn)),2.6);
  outgoingLight=mix(outgoingLight,tn*.96,${fur ? '.74' : '.60'})+(diffuseColor.rgb*.8+.12)*rm*(vec3(.22,.32,.52)*.5+uGlowA*(.35+.5*abs(Nn.x))); }
  #include <opaque_fragment>`;
// Marking edges break up into little pointed locks instead of a straight line
const LOCKS = `float locks(vec2 q,float n){ float a=atan(q.x,-q.y)*n+vn(vec3(q*7.,1.))*1.4, f=fract(a); return (f<.72?f/.72:(1.-f)/.28)-.5; }
`;
// aEx: above 0 is painted in the light colour. The head draws its markings per pixel so they stay crisp up close.
function coatMaterial(kind) {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, envMapIntensity: 0.6 }), u = m.userData.u = { uLight: { value: new T.Color() }, uDog: { value: 0 }, uEye: { value: new T.Vector3() } };
  m.onBeforeCompile = sh => { patchBend(sh); Object.assign(sh.uniforms, u, { uGlowA: U.uGlowA });
    sh.vertexShader = 'attribute float aEx; varying float vF; varying vec3 vO;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vF=aEx; vO=position;');
    sh.fragmentShader = 'uniform vec3 uLight,uEye,uGlowA; uniform float uDog; varying float vF; varying vec3 vO;\n' + NOISE + LOCKS + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        { vec3 p=vO; float ax=abs(p.x), f=vF, e=.006, n=(vn(p*11.)-.5)*.02;` + (kind === 'head' ? `
          float k=locks(p.xy,7.5), side=smoothstep(.30,.46,ax), front=p.z+.10+k*.05; f=-1.;
          if(uDog<.5){ float b=.036+.16*pow(smoothstep(.20,-.15,p.y),1.7); f=max(b-ax+n*.4,(-.120+.075*smoothstep(.36,.60,ax)-.05*smoothstep(.30,.12,ax))-p.y+n*.5+k*.055*side); }
          else if(uDog<1.5){ f=.375-length(vec2(ax*.86,(p.y+.38)*1.05))+k*.03+n; e=.022; f=max(f,.17-length(vec2(ax,(p.y+.15)*1.1))+n); }
          else if(uDog<2.5){ float b=.070+.10*pow(smoothstep(.10,-.12,p.y),1.6); f=max(b-ax+n*.4,(-.30+.225*smoothstep(.44,.10,ax))-p.y+n*.4); front=p.z+.02; }
          else { f=max((-.085-.10*smoothstep(.30,.50,ax))-p.y+n+k*.03*side,.155-length(vec2(ax,(p.y+.14)*1.0))+n); f=min(f,.50-ax); e=.022; }
          f=min(f,front);
          if(uDog<1.5||uDog>2.5){ vec2 bc=uDog<.5?vec2(.190,.205):uDog<1.5?vec2(.165,.180):vec2(.170,.195); if(p.z>0.) f=max(f,.046-length((vec2(ax,p.y)-bc)*vec2(.92,1.15))+n*.2); }` : kind === 'ear' ? `
          f+=n*.5;` : `
          f+=n+locks(p.xz,9.)*.03;`) + `
          diffuseColor.rgb=mix(diffuseColor.rgb,uLight${kind === 'ear' ? '*mix(uDog>1.5?vec3(.74,.70,.70):vec3(.84,.66,.56),vec3(1.),smoothstep(-.02,.02,p.y-.10+locks(vec2(p.x,p.y+.5),16.)*.12))' : ''},smoothstep(-e,e,f));` + (kind === 'head' ? ` { float r=length((vec2(ax,p.y)-uEye.xy)*vec2(1.,.94))/uEye.z; diffuseColor.rgb=mix(diffuseColor.rgb,uDog>1.5&&uDog<2.5?vec3(.42,.37,.36):uLight,smoothstep(1.20,1.12,r)*step(0.,p.z)*smoothstep(uEye.y+.05,uEye.y-.03,p.y)*.8); }` : '') + ` diffuseColor.rgb*=.965+.07*vn(p*vec3(34.,13.,34.));` + (kind === 'leg' ? `
          if(p.z>.12&&p.y<-.36){ float t=smoothstep(.010,.004,abs(ax-.040-(p.y+.45)*.10)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.045,.024,.018),t*smoothstep(-.35,-.38,p.y)); }` : '') + ` }`)
      .replace('#include <opaque_fragment>', TOON(true)); };
  m.customProgramCacheKey = () => 'coat' + kind; return m;
}
// Ink outline: the same shape, a touch bigger, seen from the inside. The dogs, the cat and everything the player must react to have one.
// Far away the line grows a little, so it never breaks up into dots.
const INK = 0x1b1024, inkMats = {};
function makeInk(w, opts = {}) {
  const m = new T.MeshBasicMaterial({ color: INK, side: T.BackSide, ...opts });
  m.onBeforeCompile = sh => { patchBend(sh); sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', `vec3 transformed=position+normalize(normal)*${w.toFixed(4)}*clamp(-(modelViewMatrix*vec4(position,1.)).z/11.,1.,2.6);`); };
  m.customProgramCacheKey = () => 'ink' + w; m.userData.ink = true; return m;
}
const inkMaterial = w => inkMats[w] ||= makeInk(w);

// ---------- The dogs ----------
// Four friends share one skeleton, one uniform and one set of moves. Only looks differ, so scores stay fair.
// eye: [x, y, size], nose / mouth: height on the face
const DOGS = {
  corgi: { n: 0, coat: rgb(0xeba878), deep: rgb(0xdb8f5c), light: rgb(0xfff1e4), inner: rgb(0xfde2cf), iris: ['#2a0f0a', '#7d4433'], eye: [0.262, 0.016, 0.114], nose: -0.086, mouth: -0.176, wide: 0.135, ear: 'up', earAt: [0.375, 0.33, -0.06], earZ: 0.44, earSc: 1.10, hose: 0x24252d, tank: 0xff7a2f, led: 0x35a8ff },
  pom: { n: 1, coat: rgb(0xdb9364), deep: rgb(0xc67a4a), light: rgb(0xfad6b2), inner: rgb(0xfbdcc0), iris: ['#1a1009', '#6b4a24'], eye: [0.228, 0.010, 0.107], nose: -0.072, mouth: -0.150, wide: 0.105, ear: 'small', earAt: [0.36, 0.37, -0.05], earZ: 0.42, earSc: 1.12, hose: 0x24252d, tank: 0xe8b23a, led: 0xffb03a },
  frenchie: { n: 2, coat: rgb(0x5a5250), deep: rgb(0x47403f), light: rgb(0xfaf4e9), inner: rgb(0x85756f), iris: ['#120b0c', '#6a5054'], eye: [0.300, 0.000, 0.120], nose: -0.080, mouth: -0.180, wide: 0.130, ear: 'bat', earAt: [0.385, 0.32, -0.05], earZ: 0.34, earSc: 1.18, hose: 0x2f9a4f, tank: 0x6b7180, led: 0x39f08a },
  dachs: { n: 3, coat: rgb(0x6a4b3f), deep: rgb(0x544039), light: rgb(0xd8945f), inner: rgb(0x382b29), iris: ['#1d0d08', '#80492a'], eye: [0.242, 0.010, 0.111], nose: -0.092, mouth: -0.190, wide: 0.125, ear: 'flop', earAt: [0.475, 0.24, 0.0], earZ: 0.20, earSc: 1.45, goggles: true, hose: 0x3b2a22, tank: 0xc08a3a, led: 0x39f08a },
};
// A ring of pointed locks around the head. at: how far forward the ring sits, from / to: angle measured from the chin
const ring = (x, y, z, at, n, amp, from, to, off = 0) => { const a = Math.atan2(Math.abs(x), -y), q = a * n + off + 0.22 * Math.sin(a * 9 + off * 5), i = Math.floor(q), f = q - i, t = f < 0.74 ? f / 0.74 : (1 - f) / 0.26, v = 0.45 + 0.55 * Math.abs(Math.sin(i * 2.4 + 1 + off * 7)); return amp * v * t * smooth(from - 0.12, from + 0.12, a) * smooth(to + 0.2, to - 0.2, a) * smooth(0.17, 0.02, Math.abs(z - at)); };
const HEADS = {
  corgi: (x, y, z, ax) => { let d = S.ell(x, y - 0.02, z, 0.585, 0.50, 0.46); d = S.un(d, S.ell(ax - 0.34, y + 0.16, z - 0.03, 0.30, 0.27, 0.32), 0.16); d = S.un(d, S.ell(x, y + 0.16, z - 0.42, 0.185, 0.115, 0.12), 0.10); return d - Math.max(ring(x, y, z, 0.04, 5.6, 0.062, 0.75, 1.75), ring(x, y, z, -0.16, 5.2, 0.055, 0.5, 1.9, 0.45)); },
  pom: (x, y, z, ax) => { let d = S.ell(x, y, z, 0.57, 0.52, 0.47); d = S.un(d, S.ell(ax - 0.33, y + 0.18, z + 0.02, 0.33, 0.30, 0.34), 0.16); d = S.un(d, S.ell(x, y + 0.13, z - 0.42, 0.14, 0.095, 0.12), 0.08); return d - Math.max(ring(x, y, z, 0.02, 5.4, 0.088, 0.35, 2.5), ring(x, y, z, -0.18, 5.0, 0.080, 0.0, 2.9, 0.45), ring(x, y, z, -0.36, 5.0, 0.055, 0.0, 3.1, 0.2)); },
  frenchie: (x, y, z, ax) => { let d = S.ell(x, y - 0.02, z, 0.59, 0.45, 0.44); d = S.un(d, S.ell(ax - 0.33, y + 0.17, z - 0.06, 0.29, 0.25, 0.32), 0.14); d = S.un(d, S.ell(ax - 0.10, y + 0.185, z - 0.40, 0.17, 0.12, 0.11), 0.07); return d; },
  dachs: (x, y, z, ax) => { let d = S.ell(x, y - 0.03, z, 0.53, 0.46, 0.44); d = S.un(d, S.ell(ax - 0.25, y + 0.17, z - 0.06, 0.27, 0.24, 0.30), 0.16); d = S.un(d, S.ell(x, y + 0.165, z - 0.45, 0.17, 0.12, 0.17), 0.11); return d - ring(x, y, z, 0.02, 4.4, 0.030, 0.2, 1.2); },
};
const headAt = (id, x, y) => { let z = 0.9; for (let i = 0; i < 60; i++) { const d = HEADS[id](x, y, z, Math.abs(x)); if (d < 0.001) break; z -= d * 0.8; } return z; };   // where the face is at x, y
function headGeo(id) { const D = DOGS[id];
  return sculpt((x, y, z) => HEADS[id](x, y, z, Math.abs(x)), [-0.80, -0.68, -0.62], [0.80, 0.66, 0.76], 0.029, (x, y, z, o) => { mixc(o, D.coat, 1); mixc(o, D.deep, smooth(-0.02, -0.35, z) * 0.6); if (id === 'dachs') mixc(o, D.deep, 0.6 * smooth(0.05, 0.35, y)); o[3] = -1; }); }
function earGeo(id) {
  const D = DOGS[id], k = D.ear;
  if (k === 'flop') return sculpt((x, y, z) => S.un(S.cap(x * 1.75, y, z, 0, 0, 0, 0.03, -0.34, 0.03, 0.120, 0.215), S.ell(x * 1.4, y + 0.40, z - 0.03, 0.14, 0.19, 0.22), 0.06) * 0.6, [-0.26, -0.72, -0.28], [0.26, 0.2, 0.32], 0.030, (x, y, z, o) => { mixc(o, D.deep, 1); o[3] = -1; });
  const [len, r1, r2, th] = { up: [0.34, 0.275, 0.105, 0.44], small: [0.16, 0.215, 0.105, 0.5], bat: [0.23, 0.225, 0.155, 0.44] }[k];
  const flat = (x, y) => { const h = Math.max(0, Math.min(1, y / len)); return Math.hypot(x, y - len * h) - (r1 + (r2 - r1) * h); };
  return sculpt((x, y, z) => { const d = flat(x, y), cup = z > 0 ? 0.045 * smooth(-0.03, -0.12, d) : 0, t = Math.abs(z + 0.02) - 0.052 + cup, q = d + 0.045; let e = Math.hypot(Math.max(q, 0), Math.max(t, 0)) + Math.min(Math.max(q, t), 0) - 0.045; if (k === 'small') e -= 0.03 * smooth(0.6, 0.2, Math.abs(z) / 0.1) * Math.abs(((y * 9 + 10) % 1) - 0.5); return e; }, [-0.32, -0.28, -0.16], [0.32, 0.68, 0.14], 0.028,
    (x, y, z, o) => { mixc(o, D.coat, 1); o[3] = z > -0.01 ? -(flat(x, y) + (k === 'bat' ? 0.075 : 0.062)) : -1; });
}
const bodyShape = (x, y, z) => { const ax = Math.abs(x);
    let d = S.cap(x, y, z, 0, 0.68, -0.36, 0, 0.70, 0.34, 0.355, 0.36);
    d = S.un(d, S.ell(ax - 0.17, y - 0.68, z + 0.50, 0.29, 0.34, 0.36), 0.07);          // round cheeks
    d = S.un(d, S.ell(ax - 0.20, y - 0.46, z + 0.46, 0.20, 0.24, 0.27), 0.09);          // fluffy "pantaloons"
    d = S.un(d, S.sph(x, y - 0.70, z - 0.44, 0.37), 0.14);
    d = S.un(d, S.cap(x, y, z, 0, 0.8, 0.45, 0, 1.0, 0.58, 0.29, 0.27), 0.12);
    return d; };
const ruffAt = (x, y, z) => (z > 0.3 ? Math.abs(x) - 0.85 * (y - 0.655) : 9);   // open V at the chest where the fluff shows
const hemAt = (y, z) => z + 0.36 + (y - 0.35) * 0.44;   // the jumpsuit covers everything in front of this slanted line
function bodyGeo(id) { const D = DOGS[id], puff = D.n === 1 ? 0.075 : D.n === 0 ? 0.065 : 0.045;
  return sculpt((x, y, z) => { const r = ruffAt(x, y, z), back = smooth(0.02, -0.06, hemAt(y, z)); let g = 0; if (D.n < 2 && back > 0) { const f = (((Math.atan2(Math.abs(x), y - 0.55) * 4.4 + 0.3) % 1) + 1) % 1; g = (D.n ? 0.055 : 0.040) * (f < 0.7 ? f / 0.7 : (1 - f) / 0.3) * smooth(0.22, 0.05, Math.abs(z + 0.66)) * smooth(0.10, 0.25, Math.abs(x)); } return bodyShape(x, y, z) - puff * smooth(0.03, -0.05, r) - (0.035 + g) * back; }, [-0.8, 0.0, -1.2], [0.8, 1.35, 1.15], 0.045, (x, y, z, o) => { const ax = Math.abs(x);
    mixc(o, D.coat, 1); mixc(o, D.deep, smooth(0.75, 1.05, y) * 0.5);
    const X = ax / 0.33, Y = (y - 0.58) / 0.33, q = X * X + Y * Y - 1, heart = q * q * q - X * X * Y * Y * Y;   // pale heart on the back of the breeches
    const v = z < -0.4 && D.n < 2 ? -heart * 0.12 : -1, ruff = -ruffAt(x, y, z) + 0.05, under = 0.42 - y; o[3] = Math.max(-1, Math.min(1, Math.max(v, z > 0.3 ? ruff : -1, ax < 0.34 ? under : -1))); });
}
// Tail shape and where it sits
const tuft = (x, y, z, n, amp) => { const a = Math.atan2(x, y), f = (((a * n) % 1) + 1) % 1; return amp * (f < 0.7 ? f / 0.7 : (1 - f) / 0.3); };
const TAILS = {
  corgi: { at: [0, 0.98, -0.76], rx: -0.12, f: (x, y, z) => S.un(S.sph(x, y, z, 0.12), S.sph(x, y - 0.12, z + 0.02, 0.115), 0.08) - tuft(x, y - 0.08, z, 1.6, 0.03), tip: 0.11 },
  pom: { at: [0, 0.86, -0.84], rx: -0.60, f: (x, y, z) => S.un(S.cap(x, y, z, 0, 0, 0, 0, 0.26, -0.04, 0.09, 0.20), S.ell(x, y - 0.40, z - 0.03, 0.25, 0.25, 0.19), 0.10) - tuft(x, y - 0.34, z, 1.75, 0.075), tip: 0.42 },
  frenchie: { at: [0, 0.86, -0.88], rx: -0.4, f: (x, y, z) => S.un(S.sph(x, y, z, 0.085), S.sph(x + 0.02, y - 0.08, z, 0.07), 0.05), tip: 9 },
  dachs: { at: [0, 0.80, -0.90], rx: -0.62, f: (x, y, z) => S.un(S.cap(x, y, z, 0, 0, 0, 0, 0.30, -0.02, 0.08, 0.058), S.cap(x, y, z, 0, 0.30, -0.02, 0, 0.52, 0.10, 0.058, 0.034), 0.04), tip: 9 },
};
function tailGeo(id) { const D = DOGS[id], t = TAILS[id]; return sculpt(t.f, [-0.38, -0.2, -0.32], [0.38, 0.78, 0.32], 0.030, (x, y, z, o) => { mixc(o, id === 'dachs' ? D.deep : D.coat, 1); o[3] = Math.max(-1, y - t.tip); }); }
function legGeo(front, id) { const D = DOGS[id];
  return sculpt((x, y, z) => { let d = S.cap(x, y, z, 0, 0, 0, 0, -0.32, 0, front ? 0.15 : 0.18, 0.130); d = S.un(d, S.ell(x, y + 0.405, z - 0.05, 0.165, 0.115, 0.200), 0.06); [-0.085, 0, 0.085].forEach(t => { d = S.un(d, S.sph(x - t, y + 0.425, z - 0.20, 0.068), 0.025); }); return d; },
    [-0.26, -0.60, -0.26], [0.26, 0.24, 0.38], 0.036, (x, y, z, o) => { mixc(o, D.coat, 1); if (D.n === 3) mixc(o, D.light, front ? 1 : smooth(0.02, -0.10, y)); o[3] = D.n === 1 ? -0.40 - y : -0.22 - y; }); }

// ---------- Uniform: khaki jumpsuit with a rolled hem and sleeves, zips, black pack straps ----------
const suitShape = (x, y, z) => { const h = hemAt(y, z), d = Math.max(bodyShape(x, y, z) - 0.050 - 0.008 * Math.sin(z * 26 + y * 9) * smooth(0.5, 0.35, Math.abs(z - 0.1)), -h, -ruffAt(x, y, z));
  return S.un(d, Math.hypot(Math.max(0, Math.abs(h - 0.050) - 0.040), bodyShape(x, y, z) - 0.050) - 0.050, 0.015); };
const suitGeo = () => sculpt(suitShape, [-0.75, 0.1, -1.05], [0.75, 1.4, 1.1], 0.042, (x, y, z, o) => { o[0] = o[1] = o[2] = 1; o[3] = 0; });
const sleeveGeo = () => sculpt((x, y, z) => { const r = Math.hypot(x, z); let d = Math.max(S.cap(x, y, z, 0, 0.07, 0, 0, -0.26, 0, 0.205, 0.168) + 0.006 * Math.sin(y * 48 + x * 8), -0.235 - y);
  return S.un(d, Math.hypot(Math.max(0, Math.abs(y + 0.215) - 0.030), r - 0.168) - 0.036, 0.012); }, [-0.3, -0.36, -0.3], [0.3, 0.34, 0.3], 0.036, (x, y, z, o) => { o[0] = o[1] = o[2] = 1; o[3] = 0; });
// Seams, zips, straps and stitching are painted per pixel so they stay crisp up close
function clothMaterial(sleeve) {
  const m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.86, envMapIntensity: 0.8 });
  m.onBeforeCompile = sh => {
    patchBend(sh); sh.vertexShader = 'varying vec3 vO;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vO=position;');
    sh.uniforms.uGlowA = U.uGlowA; sh.fragmentShader = 'uniform vec3 uGlowA; varying vec3 vO; uniform mat3 normalMatrix; float ink=0., shine=0.;\n' + NOISE + `
      float seg(vec2 p,vec2 a,vec2 b){ vec2 d=b-a; return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.)); }
      float seg2(vec2 p,vec2 a,vec2 b){ vec2 d=b-a; return -((p.x-a.x)*d.y-(p.y-a.y)*d.x)/length(d); }
      float dash(float d,float along){ return smoothstep(.0065,.003,abs(d))*step(.35,fract(along*26.)); }
      ` + sh.fragmentShader
      .replace('#include <color_fragment>', `{ vec3 p=vO; float ax=abs(p.x); vec3 c=mix(vec3(.57,.405,.280),vec3(.64,.465,.330),vn(p*5.)); c*=.94+.08*vn(p*95.)+.04*sin((p.x+p.y+p.z)*420.);
        float dark=0., st=0.;` + (sleeve === 'collar' ? `
        float w=max(seg2(vec2(ax,p.y),vec2(.56,1.04),vec2(.48,.88)),max(seg2(vec2(ax,p.y),vec2(.48,.88),vec2(.30,.625)),seg2(vec2(ax,p.y),vec2(.30,.625),vec2(.02,.625)))); c*=1.12; st=dash(w+.030,p.y); dark=smoothstep(-.012,.012,w)*.35;` : sleeve === true ? `
        dark=max(dark,smoothstep(.008,.0,abs(p.y+.155))*.55); st=max(dash(p.y+.185,atan(p.x,p.z)*.17),dash(p.y+.248,atan(p.x,p.z)*.17));
        if(ax>.1){ float z=seg(p.zy,vec2(.0,.02),vec2(.0,-.12)); vec2 q=abs(p.zy-vec2(0.,-.05))-vec2(.075,.095); float b=max(q.x,q.y); dark=max(dark,smoothstep(.007,.0,abs(b))*.6); if(z<.013){ shine=1.; c=mix(vec3(.10,.09,.08),vec3(.85,.72,.42),step(.5,fract(p.y*62.))); } }` : `
        ` + `float h=p.z+.36+(p.y-.35)*.44; dark=max(dark,smoothstep(.010,.0,abs(h-.118))*.6); st=max(dash(h-.095,ax+p.y),dash(h-.005,ax+p.y));` + `
        dark=max(dark,smoothstep(.008,.0,abs(p.y-.60-.10*p.z))*.45*step(.2,ax));
        if(p.z>.35){ float e=ax-.042; dark=max(dark,smoothstep(.009,.0,abs(e))*.6); st=max(st,dash(ax-.060,p.y)); if(ax<.017){ shine=1.; c=mix(vec3(.12,.10,.09),vec3(.9,.76,.45),step(.5,fract(p.y*48.+step(0.,p.x)*.5))); } }
        if(p.z>.30&&ax>.07){ float z=seg(vec2(ax,p.y),vec2(.245,.555),vec2(.135,.415)); dark=max(dark,smoothstep(.007,.0,abs(z-.040))*.7); dark=max(dark,smoothstep(.0055,.0,abs(z-.017))*.65); dark=max(dark,smoothstep(.006,.0,z)*.7); }
        float s1=abs(p.z-.10+(p.y-.7)*.22)-.040, s2=abs(p.z+.20+(p.y-.7)*.30)-.040; float s=min(s1,s2); if(p.z>.28) s=min(s,abs(ax-.325)-.036); ink=smoothstep(.004,-.004,s); dark=max(dark,smoothstep(.022,.0,s)*.55*(1.-ink));`) + `
        c*=1.-dark; c=mix(c,vec3(.86,.72,.48),st*.75); if(ink>0.){ vec3 k=vec3(.055,.066,.045)*(1.+.8*step(.5,fract((p.y+ax)*70.))); c=mix(c,k,ink); }
        diffuseColor.rgb=c; }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 q=vO*vec3(7.,11.,8.)+vn(vO*4.)*2.; float a=vn(q); vec3 g=vec3(vn(q+vec3(.35,0.,0.))-a,vn(q+vec3(0.,.35,0.))-a,vn(q+vec3(0.,0.,.35))-a); normal=normalize(normal-normalMatrix*g*.75*(1.-ink)); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(mix(.86,.5,ink),.3,shine);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=shine*.8;')
      .replace('#include <opaque_fragment>', TOON(false));
  };
  m.customProgramCacheKey = () => 'cloth' + sleeve; return m;
}
// Walk from p along d until the suit is touched, so badges sit exactly on the cloth
function stick(p, d) { const q = [...p]; for (let i = 0; i < 60; i++) { const s = suitShape(...q); if (s < 0.001) break; q.forEach((_, k) => { q[k] += d[k] * s * 0.8; }); } const e = 0.02, f = suitShape;
  const n = new T.Vector3(f(q[0] + e, q[1], q[2]) - f(q[0] - e, q[1], q[2]), f(q[0], q[1] + e, q[2]) - f(q[0], q[1] - e, q[2]), f(q[0], q[1], q[2] + e) - f(q[0], q[1], q[2] - e)).normalize(); return { at: new T.Vector3(...q), n }; }
// Badge from the owner's artwork: a white cat ghost behind a red no-entry ring
function badgeMaterial() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), INK = '#1c1a22', RED = '#d3202b', dot = (a, b, r, k, sy = 1) => { x.beginPath(); x.ellipse(a, b, r, r * sy, 0, 0, 7); x.fillStyle = k; x.fill(); };
  x.lineJoin = x.lineCap = 'round'; dot(128, 142, 108, INK); dot(128, 142, 103, RED); dot(128, 142, 74, '#cdb79c');
  const cat = () => { x.beginPath(); x.moveTo(76, 108); x.lineTo(74, 30); x.quadraticCurveTo(92, 38, 104, 56); x.quadraticCurveTo(124, 50, 144, 56); x.quadraticCurveTo(156, 36, 176, 28); x.lineTo(174, 108); x.quadraticCurveTo(172, 128, 164, 136); x.quadraticCurveTo(190, 158, 184, 186); x.quadraticCurveTo(206, 184, 204, 160); x.quadraticCurveTo(202, 140, 216, 138); x.quadraticCurveTo(232, 140, 226, 168); x.quadraticCurveTo(220, 204, 186, 212); x.quadraticCurveTo(176, 224, 164, 212); x.quadraticCurveTo(150, 226, 136, 214); x.quadraticCurveTo(122, 226, 110, 212); x.quadraticCurveTo(94, 220, 88, 204); x.quadraticCurveTo(92, 168, 86, 158); x.quadraticCurveTo(62, 158, 60, 144); x.quadraticCurveTo(66, 134, 84, 136); x.quadraticCurveTo(76, 124, 76, 108); x.closePath(); };
  cat(); x.lineWidth = 9; x.strokeStyle = INK; x.stroke(); x.fillStyle = '#fffdf8'; x.fill();
  x.save(); x.beginPath(); x.arc(128, 142, 103, 0, 7); x.clip(); x.translate(128, 142); x.rotate(-0.72); x.fillStyle = INK; x.fillRect(-120, 4, 240, 38); x.fillStyle = RED; x.fillRect(-120, 8, 240, 30); x.restore();
  dot(100, 92, 9, INK, 1.15); dot(150, 92, 9, INK, 1.15); dot(103, 88, 3, '#fff'); dot(153, 88, 3, '#fff'); dot(88, 110, 8, '#ffb3b0', 0.7); dot(162, 110, 8, '#ffb3b0', 0.7);
  x.lineWidth = 4; x.strokeStyle = INK; x.beginPath(); x.arc(119, 105, 6, 0, Math.PI); x.moveTo(137, 105); x.arc(131, 105, 6, 0, Math.PI); x.moveTo(74, 98); x.lineTo(52, 92); x.moveTo(74, 108); x.lineTo(52, 110); x.moveTo(176, 98); x.lineTo(198, 92); x.moveTo(176, 108); x.lineTo(198, 110); x.stroke();
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; const m = new T.MeshStandardMaterial({ map: t, roughness: 0.7, alphaTest: 0.5 }); m.onBeforeCompile = patchBend; return m;
}
const buckleGeo = () => { const p = new Parts(), O = { metal: 0.8, rough: 0.3 }; [-1, 1].forEach(k => p.add(G.box(0.125, 0.02, 0.024, 0.006, 1), 0xb9bdc4, { at: [0, k * 0.038, 0], ...O }).add(G.box(0.02, 0.09, 0.024, 0.006, 1), 0xb9bdc4, { at: [k * 0.053, 0, 0], ...O })); return p.build(); };
// Folded collar wings that hug the chest; the same outline is stitched in the cloth shader
const WING = [[0.33, 1.04], [0.56, 1.04], [0.48, 0.88], [0.30, 0.625], [0.02, 0.625]];
const wingDist = (x, y) => { let d = -9; WING.forEach(([ax, ay], i) => { const [bx, by] = WING[(i + 1) % 5], l = Math.hypot(bx - ax, by - ay); d = Math.max(d, ((x - ax) * (by - ay) - (y - ay) * (bx - ax)) / -l); }); return d; };
const collarGeo = () => sculpt((x, y, z) => { const a = Math.abs(suitShape(x, y, z) - 0.042) - 0.018, b = wingDist(Math.abs(x), y) + 0.012; return Math.max(Math.hypot(Math.max(a, 0), Math.max(b, 0)) - 0.014 + Math.min(Math.max(a, b), 0), 0.3 - z); }, [-0.62, 0.54, 0.28], [0.62, 1.12, 1.05], 0.022, (x, y, z, o) => { o[0] = o[1] = o[2] = 1; o[3] = 0; });
// Brass flying goggles worn on the forehead
function gogglesGeo() {
  const p = new Parts(), B = 0xc79a45, M = { metal: 0.85, rough: 0.28 }; p.add(G.tor(0.425, 0.03, 6.2832, 40, 8), 0x7a4a2c, { at: [0, 0.185, -0.03], rot: [Math.PI / 2 + 0.36, 0, 0], sc: [1, 0.96, 2.2], rough: 0.6 });
  [-1, 1].forEach(s => { const at = [s * 0.165, 0.335, 0.305], rot = [Math.PI / 2 - 0.62, 0, -s * 0.12], f = [-0.62, s * 0.1, 0]; p.add(G.cyl(0.145, 0.16, 0.12, 28), B, { at, rot, ...M }).add(G.tor(0.135, 0.030, 6.2832, 28, 8), 0xe0b660, { at: [at[0], at[1] + 0.035, at[2] + 0.052], rot: f, ...M }).add(G.ball(20, 14), 0x7fb7c9, { at: [at[0], at[1] + 0.028, at[2] + 0.042], rot: f, sc: [0.118, 0.118, 0.045], rough: 0.05, metal: 0.4, glow: 0.15 }).add(G.ball(8, 6), 0xffffff, { at: [at[0] + 0.035, at[1] + 0.090, at[2] + 0.075], rot: f, sc: [0.028, 0.018, 0.01], glow: 1 }); });
  return p.add(G.box(0.08, 0.05, 0.05, 0.015, 1), B, { at: [0, 0.35, 0.345], rot: [-0.62, 0, 0], ...M }).build();
}
// Hose with ridges, following a smooth curve
function ribbed(pts, r) {
  const cv = new T.CatmullRomCurve3(pts.map(v => new T.Vector3(...v))), n = Math.max(24, Math.round(cv.getLength() * 70)), g = new T.TubeGeometry(cv, n, r, 9), p = g.attributes.position, c = new T.Vector3(), v = new T.Vector3();
  for (let i = 0; i <= n; i++) { cv.getPointAt(i / n, c); const k = i % 4 < 2 ? 1.12 : 0.86; for (let j = 0; j <= 9; j++) { const q = i * 10 + j; v.fromBufferAttribute(p, q).sub(c).multiplyScalar(k).add(c); p.setXYZ(q, v.x, v.y, v.z); } } g.computeVertexNormals(); return g;
}
export function buildDog() {
  const root = new T.Group(), body = new T.Group(); root.add(body);
  const P = { root, body, legs: [] }, blank = new T.BufferGeometry(), cache = {}, inked = [], coat = { body: coatMaterial('body'), head: coatMaterial('head'), ear: coatMaterial('ear'), leg: coatMaterial('leg') };
  // Every part gets an ink outline that follows its shape
  const ink = (m, w = 0.014) => { const o = new T.Mesh(m.geometry, inkMaterial(w)); o.frustumCulled = false; m.add(o); inked.push([m, o]); return m; }, part = (mat, w) => { const m = new T.Mesh(blank, mat); m.castShadow = true; m.frustumCulled = false; return ink(m, w); };
  const mBody = part(coat.body), mTail = part(coat.body), mHead = part(coat.head, 0.016), mEars = [], mLegs = []; body.add(mBody);
  const add = (geo, mat, to = body) => { const m = new T.Mesh(geo, mat); m.castShadow = true; m.frustumCulled = false; to.add(m); return m; }; ink(add(suitGeo(), clothMaterial()));
  P.tail = new T.Group(); P.tail.add(mTail); body.add(P.tail);
  [[-0.21, 0.52, 0.42, 0], [0.21, 0.52, 0.42, 0.5], [-0.23, 0.5, -0.52, Math.PI], [0.23, 0.5, -0.52, Math.PI + 0.5]].forEach(([x, y, z, ph]) => { const l = new T.Group(), m = part(coat.leg); l.position.set(x, y, z); l.add(m); mLegs.push(m); l.userData.ph = ph; body.add(l); P.legs.push(l); });
  const slv = sleeveGeo(), sm = clothMaterial(true); P.legs.slice(0, 2).forEach(l => ink(add(slv, sm, l), 0.012));   // sleeves on the front legs only: the hind legs stay bare
  const badge = new T.PlaneGeometry(0.33, 0.33), bm = badgeMaterial(), bk = buckleGeo(), face3 = (m, h, out) => { m.position.copy(h.at).addScaledVector(h.n, out); m.lookAt(h.at.clone().addScaledVector(h.n, 2)); };
  [-1, 1].forEach(s => { face3(add(badge, bm), stick([s * 0.9, 0.665, 0.345], [-s, 0, 0]), 0.030); face3(add(bk, TOY), stick([s * 0.325, 0.60, 1.4], [0, 0, -1]), 0.006); face3(add(bk, TOY), stick([s * 0.9, 0.62, 0.118], [-s, 0, 0]), 0.006); });
  add(new Parts().add(G.box(0.045, 0.05, 0.03, 0.01, 1), 0xc9ccd2, { metal: 0.85, rough: 0.25 }).add(G.box(0.035, 0.10, 0.018, 0.008, 1), 0xc9ccd2, { at: [0, -0.065, 0.006], metal: 0.85, rough: 0.25 }).build(), TOY).position.copy(stick([0, 0.60, 1.4], [0, 0, -1]).at);   // zip pull
  ink(add(collarGeo(), clothMaterial('collar')), 0.011);
  // Head
  const head = P.head = new T.Group(); head.position.set(0, 1.31, 0.66); head.scale.setScalar(1.08); body.add(head); head.add(mHead);
  P.ears = [-1, 1].map(() => { const e = new T.Group(), m = part(coat.ear); e.add(m); mEars.push(m); head.add(e); return e; });
  // Eyes are painted from the artwork: dark, warm at the bottom, one round highlight and a small glint
  const eyeArt = ([dark, warm], s) => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), el = (a, b, r, q, k) => { x.beginPath(); x.ellipse(a, b, r, q, 0, 0, 7); x.fillStyle = k; x.fill(); };
    x.fillStyle = '#120806'; x.fillRect(0, 0, 256, 256); const g = x.createLinearGradient(0, 40, 0, 236); g.addColorStop(0, '#0d0605'); g.addColorStop(0.48, dark); g.addColorStop(0.62, warm); g.addColorStop(1, warm); el(128, 128, 104, 106, g);
    x.save(); x.beginPath(); x.ellipse(128, 128, 104, 106, 0, 0, 7); x.clip(); x.fillStyle = dark; x.beginPath(); x.moveTo(0, 0); x.lineTo(256, 0); x.lineTo(256, 160); x.quadraticCurveTo(200, 138, 166, 152); x.quadraticCurveTo(128, 134, 88, 152); x.quadraticCurveTo(50, 140, 0, 164); x.fill(); el(128, 108, 62, 58, '#0b0504'); x.restore();
    el(92, 82, 29, 31, '#ffffff'); x.save(); x.translate(128 + s * 50, 176); x.rotate(s * 0.5); x.fillStyle = '#ffffff'; x.beginPath(); x.roundRect(-15, -12, 30, 23, 9); x.fill(); x.restore(); el(128 + s * 26, 192, 6, 6, 'rgba(255,255,255,.75)');
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return new T.MeshBasicMaterial({ map: t }); };
  const eyeGeo = new T.SphereGeometry(1, 28, 10, 0, 6.2832, 0, Math.PI / 2); eyeGeo.rotateX(Math.PI / 2); { const q = eyeGeo.attributes.position, uv = eyeGeo.attributes.uv; for (let i = 0; i < q.count; i++) uv.setXY(i, 0.5 + q.getX(i) * 0.5, 0.5 + q.getY(i) * 0.5); }
  P.eyes = [-1, 1].map(() => { const e = new T.Group(), m = new T.Mesh(eyeGeo, TOY); m.scale.set(1, 1.06, 0.42); e.add(m); head.add(e); return e; });
  const face = add(blank, TOY, head); P.happy = add(blank, TOY, head); P.happy.visible = false; P.mouth = add(blank, TOY, head);
  // Nose, smile and closed happy eyes, laid onto this dog's own face
  const faceGeo = id => { const D = DOGS[id], on = (x, y, out = 0.004) => new T.Vector3(x, y, headAt(id, x, y) + out), tube = (pts, r) => new T.TubeGeometry(new T.CatmullRomCurve3(pts), 24, r, 6), f = new Parts(), ny = D.nose, my = D.mouth, w = D.wide, nz = headAt(id, 0, ny);
    f.add(G.ball(22, 14), INK, { at: [0, ny, nz + 0.010], sc: [0.082, 0.058, 0.046], rough: 0.9 }).add(G.ball(22, 14), 0x35262b, { at: [0, ny + 0.002, nz + 0.022], sc: [0.066, 0.043, 0.040], rough: 0.35 }).add(G.ball(10, 8), 0xffffff, { at: [-0.018, ny + 0.026, nz + 0.054], rot: [-0.5, 0, 0.15], sc: [0.026, 0.010, 0.006], glow: 0.9 });
    f.add(tube([on(0, ny - 0.045), on(0, (ny + my) / 2 - 0.02), on(0, my + 0.004)], 0.0085), INK, { rough: 0.9 }); [-1, 1].forEach(s => { f.add(tube([on(0, my + 0.004), on(s * w * 0.30, my - 0.022), on(s * w * 0.66, my - 0.020), on(s * w * 0.94, my + 0.006), on(s * w * 1.06, my + 0.032)], 0.0098), INK, { rough: 0.9 }); f.add(G.ball(8, 6), INK, { at: on(s * w * 1.06, my + 0.032).toArray(), sc: 0.0105, rough: 0.9 }); });
    const h = new Parts(), [ex, ey, er] = D.eye; [-1, 1].forEach(s => h.add(tube([-1, -0.55, 0, 0.55, 1].map(k => on(s * ex + k * er * 0.95, ey - 0.03 + 0.085 * (1 - k * k), 0.010)), 0.0165), INK, { rough: 0.9 }));
    const m = new Parts(), mz = headAt(id, 0, my - 0.03); m.add(G.ball(18, 12), INK, { at: [0, my - 0.030, mz - 0.004], sc: [w * 0.60, 0.052, 0.022], rough: 0.9 }).add(G.ball(18, 12), 0x5a2529, { at: [0, my - 0.032, mz + 0.004], sc: [w * 0.47, 0.039, 0.020], rough: 0.7 });
    return { face: f.build(), happy: h.build(), mouth: m.build(), eyes: [-1, 1].map(s => eyeArt(D.iris, s)) }; };
  const goggles = ink(add(gogglesGeo(), TOY, head), 0.010);
  // Proton pack: big, dark and glowing. The face with the spinning lights points back at the player.
  const ST = 0x41444f, DK = 0x1a1b22, SV = 0xc3c8d2, M7 = { metal: 0.75, rough: 0.32 }, M9 = { metal: 0.9, rough: 0.2 }, back = [-Math.PI / 2, 0, 0], O = (at, o = {}) => ({ at, ...o });
  const packGeo = D => { const pk = new Parts();
  pk.add(G.box(0.86, 1.02, 0.16, 0.07, 3), DK, O([0, 0, 0.12], { rough: 0.55, metal: 0.4 })).add(G.box(0.78, 0.94, 0.26, 0.10, 4), ST, O([0, 0, -0.02], M7));
  pk.add(G.cyl(0.335, 0.365, 0.15, 36), DK, O([0, -0.20, -0.19], { rot: back, metal: 0.8, rough: 0.35 })).add(G.tor(0.335, 0.035, 6.2832, 36, 10), SV, O([0, -0.20, -0.265], M9)).add(G.cyl(0.10, 0.12, 0.10, 24), SV, O([0, -0.20, -0.28], { rot: back, ...M9 })).add(G.ball(12, 8), 0x5effdc, O([0, -0.20, -0.335], { sc: [0.055, 0.055, 0.03], glow: 3 }));
  pk.add(G.box(0.70, 0.34, 0.16, 0.06, 3), 0x30323b, O([0, 0.30, -0.15], M7));                                       // upper housing
  pk.add(G.box(0.36, 0.22, 0.05, 0.03), 0x0b0e1a, O([-0.14, 0.31, -0.225], { rough: 0.3 }));                         // meter window
  for (let i = 0; i < 4; i++) pk.add(G.extr('hz', [[-0.05, -0.04], [0.02, -0.04], [0.05, 0.04], [-0.02, 0.04]], 0.02, 0), i % 2 ? 0x15161f : 0xffc21f, O([-0.105 + i * 0.07, 0.505, -0.155], { sc: [1.15, 1, 1], glow: i % 2 ? 0 : 0.25 }));
  pk.add(G.cyl(0.075, 0.075, 0.2, 18), SV, O([0.24, 0.42, -0.24], { rot: back, ...M9 })).add(G.tor(0.075, 0.018), 0xff4a2a, O([0.24, 0.42, -0.345], { glow: 2.2 }));
  const gauge = (x, y, z, r, a) => pk.add(G.cyl(r, r, 0.11, 24), 0x5a5d68, O([x, y, z], { rot: back, ...M7 })).add(G.cyl(r * 0.82, r * 0.82, 0.02, 24), 0xf3efe2, O([x, y, z - 0.052], { rot: back, glow: 0.35 })).add(G.box(r * 0.12, r * 0.8, 0.01, 0.002, 1), 0xe0202e, O([x - Math.sin(a) * r * 0.25, y + Math.cos(a) * r * 0.25, z - 0.066], { rot: [0, 0, a], glow: 0.6 }));
  gauge(0.24, 0.235, -0.23, 0.075, 0.7); gauge(-0.40, 0.33, -0.10, 0.095, -0.8);
  [[0.40, 0.36, D.led], [0.40, 0.28, D.led], [0.40, 0.20, 0x39f08a]].forEach(([x, y, c]) => pk.add(G.box(0.06, 0.035, 0.03, 0.01, 1), c, O([x, y, -0.155], { glow: 3 })));
  pk.add(ribbed([[-0.36, 0.44, -0.02], [-0.62, 0.42, -0.04], [-0.76, 0.08, -0.06], [-0.60, -0.26, -0.06], [-0.34, -0.34, -0.02]], 0.045), D.hose, { rough: 0.45, metal: 0.3 }).add(ribbed([[-0.30, -0.44, -0.05], [-0.52, -0.50, -0.06], [-0.50, -0.22, 0.02]], 0.034), 0xc22a30, { rough: 0.45 });
  [-0.40, 0.40].forEach(x => pk.add(G.cap(0.075, 0.52), x > 0 ? D.tank : 0x4a4e5a, O([x, -0.03, -0.05], { rough: 0.3 })).add(G.tor(0.08, 0.02), SV, O([x, 0.18, -0.05], { rot: [Math.PI / 2, 0, 0], ...M9 })).add(G.tor(0.08, 0.02), SV, O([x, -0.24, -0.05], { rot: [Math.PI / 2, 0, 0], ...M9 })));
  pk.add(G.cyl(0.010, 0.016, 0.62, 6), SV, O([-0.33, 0.78, 0.05], M9)).add(G.cyl(0.035, 0.045, 0.10, 12), DK, O([-0.33, 0.52, 0.05], M7)).add(G.ball(12, 8), 0xffffff, O([-0.33, 1.10, 0.05], { sc: 0.042, glow: 2 }));
  return pk.build(); };
  P.pack = new T.Group(); P.pack.position.set(0, 1.27, -0.17); P.pack.rotation.x = 0.62; body.add(P.pack); const pkm = ink(add(blank, TOY, P.pack), 0.011);
  const lamp = c => new T.MeshBasicMaterial({ color: c });
  P.cyc = [0, 1, 2, 3].map(i => { const m = new T.Mesh(G.ball(16, 10), lamp(0xff2a10)), a = i * Math.PI / 2 + Math.PI / 4; m.position.set(Math.cos(a) * 0.215, -0.20 + Math.sin(a) * 0.215, -0.275); m.scale.set(0.062, 0.062, 0.035); P.pack.add(m); return m; });
  P.cells = Array.from({ length: 8 }, (_, i) => { const m = new T.Mesh(G.box(0.03, 0.15, 0.02, 0.008, 1), lamp(0x1a3a4a)); m.position.set(0.005 - i * 0.041, 0.31, -0.255); P.pack.add(m); return m; });
  // Hose and the big blaster wand
  const wand = new Parts(), hose = new Parts(); hose.add(ribbed([[0.36, 1.02, -0.42], [0.72, 0.96, -0.40], [0.88, 0.94, -0.05], [0.80, 1.12, 0.16]], 0.05), 0x24252d, { rough: 0.45, metal: 0.3 });
  const wz = (geo, c, z, o = {}) => wand.add(geo, c, { at: [0.80, 1.16, z], rot: [Math.PI / 2, 0, 0], ...o });
  wand.add(G.box(0.17, 0.19, 0.42, 0.05, 3), ST, { at: [0.80, 1.16, 0.30], ...M7 }).add(G.cyl(0.05, 0.05, 0.16, 16), DK, { at: [0.80, 1.29, 0.30], rot: [Math.PI / 2, 0, 0], ...M7 }).add(G.box(0.02, 0.07, 0.15, 0.006, 1), 0x39d8c8, { at: [0.888, 1.17, 0.32], glow: 1.4 }).add(G.box(0.02, 0.07, 0.15, 0.006, 1), 0x39d8c8, { at: [0.712, 1.17, 0.32], glow: 1.4 }).add(G.ball(10, 8), 0xff2f3c, { at: [0.80, 1.27, 0.46], sc: 0.03, glow: 2 }).add(G.box(0.07, 0.17, 0.08, 0.02), DK, { at: [0.80, 1.03, 0.24] });
  wz(G.cyl(0.055, 0.065, 0.5, 18), SV, 0.72, M9); [0.58, 0.70, 0.82].forEach(z => wz(G.cyl(0.085, 0.085, 0.045, 20), DK, z, M7)); wz(G.cyl(0.115, 0.085, 0.13, 20), SV, 0.99, M9); wand.add(G.tor(0.10, 0.026), 0x5effdc, { at: [0.80, 1.16, 1.06], glow: 4 }); wand.add(G.ball(12, 8), 0x5effdc, { at: [0.80, 1.31, 0.42], sc: 0.03, glow: 4 });
  ink(add(hose.build(), TOY), 0.010);
  // The blaster hangs from its own pivot, so it can swell as a combo grows. A hot ring at the tip shows the streak colour.
  const gun = P.gun = new T.Group(); gun.position.set(0.80, 1.16, 0.2); body.add(gun); { const g = wand.build(); g.translate(-0.80, -1.16, -0.2); const w = new T.Mesh(g, TOY); w.castShadow = true; w.frustumCulled = false; gun.add(w); ink(w, 0.010); }
  P.heat = new T.Color(0x46ffd8); const hot = new T.Mesh(new T.TorusGeometry(0.15, 0.035, 10, 26), new T.MeshBasicMaterial()); hot.position.z = 0.84; hot.frustumCulled = false; gun.add(hot);
  P.muzzle = new T.Object3D(); P.muzzle.position.set(0, 0, 0.78); gun.add(P.muzzle);
  P.power = 0; P.firing = false; const cOn = new T.Color(0x39d8ff).multiplyScalar(3), cFull = new T.Color(0x6bffb8).multiplyScalar(4), cOff = new T.Color(0x14303f), rOn = new T.Color(0xff3a14).multiplyScalar(5), rOff = new T.Color(0x5a0c06);
  P.lights = t => { const sp = P.firing ? 15 : 5, k = Math.floor(t * sp) % 4; P.cyc.forEach((m, i) => { m.material.color.copy(P.power >= 1 ? cFull : rOff).lerp(rOn, P.power >= 1 ? 0 : i === (3 - k) ? 1 : i === (3 - k + 1) % 4 ? 0.35 : 0); }); const n = P.power * 8; P.cells.forEach((m, i) => m.material.color.copy(i < n - 0.01 ? (P.power >= 1 && Math.sin(t * 14) < 0 ? cOn : P.power >= 1 ? cFull : cOn) : cOff)); };
  // Put another dog in the suit. Shapes are sculpted the first time a dog is chosen, then kept.
  let D = DOGS.corgi;
  P.wear = id => {
    D = DOGS[id]; const c = cache[id] ||= { body: bodyGeo(id), head: headGeo(id), ear: earGeo(id), tail: tailGeo(id), lf: legGeo(true, id), lb: legGeo(false, id), pack: packGeo(D), ...faceGeo(id) }, t = TAILS[id];
    mBody.geometry = c.body; mHead.geometry = c.head; mTail.geometry = c.tail; mEars.forEach(m => { m.geometry = c.ear; }); mLegs.forEach((m, i) => { m.geometry = i < 2 ? c.lf : c.lb; }); pkm.geometry = c.pack;
    goggles.visible = !!D.goggles; face.geometry = c.face; P.happy.geometry = c.happy; P.mouth.geometry = c.mouth;
    P.eyes.forEach((e, i) => { const k = i ? 1 : -1, [ex, ey, er] = D.eye; e.position.set(k * ex, ey, headAt(id, ex, ey) - 0.016); e.rotation.set(-0.04, k * (0.20 + ex * 0.75), 0); e.children[0].material = c.eyes[i]; e.children[0].scale.set(er, er * 1.06, er * 0.42); });
    [['body', 'light'], ['head', 'light'], ['ear', 'inner'], ['leg', 'light']].forEach(([m, k]) => { const u = coat[m].userData.u, q = D[k]; u.uLight.value.setRGB(q[0], q[1], q[2], T.SRGBColorSpace); u.uDog.value = D.n; u.uEye.value.set(...D.eye); });
    P.tail.position.set(...t.at); P.tail.rotation.x = t.rx;
    P.ears.forEach((e, i) => { const k = i ? 1 : -1; e.position.set(k * D.earAt[0], D.earAt[1], D.earAt[2]); e.rotation.y = D.ear === 'flop' ? 0 : k * 0.18; e.scale.set(D.ear === 'flop' ? k * D.earSc : D.earSc, D.earSc, D.earSc); });
    inked.forEach(([m, o]) => { o.geometry = m.geometry; });
  };
  P.wear('corgi');
  P.blink = 2;
  // pose: 'run' | 'idle' | 'happy' | 'lose' (shakes it off, then stands ready for another go)
  P.loseT = 0; P.shake = 0;
  const joints = () => [body, head, P.tail, ...P.legs, ...P.ears];
  P.animate = (dt, t, { pose = 'run', speed = 1, air = 0, lean = 0, look = 0 }) => {
    P.blink -= dt; if (P.blink < -0.13) P.blink = 1.6 + Math.random() * 3; const shut = P.blink < 0 && pose !== 'happy';
    P.happy.visible = pose === 'happy'; P.eyes.forEach(e => { e.visible = pose !== 'happy'; e.scale.y = shut ? 0.18 : 1; }); P.loseT = pose === 'lose' ? P.loseT + dt : 0;
    // Changing pose (standing to running, say) glides over a moment instead of snapping
    if (pose !== P.pose) { P.from = P.pose && joints().map(o => [o.quaternion.clone(), o.position.y, o.scale.clone()]); P.pose = pose; P.mix = 0; } P.mix = Math.min(1, P.mix + dt / 0.22);
    const run = pose === 'run'; P.stride = (P.stride || 0) + dt * 15 * speed; P.wagT = (P.wagT || 0) + dt * (run ? 21 : 15); const w = run ? P.stride : t * 2.2;   // add up the stride step by step: total time x speed makes the legs jump whenever the speed changes
    if (run && air <= 0) {
      const g = Math.sin(w); body.position.y = Math.abs(Math.sin(w * 0.5 + 0.4)) * 0.17 - 0.03; body.rotation.x = Math.sin(w + 0.8) * 0.085; body.scale.set(1 - g * 0.025, 1 + g * 0.025, 1 + g * 0.035);
      P.legs.forEach((l, i) => { l.rotation.x = Math.sin(w + l.userData.ph) * 0.95 + (i < 2 ? -0.1 : 0.1); });
      head.rotation.set(-Math.sin(w + 0.8) * 0.10 + 0.05, look, Math.sin(w * 0.5) * 0.05);
    } else if (run) { body.position.y = 0; body.rotation.x = -0.32 * Math.cos(Math.min(1, air) * Math.PI); body.scale.set(0.96, 1.05, 1.03); P.legs.forEach((l, i) => { l.rotation.x = i < 2 ? -1.05 : 1.15; }); head.rotation.set(-0.12, look, 0); }
    else if (pose === 'happy') { const b = Math.abs(Math.sin(t * 7)); body.position.y = b * 0.34; body.rotation.x = -0.12 - b * 0.1; body.scale.set(1, 0.96 + b * 0.08, 1); P.legs.forEach((l, i) => { l.rotation.x = i < 2 ? -0.7 * b : 0.3 * b; }); head.rotation.set(-0.12, look, Math.sin(t * 7) * 0.16); }
    else if (pose === 'lose') { const q = P.loseT, sh = Math.sin(q * 30) * smooth(0.15, 0.3, q) * smooth(1.05, 0.65, q), rdy = smooth(1.0, 1.5, q), b = Math.sin(w); body.position.y = -0.05 * smooth(0, 0.12, q) * (1 - rdy); body.rotation.x = 0.06 * (1 - rdy); body.scale.set(1 + b * 0.008, 1 + b * 0.014, 1); P.legs.forEach(l => { l.rotation.x = 0; }); head.rotation.set(0.10 * (1 - rdy) - 0.03, look + sh * 0.30, sh * 0.22 + rdy * (0.13 + Math.sin(t * 0.8) * 0.04)); P.shake = sh; }
    else { const b = Math.sin(w); body.position.y = 0; body.rotation.x = 0; body.scale.set(1 + b * 0.008, 1 + b * 0.014, 1); P.legs.forEach(l => { l.rotation.x = 0; }); head.rotation.set(Math.sin(t * 1.1) * 0.04, look, Math.sin(t * 0.8) * 0.11); }
    body.rotation.z = lean; body.rotation.y = -lean * 0.9;
    const wag = Math.sin(P.wagT) * (pose === 'lose' ? 0.7 * smooth(1.0, 1.5, P.loseT) : 1); P.tail.rotation.z = wag * 0.6; body.rotation.y += wag * (run ? 0.03 : 0.022); const fl = pose === 'lose' ? P.shake : 0;
    const flop = run ? Math.sin(w + 2.2) * 0.17 : Math.sin(t * 1.7) * 0.03; if (D.ear === 'flop') P.ears.forEach((e, i) => { const k = i ? 1 : -1; e.rotation.x = run ? -0.25 + flop : 0.03 * Math.sin(t * 1.7); e.rotation.z = k * (D.earZ + (run ? 0.30 + 0.28 * Math.sin(w * 1.0 + 1.2) : pose === 'happy' ? 0.5 + 0.4 * Math.sin(t * 14) : 0.02 * Math.sin(t * 2)) + air * 1.0) + fl * 0.6; });
    else P.ears.forEach((e, i) => { e.rotation.x = -0.08 - (run ? 0.12 : 0) + flop - air * 0.3; e.rotation.z = (i ? -1 : 1) * D.earZ + fl * 0.35; });
    P.mouth.visible = pose === 'happy';
    if (P.from && P.mix < 1) { const k = P.mix * P.mix * (3 - 2 * P.mix); joints().forEach((o, i) => { const [q, y, s] = P.from[i]; o.quaternion.slerpQuaternions(q, o.quaternion.clone(), k); o.position.y = y + (o.position.y - y) * k; o.scale.lerpVectors(s, o.scale.clone(), k); }); }
    P.kick = (P.kick || 0) * Math.exp(-dt * 7); const st = P.streak || 0; gun.scale.setScalar(1 + st * 0.85 + P.kick * 0.35); hot.visible = st > 0.02; hot.scale.setScalar(1 + 0.12 * Math.sin(t * 24)); hot.material.color.copy(P.heat).multiplyScalar(1.4 + st * 2);
    P.lights(t);
  };
  return P;
}

// ---------- Ghosts ----------
// aEx: 0 = ghostly body, 1 = solid face detail (glows less), 2 = bright accent
const ghostMat = () => new T.ShaderMaterial({
  vertexColors: true, transparent: true, depthWrite: true, side: T.FrontSide,
  uniforms: { ...U, uCol: { value: new T.Color() }, uRim: { value: new T.Color() }, uHit: { value: 0 }, uPh: { value: 0 }, uAlpha: { value: 1 } },
  vertexShader: `attribute float aEx; varying vec3 vN,vV,vC,vP; varying float vE,vD; uniform float uTime,uPh; ${BEND_GLSL}
    void main(){ vec3 p=position; vE=aEx; vC=color; vP=p; float k=smoothstep(.9,-.1,p.y)*step(aEx,.5);
      p.x+=sin(uTime*6.+p.y*5.+uPh)*.10*k; p.z+=cos(uTime*5.+p.y*4.+uPh)*.10*k-k*k*.35;
      vec4 w=modelMatrix*vec4(p,1.); w.xyz=bendWorld(w.xyz); vec4 mv=viewMatrix*w; vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); vD=-mv.z; gl_Position=projectionMatrix*mv; }`,
  fragmentShader: `varying vec3 vN,vV,vC,vP; varying float vE,vD; uniform vec3 uCol,uRim,uFogColor; uniform float uHit,uTime,uPh,uAlpha; uniform vec2 uFogRange; ${NOISE}
    void main(){ vec3 N=normalize(vN); float f=1.-max(dot(N,normalize(vV)),0.); vec3 c; float a=1.;
      if(vE<.5){ float sw=vn(vP*3.+vec3(0,-uTime*1.4,uPh)); float up=smoothstep(-.4,1.5,vP.y);
        c=uCol*(.38+.5*up)*(.75+.5*sw)+uRim*(pow(f,2.2)*2.6+pow(f,6.)*3.); c+=vec3(1.)*pow(max(dot(N,normalize(vec3(-.4,.8,.5))),0.),22.)*.9;
        a=mix(.72,1.,f)*smoothstep(-.75,.25,vP.y+sw*.3); }
      else if(vE<1.5){ c=vC*(.55+.45*max(N.y*.5+.6,0.)); } else c=vC*2.6;
      c=mix(c,c*1.25+uRim*(.35+.25*sin(uTime*50.)),uHit*.8); c=mix(c,uFogColor,smoothstep(uFogRange.x*1.6,uFogRange.y*1.3,vD)*.85); gl_FragColor=vec4(c,a*uAlpha); }`,
});
// Every ghost is a cat ghost, like the badge on the suits: ears, slit eyes, whiskers, paw pads and a curling tail.
// ear: [root x, root y, tip x, tip y, tip z, root size, tip size]
const CATS = {
  boo:      { ear: [0.35, 1.08, 0.50, 1.62, -0.02, 0.23, 0.04], iris: 0xe9ff6a, slit: 0.088 },
  weaver:   { ear: [0.30, 1.10, 0.50, 1.86, -0.08, 0.20, 0.025], iris: 0xffe36a, slit: 0.074 },
  splitter: { ear: [0.50, 1.36, 0.70, 1.82, 0.00, 0.20, 0.04], iris: 0xa8ffe0, slit: 0.092 },
  dasher:   { ear: [0.36, 1.06, 0.78, 1.58, -0.22, 0.22, 0.03], iris: 0xffd23a, slit: 0.046 },
  gold:     { ear: [0.38, 1.08, 0.56, 1.62, -0.02, 0.23, 0.04], iris: 0x8dffc0, slit: 0.088 },
};
function ghostGeo(kind) {
  const C = CATS[kind], [rx, ry, tx, ty, tz, er, tr] = C.ear, split = kind === 'splitter', mad = kind === 'dasher';
  const base = (x, y, z) => { const a = Math.atan2(x, z), fl = 1 + 0.10 * Math.cos(a * 6) * smooth(0.5, -0.4, y), ax = Math.abs(x);
    const X = x / fl, Z = z / fl; let d = S.cap(X, y, Z, 0, 0.72, 0, 0, 0.0, 0, 0.60, 0.68);
    d = Math.max(d, -(y + 0.42 + 0.10 * Math.cos(a * 6)));
    d = S.un(d, S.sph(ax - 0.30, y - 0.62, z - 0.22, 0.34), 0.12);   // round cat cheeks
    d = kind === 'gold' && x < 0 ? S.un(d, S.un(S.cap(x, y, z, -0.55, 0.45, 0.22, -0.96, 0.95, 0.30, 0.15, 0.14), S.sph(x + 0.96, y - 1.08, z - 0.32, 0.19), 0.06), 0.10) : S.un(d, S.cap(ax, y, z, 0.55, 0.36, 0.25, 0.80, 0.42, 0.52, 0.15, 0.15), 0.12);   // paws; the golden one waves for luck
    if (split) d = S.un(d, S.sph(ax - 0.34, y - 1.12, z, 0.36), 0.12);
    d = S.un(d, S.cap(ax, y, z * 1.35, rx, ry, 0, tx, ty, tz, er, tr), 0.06); if (split) d = S.un(d, S.cap(ax, y, z * 1.35, 0.22, 1.36, 0, 0.12, 1.74, 0, 0.16, 0.035), 0.05);
    [[0.25, -0.02, -0.42, 0.86, 0.02, -0.40, 0.15, 0.13], [0.86, 0.02, -0.40, 1.14, 0.42, -0.36, 0.13, 0.12], [1.14, 0.42, -0.36, 1.02, 0.86, -0.34, 0.12, 0.11], [1.02, 0.86, -0.34, 0.84, 0.90, -0.32, 0.11, 0.07]].forEach(q => { d = S.un(d, S.cap(x, y, z, ...q), 0.06); });
    return d; };
  const g = sculpt(base, [-1.25, -0.62, -0.95], [1.35, 2.0, 0.95], 0.075, null), p = new Parts();
  const tag = (geo, col, at, sc, e = 1, rot = [0, 0, 0]) => p.add(geo, col, { at, sc, rot, glow: e });
  const eyeY = split ? 0.92 : 0.86, INKY = 0x1a1030;
  [-1, 1].forEach(s => { const X = s * 0.245;
    tag(G.ball(18, 12), INKY, [X, eyeY, 0.535], [0.185, 0.215, 0.10]); tag(G.ball(18, 12), C.iris, [X, eyeY, 0.555], [0.160, 0.190, 0.10], 1.6);
    tag(G.ball(14, 10), INKY, [X * 0.97, eyeY, 0.628], [C.slit, 0.165, 0.062]); tag(G.ball(8, 6), 0xffffff, [X + 0.045, eyeY + 0.08, 0.682], 0.034, 2);
    const lean = -Math.atan2(tx - rx, ty - ry), m = 0.42; tag(G.cone(0.13, 0.36, 3), 0xff8fb8, [s * (rx + (tx - rx) * m), ry + (ty - ry) * m, tz * m + er * 0.62], [1, 1, 0.35], 1, [0.06, 0, s * lean]);
    [-1, 0, 1].forEach(k => tag(G.cap(0.013, 0.46, 5), 0xffffff, [s * 0.74, eyeY - 0.23 + k * 0.085, 0.50], 1, 2, [0, s * 0.35, Math.PI / 2 + s * k * 0.20]));
    if (mad) tag(G.box(0.34, 0.09, 0.09, 0.04), INKY, [s * 0.25, eyeY + 0.19, 0.63], 1, 1, [0, 0, s * 0.42]);
    if (!(kind === 'gold' && s < 0)) { tag(G.ball(10, 8), 0xff8fb8, [s * 0.81, 0.40, 0.665], [0.065, 0.055, 0.03]); [-1, 0, 1].forEach(k => tag(G.ball(8, 6), 0xff8fb8, [s * 0.81 + k * 0.062, 0.485 - Math.abs(k) * 0.015, 0.655], [0.026, 0.030, 0.02])); } });
  // little nose and cat smile
  tag(G.ball(12, 8), 0xff6f9c, [0, eyeY - 0.215, 0.665], [0.062, 0.042, 0.04]);
  [-1, 1].forEach(s => tag(G.tor(0.072, 0.017, Math.PI, 12, 5), INKY, [s * 0.072, eyeY - 0.275, 0.645], 1, 1, [0.1, 0, Math.PI]));
  if (mad) [-1, 1].forEach(s => tag(G.cone(0.036, 0.11, 6), 0xffffff, [s * 0.085, eyeY - 0.375, 0.635], 1, 1.6, [Math.PI, 0, 0]));
  if (kind === 'gold') { tag(G.ball(10, 8), 0xff8fb8, [-0.96, 1.08, 0.50], [0.075, 0.065, 0.03]); tag(G.cyl(0.24, 0.21, 0.16, 20), 0xffd257, [0, 1.34, 0], 1, 2); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; tag(G.cone(0.06, 0.16, 6), 0xffd257, [Math.sin(a) * 0.21, 1.48, Math.cos(a) * 0.21], 1, 2); } }
  const q = p.build(), n = g.attributes.position.count, m = q.attributes.position.count, out = new T.BufferGeometry();
  const join = (a, b, s) => { const r = new Float32Array((n + m) * s); r.set(a, 0); r.set(b, n * s); return new T.BufferAttribute(r, s); };
  const ex = new Float32Array(m); for (let i = 0; i < m; i++) ex[i] = q.attributes.aSurf.getZ(i);
  out.setAttribute('position', join(g.attributes.position.array, q.attributes.position.array, 3)); out.setAttribute('normal', join(g.attributes.normal.array, q.attributes.normal.array, 3));
  out.setAttribute('color', join(g.attributes.color.array, q.attributes.color.array, 3)); out.setAttribute('aEx', join(g.attributes.aEx.array, ex, 1));
  const gi = g.index.array, qi = q.index.array, I = new Uint32Array(gi.length + qi.length); I.set(gi); for (let i = 0; i < qi.length; i++) I[gi.length + i] = qi[i] + n; out.setIndex(new T.BufferAttribute(I, 1));
  return out;
}
export const GHOSTS = {
  boo:      { col: 0x2fe8b4, rim: 0x8affd8, css: '#7dffd6', scale: 0.92 },
  weaver:   { col: 0x4a7dff, rim: 0x9fd0ff, css: '#9fd0ff', scale: 0.95 },
  splitter: { col: 0xff4fa3, rim: 0xffa6d2, css: '#ff9fd0', scale: 1.05 },
  mini:     { col: 0xff6fb5, rim: 0xffc0e0, css: '#ffc0e0', scale: 0.55 },
  dasher:   { col: 0xff4526, rim: 0xffa050, css: '#ff9a5c', scale: 1.0 },
  gold:     { col: 0xffb51f, rim: 0xffef9a, css: '#ffe27a', scale: 0.95 },
};
const gGeo = {}, ghostPool = {};
export function makeGhost(kind) {
  const pool = ghostPool[kind] ||= []; if (pool.length) { const m = pool.pop(); m.visible = true; m.material.uniforms.uHit.value = 0; m.material.uniforms.uAlpha.value = 1; return m; }
  const def = GHOSTS[kind], gk = kind === 'mini' ? 'boo' : kind; gGeo[gk] ||= ghostGeo(gk);
  const mat = ghostMat(); mat.uniforms.uCol.value.set(def.col); mat.uniforms.uRim.value.set(def.rim); mat.uniforms.uPh.value = Math.random() * 6.28;
  Object.keys(U).forEach(k => { mat.uniforms[k] = U[k]; });
  const m = new T.Mesh(gGeo[gk], mat); m.scale.setScalar(def.scale); m.frustumCulled = false; m.userData.pool = pool; return m;
}

// ---------- Meowmallow, the giant marshmallow cat ----------
function puffMat() {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, envMapIntensity: 1.0 }), u = { uToast: { value: 0 }, uHit: { value: 0 }, uHaze: { value: 0 } };
  m.fog = false; m.userData.u = u;
  m.onBeforeCompile = sh => { patchBend(sh); Object.assign(sh.uniforms, u, { uFogColor: U.uFogColor });
    sh.vertexShader = 'attribute float aEx; varying float vE; varying vec3 vO;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vE=aEx; vO=position;');
    sh.fragmentShader = 'uniform float uToast,uHit,uHaze; uniform vec3 uFogColor; varying float vE; varying vec3 vO;\n' + NOISE + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        { float n=vn(vO*2.6)*.65+vn(vO*7.)*.35; diffuseColor.rgb*=.80; float t=smoothstep(1.0-uToast*1.15,1.35-uToast*1.15,n+.22)*(1.-step(.5,vE)*step(vE,1.5));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.29,.08),t*.92); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.22,.09,.04),smoothstep(.55,1.,t)*smoothstep(.62,.95,n)*uToast);
          // Blue sailor bib with a white stripe and an ink edge, drawn on the chest (aEx 2 = the body). It never toasts.
          if(vE>1.5){ vec2 q=vec2(abs(vO.x)-.36,abs(vO.y-1.75)-.24); float e=-min(vO.z>0.?length(max(q,0.))+min(max(q.x,q.y),0.)-.2:9.,1.86-vO.y),a=.004+fwidth(vO.y)*.8;
            vec3 b=mix(vec3(.03,.14,.70),vec3(.95),smoothstep(.075-a,.075+a,e)*smoothstep(.125+a,.125-a,e)); b=mix(vec3(.012,.008,.03),b,smoothstep(.024-a,.024+a,e)); diffuseColor.rgb=mix(diffuseColor.rgb,b,smoothstep(-a,a,e)); } }`)
      .replace('#include <opaque_fragment>', `{ float rim=pow(1.-saturate(dot(normal,normalize(vViewPosition))),2.4); outgoingLight+=diffuseColor.rgb*(rim*vec3(.8,.85,1.3)*.9+vec3(.10,.07,.11)); outgoingLight+=vec3(1.5,.8,.4)*uHit*(.12+rim); float nl=dot(normalize(normal),normalize(vec3(-.40,.72,.58))); outgoingLight=mix(outgoingLight,diffuseColor.rgb*mix(vec3(.52,.48,.70),vec3(.96),smoothstep(-.16,.12,nl+.08)),.34*(1.-uHit)); outgoingLight=mix(outgoingLight,uFogColor*1.5,uHaze); }
        #include <opaque_fragment>`); };
  return m;
}
export function buildMeow() {
  const W = [1, 0.985, 0.955], PK = rgb(0xffa3c0), root = new T.Group(), mat = puffMat(), P = { root, u: mat.userData.u }, ink = makeInk(0.017, { fog: false }), inkOf = g => { const o = new T.Mesh(g, ink); o.frustumCulled = false; return o; };
  const mesh = (f, lo, hi, h, paint) => { const m = new T.Mesh(sculpt(f, lo, hi, h, paint || ((x, y, z, o) => mixc(o, W, 1))), mat); m.frustumCulled = false; m.castShadow = true; m.add(inkOf(m.geometry)); return m; };
  P.body = new T.Group(); root.add(P.body);
  P.body.add(mesh((x, y, z) => { let d = S.ell(x, y - 0.62, z, 1.0, 0.58, 0.88); d = S.un(d, S.ell(x, y - 1.22, z, 1.06, 0.50, 0.92), 0.07); d = S.un(d, S.ell(x, y - 1.76, z, 0.90, 0.42, 0.78), 0.07); return d; }, [-1.3, -0.1, -1.1], [1.3, 2.35, 1.1], 0.085,
    (x, y, z, o) => { mixc(o, W, 1); mixc(o, [1, 0.88, 0.9], 0.7 * smooth(0.6, 0.35, Math.hypot(x, (y - 1.05) * 0.8)) * smooth(0.3, 0.6, z)); o[3] = 2; }));
  P.legs = [-1, 1].map(s => { const g = new T.Group(); g.position.set(s * 0.52, 0.42, 0.1); g.add(mesh((x, y, z) => { let d = S.sph(x, y, z, 0.40); d = S.un(d, S.ell(x, y + 0.26, z - 0.22, 0.40, 0.25, 0.46), 0.07); [-0.18, 0, 0.18].forEach(t => { d = S.un(d, S.sph(x - t, y + 0.28, z - 0.62, 0.13), 0.05); }); return d; }, [-0.6, -0.65, -0.6], [0.6, 0.6, 0.95], 0.075)); P.body.add(g); return g; });
  P.arms = [-1, 1].map(s => { const g = new T.Group(); g.position.set(s * 0.86, 1.78, 0.05); g.add(mesh((x, y, z) => { let d = S.sph(x, y, z, 0.33); d = S.un(d, S.sph(x - s * 0.16, y + 0.36, z - 0.10, 0.31), 0.06); d = S.un(d, S.sph(x - s * 0.22, y + 0.74, z - 0.24, 0.37), 0.06); return d; }, [-0.75, -1.25, -0.5], [0.75, 0.45, 0.75], 0.075));
    const b = new Parts().add(G.ball(14, 10), 0xff8fb4, { at: [s * 0.22, -0.80, 0.59], sc: [0.15, 0.12, 0.05] }); [-1, 0, 1].forEach(k => b.add(G.ball(10, 8), 0xff8fb4, { at: [s * 0.22 + k * 0.14, -0.62 - Math.abs(k) * 0.03, 0.585], sc: [0.06, 0.07, 0.04] })); const bm = new T.Mesh(b.build(), TOY_NOFOG); bm.frustumCulled = false; g.add(bm); P.body.add(g); return g; });
  P.tail = new T.Group(); P.tail.position.set(0, 0.8, -0.75); P.tail.add(mesh((x, y, z) => { let d = 9; [[0, 0, 0, 0.26], [0.18, 0.28, -0.28, 0.25], [0.42, 0.66, -0.38, 0.24], [0.62, 1.08, -0.34, 0.23], [0.66, 1.48, -0.2, 0.22], [0.48, 1.8, -0.1, 0.21], [0.2, 1.88, -0.08, 0.18]].forEach(([a, b, c, r]) => { d = d === 9 ? S.sph(x - a, y - b, z - c, r) : S.un(d, S.sph(x - a, y - b, z - c, r), 0.07); }); return d; }, [-0.4, -0.4, -0.75], [1.05, 2.2, 0.4], 0.08)); P.body.add(P.tail);
  const h = P.head = new T.Group(); h.position.set(0, 2.55, 0.08); P.body.add(h);
  h.add(mesh((x, y, z) => { const ax = Math.abs(x); let d = S.ell(x, y, z, 0.88, 0.68, 0.74); d = S.un(d, S.sph(ax - 0.42, y + 0.20, z - 0.22, 0.44), 0.14); d = S.un(d, S.sph(ax - 0.15, y + 0.19, z - 0.66, 0.185), 0.05); d = S.un(d, S.cap(ax, y, z * 1.3, 0.48, 0.42, 0, 0.68, 0.92, 0, 0.27, 0.07), 0.07); return d; }, [-1.1, -0.85, -0.95], [1.1, 1.2, 1.05], 0.072,
    (x, y, z, o) => { const ax = Math.abs(x); mixc(o, W, 1); const t = (y - 0.45) / 0.5; mixc(o, PK, smooth(0.02, -0.03, Math.abs(ax - (0.49 + 0.19 * t)) - 0.15 * (1 - t)) * smooth(0.08, 0.15, z) * smooth(0.4, 0.5, y)); mixc(o, PK, 0.6 * smooth(0.2, 0.05, Math.hypot(ax - 0.62, y + 0.14, z - 0.5))); }));
  const f = new Parts();
  P.eyes = [-1, 1].map(s => { const g = new T.Group(); g.position.set(s * 0.36, 0.10, 0.635); g.rotation.y = s * 0.35; const e = new Parts().add(G.ball(24, 16), 0xb6f23a, { sc: [0.20, 0.215, 0.09], rough: 0.08, glow: 0.75 }).add(G.ball(16, 12), 0x12081c, { at: [0, 0, 0.05], sc: [0.065, 0.185, 0.058], rough: 0.05 }).add(G.ball(10, 8), 0xffffff, { at: [0.06, 0.08, 0.095], sc: [0.045, 0.05, 0.02], glow: 1.2 }).add(G.ball(16, 12), 0xfffaf0, { at: [0, 0.13, 0.0], sc: [0.23, 0.12, 0.13], rot: [0, 0, s * 0.38], rough: 0.7 }); const m = new T.Mesh(e.build(), TOY_NOFOG); m.frustumCulled = false; g.add(m); h.add(g); return g; });
  f.add(G.ball(14, 10), 0xff6f9c, { at: [0, -0.07, 0.86], sc: [0.085, 0.06, 0.05], rough: 0.25 });
  [-1, 1].forEach(s => { f.add(G.tor(0.1, 0.02, Math.PI, 14, 6), 0x4a2030, { at: [s * 0.1, -0.24, 0.83], rot: [0.15, 0, Math.PI] }); [-1, 0, 1].forEach(k => f.add(G.cap(0.014, 0.62, 6), 0x5b4050, { at: [s * 0.98, -0.18 + k * 0.1, 0.52], rot: [0, s * 0.30, Math.PI / 2 + s * k * 0.18] })); });
  // Blue sailor hat (owner, 2026-12-27): turned-up brim with a white edge, a puffy top and a paw badge
  const BLUE = 0x2f6be0, hat = new Parts().add(G.cyl(0.50, 0.42, 0.26, 28), BLUE, { at: [0, 0.10, 0], rough: 0.7 }).add(G.tor(0.495, 0.03, 6.283, 32, 8), 0xffffff, { at: [0, 0.23, 0], rot: [Math.PI / 2, 0, 0], rough: 0.7 }).add(G.ball(24, 14), BLUE, { at: [0, 0.22, 0], sc: [0.44, 0.24, 0.44], rough: 0.7 }).add(G.ball(10, 8), 0xffffff, { at: [0, 0.46, 0], sc: 0.055 });
  const hatInk = inkOf(hat.build());
  [[0, 0.055, 0.07, 0.055], [-0.085, 0.125, 0.028, 0.034], [-0.03, 0.155, 0.028, 0.036], [0.03, 0.155, 0.028, 0.036], [0.085, 0.125, 0.028, 0.034]].forEach(([x, y, p, q]) => hat.add(G.ball(10, 7), 0xffffff, { at: [x, y, 0.425 + y * 0.3 - x * x * 1.1], sc: [p, q, 0.025] }));
  const hm = new T.Mesh(hat.build(), TOY_NOFOG); hm.frustumCulled = false; hm.position.set(0.02, 0.60, 0.04); hm.rotation.set(-0.06, 0, -0.10); h.add(hm); hm.add(hatInk);
  const fm = new T.Mesh(f.build(), TOY_NOFOG); fm.frustumCulled = false; h.add(fm);
  const c = new Parts().add(G.tor(0.72, 0.09), 0xff3b5c, { at: [0, 2.08, 0.04], rot: [Math.PI / 2, 0, 0], sc: [1, 0.88, 1], rough: 0.5 }).add(G.ball(), 0xffc93c, { at: [0, 1.96, 0.76], sc: 0.17, metal: 0.9, rough: 0.2, glow: 0.25 }).add(G.box(0.18, 0.03, 0.05, 0.01), 0x3a2410, { at: [0, 1.93, 0.92] }); const cm = new T.Mesh(c.build(), TOY_NOFOG); cm.frustumCulled = false; P.body.add(cm);
  // Something new to wear each round: a lucky gold coin, then star sunglasses
  const coin = new Parts().add(G.cyl(0.42, 0.42, 0.08, 24), 0xffc93c, { at: [0, 1.50, 0.98], rot: [Math.PI / 2 - 0.12, 0, 0], sc: [0.8, 1, 1.2], metal: 0.7, rough: 0.25, glow: 0.3 }); [[0, -0.05, 0.13], [-0.15, 0.10, 0.06], [-0.05, 0.17, 0.06], [0.05, 0.17, 0.06], [0.15, 0.10, 0.06]].forEach(([x, y, q]) => coin.add(G.ball(10, 7), 0xb03a14, { at: [x, 1.48 + y, 1.03 - y * 0.12], sc: [q, q * 0.9, 0.03] }));
  const STAR = Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5 + Math.PI / 2, q = i % 2 ? 0.20 : 0.36; return [Math.cos(a) * q, Math.sin(a) * q]; }), shades = new Parts().add(G.box(0.3, 0.06, 0.05, 0.02), 0xff4fa8, { at: [0, 0.14, 0.86], glow: 0.4 });
  [-1, 1].forEach(q => shades.add(G.extr('starf', STAR, 0.05, 0.05), 0xff4fa8, { at: [q * 0.38, 0.11, 0.80], rot: [0, q * 0.28, 0], glow: 0.4 }).add(G.extr('starl', STAR, 0.05, 0), 0x1a1038, { at: [q * 0.386, 0.11, 0.85], rot: [0, q * 0.28, 0], sc: 0.86, rough: 0.05, metal: 0.3 }).add(G.box(0.07, 0.03, 0.03, 0.01), 0xffffff, { at: [q * 0.386 + 0.09, 0.22, 0.89], rot: [0, 0, 0.7], glow: 1.5 }).add(G.box(0.05, 0.06, 0.6, 0.02), 0xff4fa8, { at: [q * 0.76, 0.14, 0.48], rot: [0, q * 0.2, 0], glow: 0.4 }));
  const extra = [[coin, P.body], [shades, h]].map(([q, to]) => { const m = new T.Mesh(q.build(), TOY_NOFOG); m.frustumCulled = false; m.visible = false; to.add(m); return m; });
  P.wear = n => extra.forEach((m, i) => { m.visible = i === n - 1; });
  [mat, ink, TOY_NOFOG].forEach(q => { q.defines = { ...q.defines, USE_SUCK: '' }; });   // everything on the cat can be pulled into the trap
  P.shadow = on => root.traverse(q => { if (q.material === mat) q.castShadow = on; });
  P.haze = v => { P.u.uHaze.value = v; ink.color.set(INK).lerp(U.uFogColor.value, Math.min(1, v * 1.5)); };
  // walk: 0 standing .. 1 full stride. ph: place in the stride (whole numbers are left footfalls). Feet stay planted while they carry weight.
  P.stride = 0.36; P.duty = 0.62;
  P.animate = (t, { mood = 'idle', slam = 0, dir = 0, walk = 0, ph = 0 }) => {
    const TAU = Math.PI * 2, d = P.duty, k = walk, br = Math.sin(t * 1.5), ko = mood === 'ko', sway = Math.cos(TAU * (ph - d / 2)), yaw = Math.cos(TAU * ph) * 0.15 * k, pu = Math.cos(2 * TAU * (ph - d / 2) - 0.5);
    const by = ko ? Math.abs(Math.sin(t * 9)) * 0.1 : (Math.cos(2 * TAU * (ph - d / 2)) * 0.045 - 0.03) * k + br * 0.008 * (1 - k), bx = -sway * 0.15 * k;
    P.body.position.set(bx, by, 0); P.body.rotation.set(0.05 * k, yaw, sway * 0.075 * k + Math.sin(t * 0.8) * 0.012 * (1 - k)); P.body.scale.set(1 - pu * 0.014 * k - br * 0.006, 1 + pu * 0.02 * k + br * 0.010, 1 - pu * 0.012 * k);
    P.legs.forEach((l, i) => { const s = i ? 1 : -1, p = (((ph + i * 0.5) % 1) + 1) % 1; let z, y = 0, r;
      if (p < d) { const u = p / d; z = P.stride * (1 - 2 * u); r = 0.55 * smooth(0.72, 1, u) - 0.22 * smooth(0.12, 0, u); y = 0.10 * smooth(0.72, 1, u); }
      else { const v = (p - d) / (1 - d), e = v * v * (3 - 2 * v); z = P.stride * (2 * e - 1); y = 0.10 * (1 - e) + Math.sin(Math.PI * v) * 0.24; r = 0.55 * (1 - v) * (1 - v) - 0.22 * v * v; }
      l.position.set(s * 0.52 - bx * 0.8, 0.42 - by + y * k, 0.1 + z * k); l.rotation.set(r * k - 0.05 * k, -yaw, -P.body.rotation.z); });
    P.arms.forEach((a, i) => { const s = i ? 1 : -1, sw = Math.cos(TAU * (ph + i * 0.5) - 0.45); a.rotation.set(-0.12 - slam * 2.5 + sw * 0.55 * k + br * 0.04 * (1 - k), 0, s * (0.12 + slam * 0.25 + 0.05 * k + 0.03 * Math.sin(t * 1.5 + 1))); });
    P.tail.rotation.set(0, Math.sin(TAU * ph - 1.2) * 0.22 * k, Math.sin(t * 1.3) * 0.16 * (1 - k * 0.5) + Math.sin(TAU * ph - 0.9) * 0.20 * k);
    h.position.y = 2.55 - pu * 0.02 * k; h.rotation.set(-0.03 * k + Math.sin(2 * TAU * ph - 0.6) * 0.03 * k + Math.sin(t * 1.1) * 0.03 * (1 - k), dir * 0.5 - yaw * 0.9, -sway * 0.055 * k + Math.sin(t * 0.9) * 0.05 * (1 - k));
    const bl = (t % 3.7) < 0.12 ? 0.15 : 1; P.eyes.forEach(e => { e.scale.y = ko ? 0.15 : bl; });
    if (mood === 'suck') {   // paws up, legs kicking, eyes wide
      P.arms.forEach((a, i) => { const s = i ? 1 : -1; a.rotation.set(-2.5 + Math.sin(t * 17 + i * 2) * 0.4, 0, s * (0.7 + Math.sin(t * 13 + i) * 0.3)); }); P.legs.forEach((l, i) => { l.rotation.x = Math.sin(t * 19 + i * 3) * 0.6; }); P.eyes.forEach(e => e.scale.setScalar(1.22)); h.rotation.z = Math.sin(t * 14) * 0.14;
    } else P.eyes.forEach(e => { e.scale.x = e.scale.z = 1; });
  };
  return P;
}


// ---------- Ghost trap: striped doors, a bone for a handle, and a light that turns green when it is full ----------
export function buildTrap() {
  const root = new T.Group(), inner = new T.Group(), P = { root }; root.add(inner); root.visible = false;
  const solid = (g, w = 0.02) => { const m = new T.Mesh(g, TOY), o = new T.Mesh(g, inkMaterial(w)); m.castShadow = true; m.frustumCulled = o.frustumCulled = false; m.add(o); return m; };
  const D = 0x2b3050, b = new Parts().add(G.box(1.5, 0.42, 2.3, 0.1, 3), D, { at: [0, 0.37, 0], rough: 0.4, metal: 0.35 });
  [-1, 1].forEach(s => { b.add(G.box(0.12, 0.2, 2.1, 0.04), 0x59628c, { at: [s * 0.72, 0.56, 0], rough: 0.3, metal: 0.6 }); [-0.75, 0.75].forEach(z => b.add(G.cyl(0.24, 0.24, 0.16, 20), 0x12131c, { at: [s * 0.78, 0.24, z], rot: [0, 0, Math.PI / 2], rough: 0.8 }).add(G.cyl(0.11, 0.11, 0.18, 14), 0xffc93c, { at: [s * 0.78, 0.24, z], rot: [0, 0, Math.PI / 2], metal: 0.7, rough: 0.25 })); });
  b.add(G.box(1.5, 0.3, 0.5, 0.08, 3), D, { at: [0, 0.62, 1.05], rough: 0.4, metal: 0.35 }).add(props.bone(), 0xffcf5e, { at: [0, 0.95, 1.1], sc: 1.5, metal: 0.5, rough: 0.25, glow: 0.3 });
  [-0.4, 0.4].forEach(x => b.add(G.cone(0.2, 0.36, 4), 0x59628c, { at: [x, 0.72, -1.05], rot: [0, Math.PI / 4, 0], rough: 0.4 }).add(G.cone(0.11, 0.2, 4), 0xff8fb4, { at: [x, 0.7, -0.96], rot: [0.1, Math.PI / 4, 0], glow: 0.4 }));   // cat ears
  inner.add(solid(b.build()));
  P.doors = [-1, 1].map(s => { const g = new T.Group(), d = new Parts().add(G.box(0.66, 0.08, 1.62, 0.03), 0xffc21f, { at: [-s * 0.33, 0, 0], rough: 0.35 }); for (let i = 0; i < 4; i++) d.add(G.extr('trapstripe', [[-0.31, -0.17], [0.31, 0.03], [0.31, 0.19], [-0.31, -0.01]], 0.09, 0), 0x14161f, { at: [-s * 0.33, 0, -0.6 + i * 0.4], rot: [-Math.PI / 2, 0, 0], rough: 0.4 }); g.add(solid(d.build(), 0.016)); g.position.set(s * 0.67, 0.64, -0.03); inner.add(g); return g; });
  P.glow = new T.Mesh(new T.PlaneGeometry(1.24, 1.6), new T.MeshBasicMaterial({ color: 0xffffff })); P.glow.rotation.x = -Math.PI / 2; P.glow.position.set(0, 0.6, -0.03); inner.add(P.glow);
  P.bulbs = [-0.52, 0.52].map(x => { const m = new T.Mesh(G.ball(14, 10), new T.MeshBasicMaterial()); m.scale.setScalar(0.12); m.position.set(x, 0.82, 1.12); inner.add(m); return m; });
  // open: doors 0 to 1. shake: rattling. full: green light instead of red
  P.animate = (t, { open = 0, shake = 0, full = false }) => { P.doors.forEach((d, i) => { d.rotation.z = (i ? -1 : 1) * open * 2.05; }); P.glow.visible = open > 0.02; P.glow.material.color.setRGB(1.6, 3.4, 3).multiplyScalar(0.85 + 0.15 * Math.sin(t * 40)); const on = Math.sin(t * (full ? 9 : 22)) > -0.2 ? 1 : 0.15; P.bulbs.forEach(b => (full ? b.material.color.setRGB(0.2 * on, 2.6 * on, 0.7 * on) : b.material.color.setRGB(3 * on, 0.25 * on, 0.2 * on))); inner.rotation.set(Math.sin(t * 37) * 0.07 * shake, Math.sin(t * 29) * 0.09 * shake, Math.sin(t * 43) * 0.11 * shake); inner.position.y = Math.abs(Math.sin(t * 15)) * 0.26 * shake; };
  return P;
}

// ---------- Street obstacles ----------
const once = {}; const mk = (k, f) => once[k] ||= f();
export const props = {
  cab: () => mk('cab', () => { const p = new Parts(), Y = 0xffb70f, K = 0x14161f, seg = [1.0, 0.28];
    p.add(G.box(1.86, 0.62, 4.1, 0.22, 4), Y, { at: [0, 0.66, 0], rough: 0.22 }).add(G.box(1.62, 0.62, 2.15, 0.26, 4), 0x182036, { at: [0, 1.20, -0.12], rough: 0.06, metal: 0.4 }).add(G.box(1.5, 0.13, 1.7, 0.06, 3), Y, { at: [0, 1.50, -0.12], rough: 0.22 });
    [[-0.98, 0.78], [-0.98, -1.0], [0.98, 0.78], [0.98, -1.0]].forEach(([, z], i) => p.add(G.box(0.07, 0.56, 0.1, 0.02), Y, { at: [(i < 2 ? -1 : 1) * 0.78, 1.2, z * 1.0 - 0.0], rough: 0.25 }));
    p.add(G.box(1.9, 0.16, 4.16, 0.07), K, { at: [0, 0.42, 0], rough: 0.5 });
    for (let i = -5; i <= 5; i++) for (const s of [-1, 1]) p.add(G.box(0.02, 0.11, 0.17, 0.004, 1), (i & 1) ? K : 0xffffff, { at: [s * 0.935, 0.72, i * 0.17], rough: 0.4 });
    [[-1, 1.28], [1, 1.28], [-1, -1.3], [1, -1.3]].forEach(([s, z]) => p.add(G.cyl(0.37, 0.37, 0.24, 24), 0x0c0d12, { at: [s * 0.84, 0.37, z], rot: [0, 0, Math.PI / 2], rough: 0.85 }).add(G.cyl(0.2, 0.2, 0.26, 16), 0xc9d0dd, { at: [s * 0.84, 0.37, z], rot: [0, 0, Math.PI / 2], metal: 0.9, rough: 0.2 }));
    // front (faces the player): headlights and a silly grin
    [-0.62, 0.62].forEach(x => p.add(G.cyl(0.19, 0.19, 0.08, 20), 0xfff3cf, { at: [x, 0.76, 2.04], rot: [Math.PI / 2, 0, 0], glow: 3.2 }).add(G.tor(0.2, 0.03), 0xdfe5f0, { at: [x, 0.76, 2.07], metal: 0.9, rough: 0.15 }).add(G.box(0.3, 0.12, 0.05, 0.02), 0xff2a2a, { at: [x, 0.76, -2.05], glow: 2 }));
    p.add(G.box(0.72, 0.2, 0.06, 0.08), K, { at: [0, 0.70, 2.05], rough: 0.4 }); [-0.24, -0.08, 0.08, 0.24].forEach(x => p.add(G.box(0.12, 0.09, 0.05, 0.02), 0xf2f5fb, { at: [x, 0.73, 2.075], metal: 0.5, rough: 0.2 }));
    p.add(G.box(1.8, 0.14, 0.16, 0.06), 0xcfd6e4, { at: [0, 0.44, 2.06], metal: 0.9, rough: 0.18 }).add(G.box(0.72, 0.26, 0.3, 0.07), 0xffd98a, { at: [0, 1.70, 0], glow: 0.9 }).add(G.box(0.4, 0.09, 0.31, 0.02), K, { at: [0, 1.70, 0] });
    return p.build(); }),
  cone: () => mk('cone', () => new Parts().add(G.box(0.86, 0.09, 0.86, 0.04), 0x23252e, { at: [0, 0.045, 0], rough: 0.7 }).add(G.cyl(0.08, 0.33, 0.95, 24), 0xff5a14, { at: [0, 0.55, 0], rough: 0.35, glow: 0.18 }).add(G.cyl(0.215, 0.27, 0.17, 24), 0xffffff, { at: [0, 0.43, 0], glow: 0.55 }).add(G.cyl(0.135, 0.185, 0.14, 24), 0xffffff, { at: [0, 0.70, 0], glow: 0.55 }).add(G.ball(10, 8), 0xff5a14, { at: [0, 1.02, 0], sc: 0.085 }).build()),
  fence: () => mk('fence', () => { const p = new Parts(); [0.42, 0.86].forEach((y, r) => { p.add(G.box(2.05, 0.27, 0.09, 0.03), 0xf4f6fb, { at: [0, y, 0], rough: 0.45, glow: 0.12 }); for (let i = 0; i < 5; i++) p.add(G.extr('stripe', [[-0.14, -0.125], [0.04, -0.125], [0.14, 0.125], [-0.04, 0.125]], 0.1, 0), r ? 0x1f63ff : 0xff3a24, { at: [-0.8 + i * 0.4, y, 0], glow: 0.35 }); });
    [-0.82, 0.82].forEach(x => p.add(G.box(0.09, 1.04, 0.09, 0.02), 0x5b6480, { at: [x, 0.52, -0.09], metal: 0.6, rough: 0.35 }).add(G.box(0.1, 0.07, 0.7, 0.02), 0x5b6480, { at: [x, 0.04, 0], metal: 0.6, rough: 0.35 }).add(G.ball(14, 10), 0xffb01f, { at: [x, 1.13, 0], sc: 0.11, glow: 4 })); return p.build(); }),
  pad: () => mk('pad', () => { const p = new Parts().add(G.cyl(0.98, 1.05, 0.09, 36), 0x2a3150, { at: [0, 0.045, 0], metal: 0.8, rough: 0.35 }).add(G.tor(0.86, 0.07, 6.2832, 36, 10), 0x5effdc, { at: [0, 0.10, 0], rot: [Math.PI / 2, 0, 0], glow: 3.5 }); [0, 1].forEach(i => p.add(G.extr('chev', [[-0.5, -0.12], [0, 0.34], [0.5, -0.12], [0.5, -0.36], [0, 0.10], [-0.5, -0.36]], 0.05, 0), 0xffe27a, { at: [0, 0.12, 0.18 - i * 0.42], rot: [-Math.PI / 2, 0, 0], sc: 0.8, glow: 3 })); return p.build(); }),
  bone: () => mk('bone', () => { const g = sculpt((x, y, z) => { let d = S.cap(x, y, z, -0.24, 0, 0, 0.24, 0, 0, 0.085); d = S.un(d, S.sph(Math.abs(x) - 0.27, Math.abs(y) - 0.10, z, 0.125), 0.05); return d; }, [-0.5, -0.32, -0.2], [0.5, 0.32, 0.2], 0.045); return new Parts().add(g, 0xffcf5e, { metal: 0.55, rough: 0.22, glow: 0.42 }).build(); }),
  heart: () => mk('heart', () => new Parts().add(sculpt((x, y, z) => S.un(S.cap(Math.abs(x), y, z, 0, -0.32, 0, 0.21, 0.12, 0, 0.09, 0.235), 9, 0.02), [-0.6, -0.55, -0.35], [0.6, 0.5, 0.35], 0.055), 0xff3560, { rough: 0.15, glow: 0.9 }).build()),
  mallow: () => mk('mallow', () => new Parts().add(G.box(1.35, 1.15, 1.35, 0.42, 5), 0xffe9c8, { rough: 0.65, glow: 0.25 }).add(G.box(0.42, 1.19, 1.39, 0.18, 4), 0xe07a24, { at: [-0.5, 0, 0], rough: 0.7, glow: 0.35 }).add(G.box(0.42, 1.19, 1.39, 0.18, 4), 0xe07a24, { at: [0.5, 0, 0], rough: 0.7, glow: 0.35 }).add(G.ball(14, 10), 0x2a1238, { at: [-0.22, 0.12, 0.6], sc: [0.07, 0.11, 0.05] }).add(G.ball(14, 10), 0x2a1238, { at: [0.22, 0.12, 0.6], sc: [0.07, 0.11, 0.05] }).add(G.ball(10, 8), 0xff9ab8, { at: [-0.38, -0.05, 0.57], sc: [0.09, 0.05, 0.05] }).add(G.ball(10, 8), 0xff9ab8, { at: [0.38, -0.05, 0.57], sc: [0.09, 0.05, 0.05] }).build()),
  // Round 2: a runaway dumpling scooter
  scooter: () => mk('scooter', () => { const p = new Parts(), C = 0x1fb8a0, K = 0x14161f; [-0.72, 0.72].forEach(z => p.add(G.tor(0.24, 0.1, 6.283, 20, 8), K, { at: [0, 0.32, z], rot: [0, Math.PI / 2, 0], rough: 0.85 }).add(G.cyl(0.13, 0.13, 0.16, 12), 0xc9d0dd, { at: [0, 0.32, z], rot: [0, 0, Math.PI / 2], metal: 0.9, rough: 0.2 }));
    p.add(G.box(0.56, 0.16, 1.1, 0.07), C, { at: [0, 0.40, 0], rough: 0.25 }).add(G.box(0.66, 0.46, 0.8, 0.16, 3), C, { at: [0, 0.62, -0.5], rough: 0.25 }).add(G.box(0.62, 0.66, 0.16, 0.08, 3), C, { at: [0, 0.70, 0.56], rot: [-0.2, 0, 0], rough: 0.25 }).add(G.box(0.36, 0.13, 0.52, 0.05), C, { at: [0, 0.60, 0.80], rot: [0.2, 0, 0], rough: 0.25 });
    p.add(G.cyl(0.05, 0.05, 0.84, 8), 0xc9d0dd, { at: [0, 1.04, 0.5], rot: [0, 0, Math.PI / 2], metal: 0.8, rough: 0.25 }); [-1, 1].forEach(q => p.add(G.cap(0.065, 0.12, 8), K, { at: [q * 0.42, 1.04, 0.5], rot: [0, 0, Math.PI / 2] }).add(G.ball(10, 8), 0xffa02a, { at: [q * 0.27, 0.78, 0.68], sc: 0.07, glow: 3 }));
    p.add(G.ball(16, 10), 0xfff3cf, { at: [0, 0.98, 0.64], sc: [0.19, 0.19, 0.1], glow: 4 }).add(G.tor(0.19, 0.035, 6.283, 18, 6), 0xdfe5f0, { at: [0, 0.98, 0.66], metal: 0.9, rough: 0.15 });
    for (let i = 0; i < 3; i++) p.add(G.cyl(0.42, 0.42, 0.2, 18), i % 2 ? 0xe6b872 : 0xcf9a52, { at: [0, 0.96 + i * 0.21, -0.55], rough: 0.8, glow: 0.12 }); p.add(G.cyl(0.36, 0.42, 0.1, 18), 0xe6b872, { at: [0, 1.53, -0.55], glow: 0.12 }).add(G.ball(8, 6), 0xff3a2e, { at: [0, 1.62, -0.55], sc: 0.08, glow: 0.8 }); return p.build(); }),
  // Round 3: a bumper car sliding from lane to lane
  bumper: () => mk('bumper', () => { const p = new Parts(), C = 0x9a4aff; p.add(G.box(1.72, 0.3, 1.9, 0.15, 3), 0x15131f, { at: [0, 0.27, 0], rough: 0.8 }).add(G.box(1.5, 0.5, 1.66, 0.22, 4), C, { at: [0, 0.56, 0], rough: 0.2, glow: 0.1 }).add(G.box(0.96, 0.14, 0.74, 0.06), 0x1b1030, { at: [0, 0.80, -0.2] }).add(G.box(0.98, 0.42, 0.2, 0.09, 3), 0xff5ac8, { at: [0, 0.92, -0.64], rough: 0.4, glow: 0.2 });
    [-1, 1].forEach(q => p.add(G.cone(0.15, 0.26, 4), 0xff5ac8, { at: [q * 0.32, 1.22, -0.64], rot: [0, Math.PI / 4, 0], glow: 0.2 }).add(G.cyl(0.17, 0.17, 0.08, 18), 0xfff3cf, { at: [q * 0.5, 0.62, 0.84], rot: [Math.PI / 2, 0, 0], glow: 3.2 }).add(G.box(0.03, 0.12, 1.3, 0.01, 1), 0xffd23a, { at: [q * 0.76, 0.6, 0], glow: 1.4 }));
    for (let i = 0; i < 8; i++) p.add(G.ball(6, 4), [0xffd23a, 0x4ad8ff][i % 2], { at: [(i - 3.5) * 0.2, 0.28, 0.97], sc: 0.06, glow: 4 }); p.add(G.tor(0.2, 0.035, 6.283, 16, 6), 0xf4f0ff, { at: [0, 1.0, 0.16], rot: [-0.9, 0, 0] }).add(G.extr('bstar', Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5 + Math.PI / 2, q = i % 2 ? 0.09 : 0.21; return [Math.cos(a) * q, Math.sin(a) * q]; }), 0.05, 0), 0xffd23a, { at: [0, 0.60, 0.84], glow: 0.9 }); return p.build(); }),
  // Round 3 parks ice cream vans where the taxis were. Same size, same rules.
  van: () => mk('van', () => { const p = new Parts(), W = 0xfff4ec, P = 0xff86b8, K = 0x14161f; p.add(G.box(1.86, 1.24, 4.0, 0.2, 4), W, { at: [0, 1.0, 0], rough: 0.25 }).add(G.box(1.89, 0.42, 4.05, 0.12, 3), P, { at: [0, 0.60, 0], rough: 0.25 }).add(G.box(1.5, 0.52, 0.1, 0.05), 0x182036, { at: [0, 1.22, 1.99], rough: 0.06, metal: 0.4 }).add(G.box(1.9, 0.16, 4.1, 0.07), K, { at: [0, 0.40, 0], rough: 0.5 });
    [[-1, 1.28], [1, 1.28], [-1, -1.3], [1, -1.3]].forEach(([q, z]) => p.add(G.cyl(0.37, 0.37, 0.24, 20), 0x0c0d12, { at: [q * 0.84, 0.37, z], rot: [0, 0, Math.PI / 2], rough: 0.85 }).add(G.cyl(0.2, 0.2, 0.26, 14), P, { at: [q * 0.84, 0.37, z], rot: [0, 0, Math.PI / 2], rough: 0.3 }));
    [-0.62, 0.62].forEach(x => p.add(G.cyl(0.17, 0.17, 0.08, 18), 0xfff3cf, { at: [x, 0.66, 2.02], rot: [Math.PI / 2, 0, 0], glow: 3.2 }).add(G.box(0.3, 0.12, 0.05, 0.02), 0xff2a2a, { at: [x, 0.66, -2.03], glow: 2 }));
    for (let i = 0; i < 6; i++) p.add(G.box(0.34, 0.07, 0.36, 0.02), i % 2 ? W : P, { at: [-0.85 + i * 0.34, 1.62, 2.02], rot: [0.35, 0, 0], glow: 0.2 });
    p.add(G.cone(0.34, 0.8, 14), 0xe0a050, { at: [0, 1.98, 0.5], rot: [Math.PI, 0, 0], rough: 0.7, glow: 0.1 }).add(G.ball(14, 10), 0xff9ac8, { at: [0, 2.44, 0.5], sc: 0.4, glow: 0.2 }).add(G.ball(12, 9), 0xfff6e2, { at: [0, 2.80, 0.5], sc: 0.3, glow: 0.2 }).add(G.ball(8, 6), 0xff2a44, { at: [0, 3.12, 0.5], sc: 0.11, glow: 0.8 }); return p.build(); }),
  // Round 3: the wave the giant cat makes when it lands
  wave: () => mk('wave', () => { const p = new Parts(), curl = [[-0.62, 0], [0.55, 0], [0.42, 0.22], [0.34, 0.44], [0.50, 0.62], [0.30, 0.70], [0.02, 0.62], [-0.25, 0.36]]; p.add(G.extr('curl', curl, 2.32, 0.03), 0x2ab4e8, { rot: [0, -Math.PI / 2, 0], rough: 0.2, glow: 0.5 }); for (let i = 0; i < 6; i++) p.add(G.ball(8, 6), 0xf2fdff, { at: [(i - 2.5) * 0.4, 0.66 + (i % 2) * 0.05, 0.38], sc: 0.17, glow: 0.9 }); return p.build(); }),
};
const INKED = { scooter: 0.018, bumper: 0.020, van: 0.020, wave: 0.020, cab: 0.020, cone: 0.016, fence: 0.016, mallow: 0.030, heart: 0.018 };
export function makeProp(name) { const m = new T.Mesh(props[name](), TOY), w = INKED[name]; m.castShadow = true; m.frustumCulled = false; if (w) { const o = new T.Mesh(m.geometry, inkMaterial(w)); o.frustumCulled = false; m.add(o); } return m; }
