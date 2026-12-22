// Ghostbarker, the ghosts, Meowmallow, treats and street obstacles.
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
    sh.vertexShader = 'attribute vec3 aSurf; varying vec3 vSurf;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vSurf=aSurf;');
    sh.fragmentShader = 'varying vec3 vSurf;\n' + sh.fragmentShader
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vSurf.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vSurf.y;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vColor.rgb*vSurf.z;');
  };
  m.customProgramCacheKey = () => 'toy' + !!range;
  return m;
}
export const TOY = toyMaterial();
// Same surface with chipped paint, rust and oil
const WORN = toyMaterial(); { const base = WORN.onBeforeCompile; WORN.onBeforeCompile = sh => { base(sh); sh.vertexShader = 'varying vec3 vW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW=position;');
  sh.fragmentShader = 'varying vec3 vW;\n' + NOISE + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
    { float k=1.-step(.2,vSurf.z), oil=smoothstep(.45,.8,vn(vW*5.)*.6+vn(vW*17.)*.4), chip=smoothstep(.72,.80,vn(vW*19.+5.)*.6+vn(vW*47.)*.4), rust=smoothstep(.58,.82,vn(vW*7.+30.)*.7+vn(vW*31.)*.3); vec3 q=diffuseColor.rgb; q*=1.-.45*oil; q=mix(q,vec3(.27,.10,.035),rust*.60); q=mix(q,vec3(.55,.56,.60),chip*.65); diffuseColor.rgb=mix(diffuseColor.rgb,q,k); }`); }; WORN.customProgramCacheKey = () => 'worn'; }
export const TOY_NOFOG = toyMaterial({ fog: false });

const furUniforms = { uShells: { value: 14 }, uWind: { value: new T.Vector3() } };
export function furMaterial(density = 92) {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, envMapIntensity: 0.9 }); m.alphaToCoverage = true;
  m.onBeforeCompile = sh => {
    patchBend(sh); sh.uniforms.uShells = furUniforms.uShells; sh.uniforms.uWind = furUniforms.uWind;
    sh.vertexShader = 'attribute float aEx; uniform float uShells; uniform vec3 uWind; varying float vS; varying vec3 vO,vT; varying float vL;\n' + sh.vertexShader
      .replace('#include <begin_vertex>', `vS=float(gl_InstanceID)/uShells; vO=position; vL=aEx;
        vec3 comb=vec3(0.,-.55,-.95)+uWind; comb-=normal*dot(comb,normal); vT=normalize(normalMatrix*(normal*.7+comb*(.4+vS)));
        vec3 transformed=position+(normal*(vS-.18*vS*vS)+comb*vS*vS*.85)*aEx;`);
    sh.fragmentShader = 'varying float vS; varying vec3 vO,vT; varying float vL;\n' + NOISE + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        float hs=0.; { vec3 wob=vec3(vn(vO*11.),vn(vO*11.+7.),vn(vO*11.+19.))-.5;   // strands lean together into soft tufts
          vec3 q=(vO+wob*vS*.055)*${density.toFixed(1)}; vec3 c=floor(q); vec3 j=h33(c)*.4+.3; hs=h31(c+7.3);
          float r=length(q-c-j), tuft=vn(vO*7.5+3.), a=1.;
          if(vS>0.001){ if(vL<.006) discard; float t=(.42+.58*hs)*(.55+.78*tuft); float w=.60*(1.-pow(vS/t,1.4)*.85); a=vS>t?0.:smoothstep(w,w-.20,r); if(a<.22) discard; }
          float k=vL<.006?1.:mix(mix(.50,.74,smoothstep(.45,.85,diffuseColor.g)),1.13,pow(vS,.62)); float grime=smoothstep(.46,.78,vn(vO*3.4+11.)*.7+vn(vO*9.)*.3); diffuseColor.rgb*=k*(.80+.34*hs)*(.82+.26*tuft); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.42,.36,.33),grime*.60); diffuseColor.a=a; }`)
      .replace('#include <opaque_fragment>', `{ vec3 V=normalize(vViewPosition), H=normalize(V+normalize((viewMatrix*vec4(-.35,.8,.45,0.)).xyz)); float th=dot(normalize(vT),H); float sheen=pow(sqrt(max(1.-th*th,0.)),26.)*smoothstep(.1,.7,vS)*step(.006,vL);
          float rim=pow(1.-saturate(dot(normal,V)),3.); outgoingLight+=diffuseColor.rgb*(rim*vec3(.55,.75,1.1)*.8*(.4+vS)+sheen*vec3(1.,.95,.85)*(.35+.5*hs)); }
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'fur' + density;
  return m;
}
const furs = [];
export function furForMirror(on) { furs.forEach(f => { f.count = on ? 2 : furUniforms.uShells.value; }); }
export function setShells(n) { furUniforms.uShells.value = n; furs.forEach(f => { f.count = n; }); }
function furMesh(geo, mat, max = 22) {
  const m = new T.InstancedMesh(geo, mat, max), I = new T.Matrix4(); for (let i = 0; i < max; i++) m.setMatrixAt(i, I);
  m.count = furUniforms.uShells.value; m.frustumCulled = false; m.castShadow = true; furs.push(m);
  let keep = 0; m.onBeforeShadow = () => { keep = m.count; m.count = 1; }; m.onAfterShadow = () => { m.count = keep; }; return m;
}

// ---------- The dogs ----------
// Four friends share one skeleton, one uniform and one set of moves. Only looks differ, so scores stay fair.
const PINK = rgb(0xffd0b2), BLUSH = rgb(0xff8f8f);
const DOGS = {
  corgi: { coat: rgb(0xd97f36), deep: rgb(0xb05a22), light: rgb(0xf6e8d2), brow: rgb(0xf6e8d2), inner: PINK, paw: rgb(0xfff4e2), blaze: 0.05, line: 0, fur: 1, nose: [0, 0, 0], ear: 'up', earAt: [0.325, 0.31, -0.04], earZ: 0.30, earSc: 1.12, bare: true, hose: 0x24252d, tank: 0xff7a2f, led: 0x35a8ff, brush: 0.10 },
  pom: { coat: rgb(0xb8733c), deep: rgb(0x8a4b22), light: rgb(0xf2d3a6), brow: rgb(0xffeccf), inner: rgb(0xffe2c4), paw: rgb(0xffdfb4), blaze: 0, line: -0.03, fur: 1.75, nose: [0, 0.012, -0.025], ear: 'small', earAt: [0.33, 0.36, -0.02], earZ: 0.42, earSc: 1.0, hose: 0x24252d, tank: 0xe8b23a, led: 0xffb03a, brush: 0.17 },
  frenchie: { coat: rgb(0x34333b), deep: rgb(0x232229), light: rgb(0xf3ebe0), brow: null, inner: rgb(0x6d6470), paw: rgb(0xfff8ee), blaze: 0.085, line: -0.05, fur: 0.34, nose: [0, 0.012, -0.070], ear: 'bat', earAt: [0.36, 0.31, -0.04], earZ: 0.36, earSc: 1.12, hose: 0x2f9a4f, tank: 0x6b7180, led: 0x39f08a, brush: 0.03 },
  dachs: { coat: rgb(0x6b4531), deep: rgb(0x3d2920), light: rgb(0xe6a262), brow: rgb(0xe6a868), inner: rgb(0x5a3a2a), paw: rgb(0xc9803f), blaze: 0, line: -0.02, fur: 0.36, nose: [0, 0.018, 0.085], ear: 'flop', earAt: [0.455, 0.25, 0.04], earZ: 0.20, earSc: 1.32, goggles: true, hose: 0x3b2a22, tank: 0xc08a3a, led: 0x39f08a, brush: 0.03 },
};
const HEADS = {
  corgi: (x, y, z, ax) => { let d = S.ell(x, y, z, 0.53, 0.45, 0.45); d = S.un(d, S.sph(ax - 0.27, y + 0.15, z - 0.12, 0.27), 0.14); d = S.un(d, S.ell(x, y + 0.16, z - 0.40, 0.19, 0.135, 0.2), 0.10); return S.un(d, S.sph(ax - 0.075, y + 0.17, z - 0.52, 0.085), 0.05); },
  pom: (x, y, z, ax) => { let d = S.ell(x, y, z, 0.50, 0.44, 0.44); d = S.un(d, S.sph(ax - 0.27, y + 0.17, z - 0.06, 0.29), 0.14); d = S.un(d, S.ell(x, y + 0.15, z - 0.40, 0.15, 0.115, 0.17), 0.09); return S.un(d, S.sph(ax - 0.06, y + 0.16, z - 0.50, 0.075), 0.05); },
  frenchie: (x, y, z, ax) => { let d = S.ell(x, y, z, 0.55, 0.44, 0.43); d = S.un(d, S.sph(ax - 0.29, y + 0.17, z - 0.12, 0.26), 0.12); d = S.un(d, S.ell(x, y + 0.16, z - 0.34, 0.27, 0.155, 0.17), 0.08); return S.un(d, S.sph(ax - 0.11, y + 0.19, z - 0.42, 0.105), 0.05); },
  dachs: (x, y, z, ax) => { let d = S.ell(x, y, z, 0.48, 0.45, 0.44); d = S.un(d, S.sph(ax - 0.24, y + 0.15, z - 0.12, 0.23), 0.14); d = S.un(d, S.ell(x, y + 0.145, z - 0.46, 0.165, 0.125, 0.24), 0.11); return S.un(d, S.sph(ax - 0.065, y + 0.155, z - 0.60, 0.082), 0.05); },
};
function headGeo(id) {
  const D = DOGS[id], nz = 0.58 + D.nose[2];
  return sculpt((x, y, z) => HEADS[id](x, y, z, Math.abs(x)), [-0.72, -0.66, -0.6], [0.72, 0.6, 0.88], 0.046, (x, y, z, o) => { const ax = Math.abs(x);
    mixc(o, D.coat, 1); mixc(o, D.deep, smooth(0.1, 0.5, y) * 0.45);
    const blaze = D.blaze ? smooth(0.03, -0.03, ax - (D.blaze + 0.09 * smooth(0.42, -0.05, y))) * smooth(-0.05, 0.12, z) : 0;
    const muz = smooth(0.05, -0.04, Math.hypot(x * 0.85, y + 0.2, z - 0.42) - (id === 'frenchie' ? 0.29 : 0.27));
    const chk = smooth(-0.05, -0.15, y - D.line - 0.10 * smooth(0.2, 0.42, ax)) * smooth(-0.3, 0.05, z), brow = D.brow ? smooth(0.012, -0.012, Math.hypot(ax - 0.165, (y - 0.225) * 1.25) - 0.052) * smooth(0, 0.1, z) : 0;
    mixc(o, D.light, Math.max(blaze, muz, chk)); if (brow) mixc(o, D.brow, brow);
    mixc(o, BLUSH, 0.22 * smooth(0.13, 0.03, Math.hypot(ax - 0.37, (y + 0.115) * 1.3, z - 0.33)));
    const eye = smooth(0.10, 0.19, Math.hypot(ax - 0.215, y - 0.03, z - 0.40)), nose = smooth(0.06, 0.22, Math.hypot(x, y + 0.13, z - nz)) * (1 - 0.95 * smooth(0.075, 0.03, Math.abs(y + 0.20 - 1.9 * Math.max(0, x - 0.07) ** 1.6)) * smooth(-0.17, -0.12, x) * smooth(0.24, 0.19, x) * smooth(0.25, 0.35, z)), side = id === 'pom' ? smooth(0.42, 0.1, z) : 0.6 + 0.4 * smooth(0.45, 0.1, z);
    o[3] = D.fur * (0.066 * eye * nose * (muz > 0.5 ? 0.45 : 1) * (id === 'pom' ? 0.45 + 0.65 * side : side) + (chk > 0.3 ? 0.035 * eye * nose : 0)); if (eye * nose > 0.05) o[3] = Math.max(o[3], 0.012); });
}
const EARTIP = rgb(0x2b2329);
function earGeo(id) {
  const D = DOGS[id], k = D.ear;
  if (k === 'flop') return sculpt((x, y, z) => S.un(S.cap(x * 1.9, y, z, 0, 0, 0, 0.03, -0.34, 0.03, 0.10, 0.175), S.ell(x * 1.5, y + 0.42, z - 0.03, 0.12, 0.15, 0.16), 0.06) * 0.6, [-0.24, -0.68, -0.26], [0.24, 0.2, 0.3], 0.036, (x, y, z, o) => { mixc(o, D.deep, 1); mixc(o, EARTIP, 0.7 * smooth(0.05, -0.5, y)); o[3] = 0.028; });
  const [len, r1, r2] = { up: [0.40, 0.225, 0.115], small: [0.20, 0.19, 0.095], bat: [0.25, 0.215, 0.150] }[k];
  return sculpt((x, y, z) => S.cap(x, y, z * 1.75, 0, 0, 0, 0, len, 0, r1, r2) * 0.6, [-0.28, -0.24, -0.18], [0.28, 0.66, 0.18], 0.036, (x, y, z, o) => { mixc(o, D.coat, 1); mixc(o, D.deep, smooth(0.25, 0.5, y) * 0.8);
    const inner = smooth(0.02, -0.02, Math.abs(x) - (0.145 - y * (k === 'bat' ? 0.06 : 0.16))) * smooth(0.02, 0.05, z) * smooth(-0.1, 0, y) * smooth(len + r2 - 0.03, len + r2 - 0.09, y); mixc(o, D.inner, inner); o[3] = 0.045 * Math.min(1.5, D.fur) * (1 - inner * 0.7); });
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
function bodyGeo(id) { const D = DOGS[id];
  return sculpt(bodyShape, [-0.7, 0.1, -1.1], [0.7, 1.35, 1.05], 0.055, (x, y, z, o) => { const ax = Math.abs(x);
    mixc(o, D.coat, 1); mixc(o, D.deep, smooth(0.85, 1.05, y) * 0.5);
    mixc(o, D.light, smooth(0.48, 0.38, y) * smooth(0.36, 0.28, ax));
    mixc(o, D.light, smooth(0.45, 0.6, z + (0.9 - y) * 0.15) * smooth(1.02, 0.9, y));
    const X = ax / 0.335, Y = (y - 0.60) / 0.33, q = X * X + Y * Y - 1, heart = q * q * q - X * X * Y * Y * Y;   // heart curve
    const back = smooth(-0.44, -0.56, z); mixc(o, D.deep, back * 0.35 * smooth(0.5, 0.0, heart)); mixc(o, D.light, smooth(0.03, -0.03, heart) * back);
    o[3] = 0.080 + 0.018 * back + 0.03 * smooth(0.45, 0.7, z) - 0.03 * smooth(0.05, 0, ax) * back; const ruff = smooth(0.02, -0.02, ruffAt(x, y, z)); mixc(o, D.light, ruff); o[3] = o[3] * smooth(0.03, -0.03, hemAt(y, z)) + 0.13 * ruff; if (!D.bare) o[3] = Math.max(0.03, 0.12 * Math.min(1.2, D.fur)) * ruff; });
}
// Tail shape and where it sits
const TAILS = {
  corgi: { at: [0, 0.99, -0.72], rx: -0.12, f: (x, y, z) => S.un(S.sph(x, y, z, 0.105), S.sph(x, y - 0.11, z + 0.02, 0.10), 0.08), tip: 0.13 },
  pom: { at: [0, 0.84, -0.84], rx: -0.75, f: (x, y, z) => S.un(S.cap(x, y, z, 0, 0, 0, 0, 0.24, -0.05, 0.075, 0.16), S.ell(x, y - 0.36, z - 0.02, 0.17, 0.18, 0.14), 0.10), tip: 0.40 },
  frenchie: { at: [0, 0.86, -0.86], rx: -0.4, f: (x, y, z) => S.un(S.sph(x, y, z, 0.075), S.sph(x + 0.02, y - 0.07, z, 0.06), 0.05), tip: 0.09 },
  dachs: { at: [0, 0.82, -0.86], rx: -0.95, f: (x, y, z) => S.un(S.cap(x, y, z, 0, 0, 0, 0, 0.30, -0.02, 0.075, 0.052), S.cap(x, y, z, 0, 0.30, -0.02, 0, 0.52, 0.10, 0.052, 0.030), 0.04), tip: 9 },
};
function tailGeo(id) { const D = DOGS[id], t = TAILS[id]; return sculpt(t.f, [-0.3, -0.2, -0.3], [0.3, 0.64, 0.3], 0.032, (x, y, z, o) => { mixc(o, D.coat, 1); if (id === 'dachs') mixc(o, D.deep, 0.5); mixc(o, D.light, smooth(t.tip, t.tip + 0.06, y)); o[3] = D.brush; }); }
function legGeo(front, id) { const D = DOGS[id];
  return sculpt((x, y, z) => { let d = S.cap(x, y, z, 0, 0, 0, 0, -0.32, 0, front ? 0.14 : 0.17, 0.115); d = S.un(d, S.ell(x, y + 0.40, z - 0.05, 0.145, 0.105, 0.185), 0.06); [-0.075, 0, 0.075].forEach(t => { d = S.un(d, S.sph(x - t, y + 0.42, z - 0.19, 0.06), 0.03); }); return d; },
    [-0.24, -0.58, -0.24], [0.24, 0.22, 0.34], 0.042, (x, y, z, o) => { mixc(o, D.coat, 1); mixc(o, D.paw, smooth(-0.17, -0.25, y)); mixc(o, [0.16, 0.13, 0.12], 0.62 * smooth(-0.37, -0.52, y) + 0.10); o[3] = 0.05 * smooth(-0.36, -0.2, y) * (front || !D.bare ? smooth(-0.2, -0.26, y) : 1) * Math.min(1, Math.max(0.4, D.fur)); });
}

// ---------- Uniform: khaki jumpsuit with a rolled hem and sleeves, zips, black pack straps ----------
let fullSuit = false;
const suitShape = (x, y, z) => { const h = fullSuit ? 9 : hemAt(y, z), d = Math.max(bodyShape(x, y, z) - 0.050 - 0.008 * Math.sin(z * 26 + y * 9) * smooth(0.5, 0.35, Math.abs(z - 0.1)), -h, -ruffAt(x, y, z));
  return fullSuit ? d : S.un(d, Math.hypot(Math.max(0, Math.abs(h - 0.050) - 0.040), bodyShape(x, y, z) - 0.050) - 0.050, 0.015); };
const suitGeo = full => { fullSuit = full; const g = sculpt(suitShape, [-0.75, 0.1, -1.05], [0.75, 1.4, 1.1], 0.042, (x, y, z, o) => { o[0] = o[1] = o[2] = 1; o[3] = 0; }); fullSuit = false; return g; };
const sleeveGeo = () => sculpt((x, y, z) => { const r = Math.hypot(x, z); let d = Math.max(S.cap(x, y, z, 0, 0.07, 0, 0, -0.26, 0, 0.205, 0.168) + 0.006 * Math.sin(y * 48 + x * 8), -0.235 - y);
  return S.un(d, Math.hypot(Math.max(0, Math.abs(y + 0.215) - 0.030), r - 0.168) - 0.036, 0.012); }, [-0.3, -0.36, -0.3], [0.3, 0.34, 0.3], 0.036, (x, y, z, o) => { o[0] = o[1] = o[2] = 1; o[3] = 0; });
// Seams, zips, straps and stitching are painted per pixel so they stay crisp up close
function clothMaterial(sleeve) {
  const m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.86, envMapIntensity: 0.8 });
  m.onBeforeCompile = sh => {
    patchBend(sh); sh.vertexShader = 'varying vec3 vO;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vO=position;');
    sh.fragmentShader = 'varying vec3 vO; uniform mat3 normalMatrix; float ink=0., shine=0., goo=0.;\n' + NOISE + `
      float seg(vec2 p,vec2 a,vec2 b){ vec2 d=b-a; return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.)); }
      float seg2(vec2 p,vec2 a,vec2 b){ vec2 d=b-a; return -((p.x-a.x)*d.y-(p.y-a.y)*d.x)/length(d); }
      float dash(float d,float along){ return smoothstep(.0065,.003,abs(d))*step(.35,fract(along*26.)); }
      ` + sh.fragmentShader
      .replace('#include <color_fragment>', `{ vec3 p=vO; float ax=abs(p.x); vec3 c=mix(vec3(.52,.375,.215),vec3(.65,.48,.285),vn(p*5.)); c*=.94+.08*vn(p*95.)+.04*sin((p.x+p.y+p.z)*420.);
        float dark=0., st=0.;` + (sleeve === 'collar' ? `
        float w=max(seg2(vec2(ax,p.y),vec2(.56,1.04),vec2(.48,.88)),max(seg2(vec2(ax,p.y),vec2(.48,.88),vec2(.30,.625)),seg2(vec2(ax,p.y),vec2(.30,.625),vec2(.02,.625)))); c*=1.12; st=dash(w+.030,p.y); dark=smoothstep(-.012,.012,w)*.35;` : sleeve === true ? `
        dark=max(dark,smoothstep(.008,.0,abs(p.y+.155))*.55); st=max(dash(p.y+.185,atan(p.x,p.z)*.17),dash(p.y+.248,atan(p.x,p.z)*.17));
        if(ax>.1){ float z=seg(p.zy,vec2(.0,.02),vec2(.0,-.12)); vec2 q=abs(p.zy-vec2(0.,-.05))-vec2(.075,.095); float b=max(q.x,q.y); dark=max(dark,smoothstep(.007,.0,abs(b))*.6); if(z<.013){ shine=1.; c=mix(vec3(.10,.09,.08),vec3(.85,.72,.42),step(.5,fract(p.y*62.))); } }` : `
        ` + (sleeve === 'full' ? `if(p.z<-.30){ vec2 q=abs(vec2(ax,p.y)-vec2(.215,.60))-vec2(.105,.115); float b=max(q.x,q.y)+(p.y<.52?abs(ax-.215)*.45-.02:0.), back=step(p.z,-.55); dark=max(dark,smoothstep(.009,.0,abs(b))*.7*back); st=max(st,dash(b+.020,ax+p.y)*back); dark=max(dark,smoothstep(.010,.0,abs(ax-.004))*.6); st=max(st,dash(ax-.026,p.y)); dark=max(dark,smoothstep(.010,.0,abs(p.y-.86))*.5); }` : `float h=p.z+.36+(p.y-.35)*.44; dark=max(dark,smoothstep(.010,.0,abs(h-.118))*.6); st=max(dash(h-.095,ax+p.y),dash(h-.005,ax+p.y));`) + `
        dark=max(dark,smoothstep(.008,.0,abs(p.y-.60-.10*p.z))*.45*step(.2,ax));
        if(p.z>.35){ float e=ax-.042; dark=max(dark,smoothstep(.009,.0,abs(e))*.6); st=max(st,dash(ax-.060,p.y)); if(ax<.017){ shine=1.; c=mix(vec3(.12,.10,.09),vec3(.9,.76,.45),step(.5,fract(p.y*48.+step(0.,p.x)*.5))); } }
        if(p.z>.30&&ax>.07){ float z=seg(vec2(ax,p.y),vec2(.245,.555),vec2(.135,.415)); dark=max(dark,smoothstep(.007,.0,abs(z-.040))*.7); dark=max(dark,smoothstep(.0055,.0,abs(z-.017))*.65); dark=max(dark,smoothstep(.006,.0,z)*.7); }
        float s1=abs(p.z-.10+(p.y-.7)*.22)-.040, s2=abs(p.z+.20+(p.y-.7)*.30)-.040; float s=min(s1,s2); if(p.z>.28) s=min(s,abs(ax-.325)-.036); ink=smoothstep(.004,-.004,s); dark=max(dark,smoothstep(.022,.0,s)*.55*(1.-ink));`) + `
        c*=1.-dark; c=mix(c,vec3(.78,.66,.46),st*.7);
        float dirt=smoothstep(.42,.80,vn(p*3.1+4.)*.6+vn(p*8.3)*.4), soot=smoothstep(.46,.78,vn(p*2.2+21.)*.65+vn(p*13.)*.35), scuff=smoothstep(.70,.90,vn(p*vec3(26.,7.,26.)+3.)); c=mix(c,c*vec3(.42,.35,.30),dirt*.85); c=mix(c,vec3(.045,.04,.04),soot*.55); c=mix(c,vec3(.80,.72,.58),scuff*.28*(1.-soot));
        float sb=vn(p*4.6+vec3(31.,7.,2.))*.72+vn(p*vec3(12.,5.,12.)+9.)*.28; goo=smoothstep(.735,.765,sb); float rimg=smoothstep(.700,.735,sb)*(1.-goo); c*=1.-.45*rimg; c=mix(c,vec3(.16,.52,.07)*(.8+.6*smoothstep(.76,.88,sb)),goo); if(ink>0.){ vec3 k=vec3(.055,.066,.045)*(1.+.8*step(.5,fract((p.y+ax)*70.))); c=mix(c,k,ink); }
        diffuseColor.rgb=c; }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 q=vO*vec3(7.,11.,8.)+vn(vO*4.)*2.; float a=vn(q); vec3 g=vec3(vn(q+vec3(.35,0.,0.))-a,vn(q+vec3(0.,.35,0.))-a,vn(q+vec3(0.,0.,.35))-a); normal=normalize(normal-normalMatrix*g*.75*(1.-ink)); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(mix(mix(.90,.55,ink),.35,shine),.12,goo);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=shine*.8;')
      .replace('#include <opaque_fragment>', `outgoingLight+=diffuseColor.rgb*pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.)*vec3(.6,.75,1.)*.7+vec3(.10,.42,.05)*goo*.55;
        #include <opaque_fragment>`);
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
  const fur = furMaterial(92), P = { root, body, legs: [] }, blank = new T.BufferGeometry(), cache = {};
  const mBody = furMesh(blank, fur), mTail = furMesh(blank, fur), mHead = furMesh(blank, fur), mEars = [], mLegs = []; body.add(mBody);
  const add = (geo, mat, to = body) => { const m = new T.Mesh(geo, mat); m.castShadow = true; m.frustumCulled = false; to.add(m); return m; }; const suit = add(blank, TOY), suitMats = [clothMaterial(), clothMaterial('full')];
  P.tail = new T.Group(); P.tail.add(mTail); body.add(P.tail);
  [[-0.21, 0.52, 0.42, 0], [0.21, 0.52, 0.42, 0.5], [-0.23, 0.5, -0.52, Math.PI], [0.23, 0.5, -0.52, Math.PI + 0.5]].forEach(([x, y, z, ph]) => { const l = new T.Group(), m = furMesh(blank, fur); l.position.set(x, y, z); l.add(m); mLegs.push(m); l.userData.ph = ph; body.add(l); P.legs.push(l); });
  const slv = sleeveGeo(), sm = clothMaterial(true); const cuffs = P.legs.map((l, i) => { const m = add(slv, sm, l); if (i > 1) { m.scale.set(1.12, 1.0, 1.12); m.position.y = -0.03; } return m; });
  const badge = new T.PlaneGeometry(0.33, 0.33), bm = badgeMaterial(), bk = buckleGeo(), face3 = (m, h, out) => { m.position.copy(h.at).addScaledVector(h.n, out); m.lookAt(h.at.clone().addScaledVector(h.n, 2)); };
  [-1, 1].forEach(s => { face3(add(badge, bm), stick([s * 0.9, 0.665, 0.345], [-s, 0, 0]), 0.030); face3(add(bk, TOY), stick([s * 0.325, 0.60, 1.4], [0, 0, -1]), 0.006); face3(add(bk, TOY), stick([s * 0.9, 0.62, 0.118], [-s, 0, 0]), 0.006); });
  add(new Parts().add(G.box(0.045, 0.05, 0.03, 0.01, 1), 0xc9ccd2, { metal: 0.85, rough: 0.25 }).add(G.box(0.035, 0.10, 0.018, 0.008, 1), 0xc9ccd2, { at: [0, -0.065, 0.006], metal: 0.85, rough: 0.25 }).build(), TOY).position.copy(stick([0, 0.60, 1.4], [0, 0, -1]).at);   // zip pull
  add(collarGeo(), clothMaterial('collar'));
  // Head
  const head = P.head = new T.Group(); head.position.set(0, 1.27, 0.66); head.scale.setScalar(1.08); body.add(head); head.add(mHead);
  P.ears = [-1, 1].map(() => { const e = new T.Group(), m = furMesh(blank, fur); e.add(m); mEars.push(m); head.add(e); return e; });
  const faceG = new T.Group(); head.add(faceG);
  P.lids = [];
  P.eyes = [-1, 1].map(s => { const e = new T.Group(); e.position.set(s * 0.215, 0.03, 0.375); e.rotation.y = s * 0.30;
    const p = new Parts().add(G.ball(24, 18), 0x0d0706, { sc: [0.106, 0.114, 0.074], rough: 0.05 }).add(G.ball(18, 12), 0x8a4a1c, { at: [0, -0.012, 0.020], sc: [0.076, 0.082, 0.062], rough: 0.08, glow: 0.25 }).add(G.ball(16, 12), 0x080404, { at: [0, -0.004, 0.034], sc: [0.044, 0.050, 0.052], rough: 0.05 })
      .add(G.ball(12, 10), 0xffffff, { at: [0.030, 0.026, 0.078], sc: [0.022, 0.024, 0.012], glow: 0.9 }).add(G.ball(10, 8), 0xffffff, { at: [-0.032, -0.046, 0.070], sc: 0.010, glow: 0.5 });
    e.add(new T.Mesh(p.build(), TOY)); head.add(e);
    const lid = new T.Mesh(blank, TOY); lid.position.copy(e.position); lid.rotation.set(0, s * 0.30, s * 0.34); head.add(lid); P.lids.push(lid); return e; });
  P.happy = new T.Mesh(new Parts().add(G.tor(0.085, 0.02, Math.PI, 16, 8), 0x2a140c, { at: [-0.215, 0.0, 0.45], rot: [0, -0.3, 0] }).add(G.tor(0.085, 0.02, Math.PI, 16, 8), 0x2a140c, { at: [0.215, 0.0, 0.45], rot: [0, 0.3, 0] }).build(), TOY); P.happy.visible = false; head.add(P.happy);
  const face = new Parts().add(G.ball(20, 14), 0x140c0e, { at: [0, -0.085, 0.605], sc: [0.078, 0.056, 0.05], rough: 0.12 }).add(G.ball(8, 6), 0xffffff, { at: [0.02, -0.06, 0.648], sc: [0.018, 0.01, 0.008], glow: 0.5 });
  face.add(new T.TubeGeometry(new T.CatmullRomCurve3([[-0.115, -0.190, 0.565], [-0.075, -0.222, 0.592], [-0.02, -0.196, 0.612], [0.0, -0.170, 0.615], [0.03, -0.206, 0.608], [0.085, -0.222, 0.588], [0.135, -0.186, 0.560], [0.165, -0.132, 0.530]].map(v => new T.Vector3(v[0], v[1], v[2] + 0.022 + Math.max(0, v[0]) * 0.22))), 30, 0.0115, 6), 0x24100c, { rough: 0.5 });   // smirk
  face.add(G.cone(0.021, 0.060, 8), 0xfff6e2, { at: [0.072, -0.246, 0.632], rot: [Math.PI - 0.1, 0, 0.1], rough: 0.2, glow: 0.2 });                                    // one little fang
  faceG.add(new T.Mesh(face.build(), TOY));
  P.tongue = new T.Mesh(new Parts().add(G.ball(16, 12), 0xe0566f, { at: [0, -0.05, 0.03], sc: [0.045, 0.062, 0.022], rough: 0.3 }).build(), TOY); P.tongue.position.set(-0.01, -0.205, 0.560); P.tongue.rotation.x = 0.25; faceG.add(P.tongue);

  const goggles = add(gogglesGeo(), TOY, head);
  // Proton pack: big, dark and glowing. The face with the spinning lights points back at the player.
  const ST = 0x41444f, DK = 0x1a1b22, SV = 0xc3c8d2, M7 = { metal: 0.75, rough: 0.32 }, M9 = { metal: 0.9, rough: 0.2 }, back = [-Math.PI / 2, 0, 0], O = (at, o = {}) => ({ at, ...o });
  const lidGeo = D => { const g = new T.SphereGeometry(0.131, 22, 10, 0, 6.2832, 0, 1.18), hx = c => new T.Color(c[0], c[1], c[2]).getHex(); g.scale(1.0, 1.06, 0.80); return new Parts().add(g, hx((D.ear === 'flop' ? D.coat : D.deep).map(v => v * 0.62)), { rot: [0.16, 0, 0], rough: 0.95 }).add(G.cap(0.021, 0.20, 8), hx(D.deep.map(v => v * 0.35)), { at: [0, 0.080, 0.088], rot: [0, 0, Math.PI / 2], rough: 0.95 }).build(); };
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
  P.pack = new T.Group(); P.pack.position.set(0, 1.27, -0.17); P.pack.rotation.x = 0.62; body.add(P.pack); const pkm = add(blank, WORN, P.pack);
  const lamp = c => new T.MeshBasicMaterial({ color: c });
  P.cyc = [0, 1, 2, 3].map(i => { const m = new T.Mesh(G.ball(16, 10), lamp(0xff2a10)), a = i * Math.PI / 2 + Math.PI / 4; m.position.set(Math.cos(a) * 0.215, -0.20 + Math.sin(a) * 0.215, -0.275); m.scale.set(0.062, 0.062, 0.035); P.pack.add(m); return m; });
  P.cells = Array.from({ length: 8 }, (_, i) => { const m = new T.Mesh(G.box(0.03, 0.15, 0.02, 0.008, 1), lamp(0x1a3a4a)); m.position.set(0.005 - i * 0.041, 0.31, -0.255); P.pack.add(m); return m; });
  // Hose and the big blaster wand
  const wand = new Parts(); wand.add(ribbed([[0.36, 1.02, -0.42], [0.72, 0.96, -0.40], [0.88, 0.94, -0.05], [0.80, 1.12, 0.16]], 0.05), 0x24252d, { rough: 0.45, metal: 0.3 });
  const wz = (geo, c, z, o = {}) => wand.add(geo, c, { at: [0.80, 1.16, z], rot: [Math.PI / 2, 0, 0], ...o });
  wand.add(G.box(0.17, 0.19, 0.42, 0.05, 3), ST, { at: [0.80, 1.16, 0.30], ...M7 }).add(G.cyl(0.05, 0.05, 0.16, 16), DK, { at: [0.80, 1.29, 0.30], rot: [Math.PI / 2, 0, 0], ...M7 }).add(G.box(0.02, 0.07, 0.15, 0.006, 1), 0x39d8c8, { at: [0.888, 1.17, 0.32], glow: 1.4 }).add(G.box(0.02, 0.07, 0.15, 0.006, 1), 0x39d8c8, { at: [0.712, 1.17, 0.32], glow: 1.4 }).add(G.ball(10, 8), 0xff2f3c, { at: [0.80, 1.27, 0.46], sc: 0.03, glow: 2 }).add(G.box(0.07, 0.17, 0.08, 0.02), DK, { at: [0.80, 1.03, 0.24] });
  wz(G.cyl(0.055, 0.065, 0.5, 18), SV, 0.72, M9); [0.58, 0.70, 0.82].forEach(z => wz(G.cyl(0.085, 0.085, 0.045, 20), DK, z, M7)); wz(G.cyl(0.115, 0.085, 0.13, 20), SV, 0.99, M9); wand.add(G.tor(0.10, 0.026), 0x5effdc, { at: [0.80, 1.16, 1.06], glow: 1.6 }); wand.add(G.ball(12, 8), 0x5effdc, { at: [0.80, 1.31, 0.42], sc: 0.03, glow: 4 });
  const wm = new T.Mesh(wand.build(), WORN); wm.castShadow = true; body.add(wm);
  P.muzzle = new T.Object3D(); P.muzzle.position.set(0.80, 1.16, 0.98); body.add(P.muzzle);
  P.power = 0; P.firing = false; const cOn = new T.Color(0x39d8ff).multiplyScalar(3), cFull = new T.Color(0x6bffb8).multiplyScalar(4), cOff = new T.Color(0x14303f), rOn = new T.Color(0xff3a14).multiplyScalar(5), rOff = new T.Color(0x5a0c06);
  P.lights = t => { const sp = P.firing ? 15 : 5, k = Math.floor(t * sp) % 4; P.cyc.forEach((m, i) => { m.material.color.copy(P.power >= 1 ? cFull : rOff).lerp(rOn, P.power >= 1 ? 0 : i === (3 - k) ? 1 : i === (3 - k + 1) % 4 ? 0.35 : 0); }); const n = P.power * 8; P.cells.forEach((m, i) => m.material.color.copy(i < n - 0.01 ? (P.power >= 1 && Math.sin(t * 14) < 0 ? cOn : P.power >= 1 ? cFull : cOn) : cOff)); };
  // Put another dog in the suit. Shapes are sculpted the first time a dog is chosen, then kept.
  let D = DOGS.corgi; const suits = {};
  P.wear = id => {
    D = DOGS[id]; const c = cache[id] ||= { body: bodyGeo(id), head: headGeo(id), ear: earGeo(id), tail: tailGeo(id), lf: legGeo(true, id), lb: legGeo(false, id), pack: packGeo(D), lid: lidGeo(D) }, full = !D.bare, t = TAILS[id];
    mBody.geometry = c.body; mHead.geometry = c.head; mTail.geometry = c.tail; mEars.forEach(m => { m.geometry = c.ear; }); mLegs.forEach((m, i) => { m.geometry = i < 2 ? c.lf : c.lb; }); pkm.geometry = c.pack;
    suit.geometry = suits[full] ||= suitGeo(full); suit.material = suitMats[+full]; cuffs.forEach((m, i) => { m.visible = i < 2 || full; }); goggles.visible = !!D.goggles; faceG.position.set(...D.nose); P.lids.forEach((l, i) => { l.geometry = c.lid; }); P.tail.position.set(...t.at); P.tail.rotation.x = t.rx;
    P.ears.forEach((e, i) => { const k = i ? 1 : -1; e.position.set(k * D.earAt[0], D.earAt[1], D.earAt[2]); e.rotation.y = D.ear === 'flop' ? 0 : k * 0.25; e.scale.set(D.ear === 'flop' ? k * D.earSc : D.earSc, D.earSc, D.earSc); });
  };
  P.wear('corgi'); P.wind = furUniforms.uWind.value;
  P.blink = 2;
  // pose: 'run' | 'idle' | 'happy' | 'sad'
  P.animate = (dt, t, { pose = 'run', speed = 1, air = 0, lean = 0, look = 0 }) => {
    P.blink -= dt; if (P.blink < -0.13) P.blink = 1.6 + Math.random() * 3; const shut = P.blink < 0 && pose !== 'happy', run0 = pose === 'run';
    P.happy.visible = pose === 'happy'; P.eyes.forEach(e => { e.visible = pose !== 'happy'; e.scale.y = shut || pose === 'sad' ? 0.18 : 1; }); P.lids.forEach((l, i) => { l.visible = pose !== 'happy'; l.rotation.z = (i ? 1 : -1) * (pose === 'sad' ? -0.25 : run0 ? 0.50 : 0.47 + 0.04 * Math.sin(t * 0.7)); }); P.tongue.visible = pose === 'happy' || pose === 'sad';
    const w = t * (pose === 'run' ? 15 * speed : 2.2), run = pose === 'run';
    if (run && air <= 0) {
      const g = Math.sin(w); body.position.y = Math.abs(Math.sin(w * 0.5 + 0.4)) * 0.17 - 0.03; body.rotation.x = Math.sin(w + 0.8) * 0.085; body.scale.set(1 - g * 0.025, 1 + g * 0.025, 1 + g * 0.035);
      P.legs.forEach((l, i) => { l.rotation.x = Math.sin(w + l.userData.ph) * 0.95 + (i < 2 ? -0.1 : 0.1); });
      head.rotation.set(-Math.sin(w + 0.8) * 0.10 + 0.05, look, Math.sin(w * 0.5) * 0.05);
    } else if (run) { body.position.y = 0; body.rotation.x = -0.32 * Math.cos(Math.min(1, air) * Math.PI); body.scale.set(0.96, 1.05, 1.03); P.legs.forEach((l, i) => { l.rotation.x = i < 2 ? -1.05 : 1.15; }); head.rotation.set(-0.12, look, 0); }
    else if (pose === 'happy') { const b = Math.abs(Math.sin(t * 7)); body.position.y = b * 0.34; body.rotation.x = -0.12 - b * 0.1; body.scale.set(1, 0.96 + b * 0.08, 1); P.legs.forEach((l, i) => { l.rotation.x = i < 2 ? -0.7 * b : 0.3 * b; }); head.rotation.set(-0.12, look, Math.sin(t * 7) * 0.16); }
    else if (pose === 'sad') { body.position.y = -0.27; body.rotation.x = 0; body.scale.set(1.05, 0.95, 1); P.legs.forEach((l, i) => { l.rotation.x = i < 2 ? -1.45 : 1.45; }); head.rotation.set(0.25 + Math.sin(t * 2) * 0.03, look, 0.1); }
    else { const b = Math.sin(w); body.position.y = 0; body.rotation.x = 0; body.scale.set(1 + b * 0.008, 1 + b * 0.014, 1); P.legs.forEach(l => { l.rotation.x = 0; }); head.rotation.set(Math.sin(t * 1.1) * 0.04, look, Math.sin(t * 0.8) * 0.11); }
    body.rotation.z = lean; body.rotation.y = -lean * 0.9;
    const wag = pose === 'sad' ? 0 : Math.sin(t * (run ? 21 : 15)); P.tail.rotation.z = wag * 0.6; if (pose !== 'sad') body.rotation.y += wag * (run ? 0.03 : 0.022);
    const flop = run ? Math.sin(w + 2.2) * 0.17 : Math.sin(t * 1.7) * 0.03; if (D.ear === 'flop') P.ears.forEach((e, i) => { const k = i ? 1 : -1; e.rotation.x = run ? -0.25 + flop : 0.03 * Math.sin(t * 1.7); e.rotation.z = k * (D.earZ + (run ? 0.30 + 0.28 * Math.sin(w * 1.0 + 1.2) : pose === 'happy' ? 0.5 + 0.4 * Math.sin(t * 14) : 0.02 * Math.sin(t * 2)) + air * 1.0); });
    else P.ears.forEach((e, i) => { e.rotation.x = -0.08 - (run ? 0.12 : 0) + flop - air * 0.3 + (pose === 'sad' ? -0.7 : 0); e.rotation.z = (i ? -1 : 1) * (D.earZ + (pose === 'sad' ? 0.5 : 0)); });
    P.tongue.rotation.x = 0.25 + (run ? Math.sin(w + 1) * 0.35 : Math.sin(t * 9) * 0.1); P.tongue.scale.y = run || pose === 'happy' ? 1.25 : 0.8;
    P.lights(t);
    P.wind.set(-lean * 1.2, run ? Math.sin(t * 19) * 0.25 : 0, run ? -0.7 : 0.1);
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
      c=mix(c,vec3(3.2),uHit*.75); c=mix(c,uFogColor,smoothstep(uFogRange.x*1.6,uFogRange.y*1.3,vD)*.85); gl_FragColor=vec4(c,a*uAlpha); }`,
});
function ghostGeo(kind) {
  const base = (x, y, z) => { const a = Math.atan2(x, z), fl = 1 + 0.10 * Math.cos(a * 6) * smooth(0.5, -0.4, y);
    const X = x / fl, Z = z / fl; let d = S.cap(X, y, Z, 0, 0.72, 0, 0, 0.0, 0, 0.60, 0.68);
    d = Math.max(d, -(y + 0.42 + 0.10 * Math.cos(a * 6)));
    d = S.un(d, S.cap(Math.abs(x), y, z, 0.55, 0.45, 0.25, 0.80, 0.62, 0.50, 0.15, 0.13), 0.12);
    if (kind === 'splitter') d = S.un(d, S.sph(Math.abs(x) - 0.34, y - 1.18, z, 0.36), 0.12);
    if (kind === 'dasher') d = S.un(d, S.cap(Math.abs(x), y, z, 0.3, 1.1, 0, 0.62, 1.72, -0.15, 0.17, 0.03), 0.08);
    if (kind === 'weaver') { d = S.un(d, S.cap(x, y, z, 0, 1.2, 0, 0.22, 1.72, -0.2, 0.3, 0.06), 0.15); }
    if (kind === 'boo') d = S.un(d, S.cap(x, y, z, 0, 1.25, 0, 0.1, 1.5, -0.12, 0.14, 0.05), 0.15);
    return d; };
  const g = sculpt(base, [-1.1, -0.62, -0.95], [1.1, 1.95, 0.95], 0.085, null), p = new Parts();
  const tag = (geo, col, at, sc, e = 1, rot = [0, 0, 0]) => p.add(geo, col, { at, sc, rot, glow: e });
  const eyeY = kind === 'splitter' ? 0.92 : 0.86;
  [-1, 1].forEach(s => { tag(G.ball(16, 12), 0xffffff, [s * 0.235, eyeY, 0.50], [0.165, 0.215, 0.10]);
    tag(G.ball(14, 10), 0x15102a, [s * 0.215, eyeY - 0.02, 0.575], [0.095, 0.13, 0.055]); tag(G.ball(8, 6), 0xffffff, [s * 0.215 + 0.03, eyeY + 0.04, 0.625], 0.032);
    if (kind === 'dasher') tag(G.box(0.3, 0.09, 0.09, 0.04), 0x5a0f0a, [s * 0.24, eyeY + 0.20, 0.58], 1, 1, [0, 0, s * 0.42]);
    else tag(G.ball(10, 8), 0xff8fb0, [s * 0.40, eyeY - 0.25, 0.49], [0.085, 0.05, 0.04]); });
  if (kind === 'dasher') { tag(G.box(0.36, 0.12, 0.08, 0.05), 0x3a0808, [0, eyeY - 0.36, 0.60], 1); [-1, 0, 1].forEach(k => tag(G.cone(0.04, 0.09, 6), 0xffffff, [k * 0.1, eyeY - 0.34, 0.645], 1, 1, [Math.PI, 0, 0])); }
  else tag(G.ball(14, 10), 0x2a1238, [0, eyeY - 0.34, 0.59], kind === 'weaver' ? [0.07, 0.09, 0.05] : [0.12, 0.10, 0.06]), tag(G.ball(10, 8), 0xff7fa0, [0, eyeY - 0.39, 0.615], [0.065, 0.045, 0.045]);
  if (kind === 'gold') { tag(G.cyl(0.34, 0.3, 0.2, 20), 0xffd257, [0, 1.38, 0], 1, 2); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; tag(G.cone(0.08, 0.2, 6), 0xffd257, [Math.sin(a) * 0.3, 1.55, Math.cos(a) * 0.3], 1, 2); } }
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
        { float n=vn(vO*2.6)*.65+vn(vO*7.)*.35; diffuseColor.rgb*=.74; float T0=uToast*.92+.16; float t=smoothstep(1.0-T0*1.15,1.35-T0*1.15,n+.22)*step(vE,2.); float st=smoothstep(-.10,.10,vE+(vn(vO*9.)-.5)*.55)*step(vE,2.); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.105,.03),st*.88);
          diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.72,.36,.13),t*.95); float b=vn(vO*4.2+7.)*.6+vn(vO*11.)*.4; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.035,.018,.012),smoothstep(.98-uToast*.55,1.08-uToast*.55,b)*step(vE,2.)*.92); }`)
      .replace('#include <opaque_fragment>', `{ float rim=pow(1.-saturate(dot(normal,normalize(vViewPosition))),2.4); outgoingLight+=diffuseColor.rgb*(rim*vec3(.7,.8,1.3)*.65+vec3(.05,.035,.06)); outgoingLight+=vec3(1.5,.8,.4)*uHit*(.12+rim); outgoingLight=mix(outgoingLight,uFogColor*1.5,uHaze); }
        #include <opaque_fragment>`); };
  return m;
}
const ridge = (x, y, z, r) => Math.sin(x * 9 + Math.sin(y * 5) * 2) * Math.sin(y * 11 + z * 7) * r;   // puffy, slightly crumpled skin
const triEar = (ax, y, z) => { // broad, pointed cat ear with a hollow front
  const px = ax - 0.70, py = y - 0.44, u = px * 0.93 + py * -0.36, v = px * 0.36 + py * 0.93; const d = Math.max(Math.abs(u) * 0.90 + v * 0.46 - 0.33, -v - 0.25), t = Math.abs(z + 0.02 + v * 0.10) - (0.17 - v * 0.14); return Math.hypot(Math.max(d + 0.05, 0), Math.max(t + 0.05, 0)) - 0.05 + Math.min(Math.max(d, t) + 0.05, 0); };
const meowHead = (x, y, z) => { const ax = Math.abs(x);
  let d = S.ell(x, y, z, 1.10, 0.80, 0.80); d = S.un(d, S.ell(ax - 0.66, y + 0.26, z - 0.08, 0.52, 0.42, 0.52), 0.16);                      // wide cheeks
  [[1.24, -0.12, 0.16], [1.28, -0.34, 0.17], [1.14, -0.54, 0.16]].forEach(([a, b, r]) => { d = S.un(d, S.cap(ax, y, z, 0.80, b * 0.8, 0.05, a, b - 0.06, -0.02, r, 0.035), 0.08); });  // cheek tufts
  d = S.un(d, S.ell(ax - 0.20, y + 0.19, z - 0.72, 0.25, 0.19, 0.20), 0.05); d = S.un(d, S.ell(x, y + 0.56, z - 0.52, 0.26, 0.16, 0.20), 0.08);   // muzzle and chin
  d = S.un(d, S.cap(ax, y, z, 0.16, 0.20, 0.80, 0.70, 0.50, 0.58, 0.115, 0.085), 0.05);                                                  // angry brow
  let e = triEar(ax, y, z); if (x > 0) e = Math.max(e, 0.13 - Math.hypot(x - 1.02, y - 0.72));                                           // one torn ear
  return S.un(d, e, 0.09); };
export function buildMeow() {
  const W = [1, 0.965, 0.90], PK = rgb(0xd9738a), TB = rgb(0xa35a24), CH = rgb(0x4a2412), root = new T.Group(), mat = puffMat(), P = { root, u: mat.userData.u };
  const mesh = (f, lo, hi, h, paint) => { const m = new T.Mesh(sculpt(f, lo, hi, h, paint || ((x, y, z, o) => { mixc(o, W, 1); o[3] = -1; })), mat); m.frustumCulled = false; m.castShadow = true; return m; };
  const stripe = (v, w) => Math.max(-1, 1 - Math.abs(v) / w), on = v => v * 2 - 1, F = (o, ...m) => { o[3] = Math.max(o[3], Math.min(...m)); };
  P.body = new T.Group(); root.add(P.body);
  P.body.add(mesh((x, y, z) => { const sag = 1.02 + 0.10 * smooth(1.6, 0.2, y) - 0.10 * smooth(1.5, 2.2, y), r = Math.hypot(x, z * 1.10) / sag, a = r - 0.62, b = Math.abs(y - 1.10) - 0.52; let d = Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - 0.46; d += ridge(x, y, z, 0.012);
      [[-0.62, 0.10], [-0.1, 0.0], [0.42, 0.06], [0.80, 0.12]].forEach(([a2, l]) => { d = S.un(d, S.cap(x, y, z, a2, 0.5, 0.76 - Math.abs(a2) * 0.38, a2, 0.16 - l, 0.84 - Math.abs(a2) * 0.38, 0.15, 0.10), 0.10); }); return d; }, [-1.35, -0.2, -1.2], [1.35, 2.3, 1.2], 0.075,
    (x, y, z, o) => { mixc(o, W, 1); const a = Math.atan2(x, z), side = smooth(0.75, 1.1, Math.abs(a)); o[3] = -1; [0.55, 0.98, 1.40].forEach(h => F(o, on(side), stripe(y - h - 0.10 * Math.sin(Math.abs(a) * 2.6) - 0.05, 0.13))); mixc(o, TB, 0.8 * smooth(1.86, 2.02, y)); mixc(o, CH, 0.5 * smooth(0.12, -0.08, y)); }));
  P.legs = [-1, 1].map(s => { const g = new T.Group(); g.position.set(s * 0.56, 0.42, 0.1); g.add(mesh((x, y, z) => { let d = S.sph(x, y, z, 0.40); d = S.un(d, S.ell(x, y + 0.24, z - 0.28, 0.42, 0.26, 0.52), 0.07); [-0.24, 0, 0.24].forEach(t => { d = S.un(d, S.sph(x - t, y + 0.28, z - 0.74 + Math.abs(t) * 0.25, 0.155), 0.035); }); return d; }, [-0.6, -0.65, -0.6], [0.6, 0.6, 1.05], 0.07));
    const c = new Parts(); [-0.24, 0, 0.24].forEach(t => c.add(G.cone(0.055, 0.20, 8), 0x2a2026, { at: [t, -0.33, 0.93 - Math.abs(t) * 0.25], rot: [Math.PI / 2 + 0.35, 0, 0], rough: 0.25 })); const m = new T.Mesh(c.build(), TOY_NOFOG); m.frustumCulled = false; g.add(m); P.body.add(g); return g; });
  P.arms = [-1, 1].map(s => { const g = new T.Group(); g.position.set(s * 0.90, 1.66, 0.12); g.add(mesh((x, y, z) => { let d = S.cap(x, y, z, 0, 0, 0, s * 0.24, -0.66, 0.26, 0.34, 0.30); d = S.un(d, S.ell(x - s * 0.26, y + 0.84, z - 0.36, 0.42, 0.36, 0.38), 0.08); [-0.25, 0, 0.25].forEach(t => { d = S.un(d, S.sph(x - s * 0.26 - t, y + 1.10 - Math.abs(t) * 0.2, z - 0.48, 0.155), 0.035); }); return d + ridge(x, y, z, 0.008); }, [-0.85, -1.42, -0.5], [0.85, 0.45, 0.95], 0.07,
      (x, y, z, o) => { mixc(o, W, 1); o[3] = -1; [-0.18, -0.46].forEach(h => F(o, stripe(y - h, 0.10))); }));
    const b = new Parts().add(G.ball(14, 10), 0xd9627f, { at: [s * 0.26, -0.86, 0.735], sc: [0.17, 0.13, 0.05], rough: 0.4 }); [-1, 0, 1].forEach(k => b.add(G.ball(10, 8), 0xd9627f, { at: [s * 0.26 + k * 0.17, -0.655 - Math.abs(k) * 0.05, 0.70], sc: [0.07, 0.08, 0.04], rough: 0.4 }).add(G.cone(0.055, 0.30, 8), 0x2a2026, { at: [s * 0.26 + k * 0.25, -1.27 + Math.abs(k) * 0.05, 0.58], rot: [Math.PI - 0.35, 0, 0], rough: 0.2 })); const bm = new T.Mesh(b.build(), TOY_NOFOG); bm.frustumCulled = false; g.add(bm); P.body.add(g); return g; });
  P.tail = new T.Group(); P.tail.position.set(0.35, 0.5, -0.80); P.tail.add(mesh((x, y, z) => { let d = 9; [[0, 0, 0, 0.26], [0.42, 0.16, -0.26, 0.25], [0.86, 0.50, -0.30, 0.24], [1.10, 0.98, -0.26, 0.23], [1.12, 1.46, -0.2, 0.22], [0.94, 1.86, -0.12, 0.22], [0.66, 2.08, -0.08, 0.20]].forEach(([a, b, c, r], i, q) => { if (i) { const p = q[i - 1]; d = S.un(d, S.cap(x, y, z, p[0], p[1], p[2], a, b, c, p[3], r), 0.05); } }); return d; }, [-0.4, -0.4, -0.75], [1.5, 2.4, 0.4], 0.075,
      (x, y, z, o) => { mixc(o, W, 1); o[3] = -1; [0.35, 0.80, 1.22, 1.62].forEach(h => F(o, stripe(y - h + (x - 0.9) * 0.2, 0.13))); mixc(o, CH, smooth(1.95, 2.1, y) * 0.8); })); P.body.add(P.tail);
  const h = P.head = new T.Group(); h.position.set(0, 2.62, 0.14); P.body.add(h);
  h.add(mesh(meowHead, [-1.5, -0.95, -0.95], [1.5, 1.35, 1.15], 0.060, (x, y, z, o) => { const ax = Math.abs(x); mixc(o, W, 1);
      const front = smooth(0.0, 0.3, z), v = (ax - 0.70) * 0.36 + (y - 0.44) * 0.93, u = (ax - 0.70) * 0.93 - (y - 0.44) * 0.36, ear = smooth(0.52, 0.66, y) * smooth(0.36, 0.5, ax);
      mixc(o, TB, ear * 0.9); mixc(o, PK, smooth(0.03, -0.03, Math.abs(u) * 0.95 + v * 0.46 - 0.22) * smooth(0.02, 0.10, z) * smooth(0.50, 0.60, y)); mixc(o, CH, ear * smooth(0.30, 0.50, v));
      o[3] = -1; F(o, on(smooth(0.34, 0.46, y)), on(smooth(0.98, 0.78, y)), on(front), Math.max(stripe(x, 0.09), stripe(ax - 0.27 - (y - 0.4) * 0.12, 0.08)), on(1 - ear));                  // tabby M on the forehead
      F(o, on(smooth(0.66, 0.90, ax)), Math.max(stripe(y + 0.08 + (ax - 0.8) * 0.15, 0.085), stripe(y + 0.34 + (ax - 0.8) * 0.2, 0.085)), on(smooth(-0.5, -0.1, z)));
      mixc(o, CH, 0.85 * smooth(0.31, 0.22, Math.hypot((ax - 0.45) * 0.95, y - 0.12)) * front);                                                                                    // sooty eye sockets
      const by = 0.20 + (ax - 0.16) * 0.555; mixc(o, CH, 0.95 * smooth(0.11, 0.05, Math.abs(y - by - 0.05)) * smooth(0.12, 0.2, ax) * smooth(0.80, 0.70, ax) * smooth(0.45, 0.6, z)); }));
  const onFace = (x, y) => { let z = 1.4; for (let i = 0; i < 50; i++) { const d = meowHead(x, y, z); if (d < 0.004) break; z -= d * 0.7; } return z; };
  // Wide toothy grin, cut into the face
  const gy = x => -0.35 + 0.34 * Math.pow(Math.abs(x), 1.7), grin = (x, y) => Math.max(y - gy(x), gy(x) - 0.30 * Math.sqrt(Math.max(0, 1 - (x / 0.74) ** 2)) - y, Math.abs(x) - 0.74);
  h.add(mesh((x, y, z) => Math.max(Math.abs(meowHead(x, y, z)) - 0.022, grin(x, y) * 0.8, 0.2 - z), [-0.9, -0.85, 0.2], [0.9, 0.05, 1.15], 0.022, (x, y, z, o) => { mixc(o, rgb(0x2b0711), 1); mixc(o, rgb(0x8e1f33), smooth(0.26, 0.12, Math.hypot(x, (y + 0.68) * 1.3))); o[3] = 5; }));
  const f = new Parts(), tooth = (x, len, r, up) => { const y = up ? gy(x) - 0.30 * Math.sqrt(Math.max(0, 1 - (x / 0.74) ** 2)) + len * 0.42 : gy(x) - len * 0.42; f.add(G.cone(r, len, 10), 0xfff3d6, { at: [x, y, onFace(x, y) + 0.015], rot: [up ? 0 : Math.PI, 0, 0], sc: [1, 1, 0.7], rough: 0.25, glow: 0.10 }); };
  [-0.60, -0.47, -0.18, -0.06, 0.06, 0.18, 0.47, 0.60].forEach(x => tooth(x, 0.12, 0.055)); [-0.32, 0.32].forEach(x => tooth(x, 0.30, 0.082)); [-0.42, -0.24, -0.12, 0, 0.12, 0.24, 0.42].forEach(x => tooth(x, 0.10, 0.050, true));
  P.eyes = [-1, 1].map(s => { const g = new T.Group(); g.position.set(s * 0.45, 0.11, onFace(s * 0.45, 0.11) - 0.075); g.rotation.set(-0.05, s * 0.42, s * 0.20); const e = new Parts().add(G.ball(28, 18), 0xffb400, { sc: [0.235, 0.185, 0.115], rough: 0.08, glow: 1.5 }).add(G.ball(20, 12), 0xfff06a, { at: [0, -0.03, 0.022], sc: [0.15, 0.115, 0.10], rough: 0.08, glow: 1.5 }).add(G.ball(16, 14), 0x0c0408, { at: [-s * 0.02, 0, 0.055], sc: [0.042, 0.172, 0.072], rough: 0.05 }).add(G.ball(10, 8), 0xffffff, { at: [0.07, 0.065, 0.108], sc: [0.032, 0.030, 0.014], glow: 1.5 }); const m = new T.Mesh(e.build(), TOY_NOFOG); m.frustumCulled = false; g.add(m); h.add(g); return g; });
  f.add(G.extr('mnose', [[-0.125, 0.06], [0.125, 0.06], [0.03, -0.065], [-0.03, -0.065]], 0.06, 0.03), 0xc2506a, { at: [0, -0.045, onFace(0, -0.05) - 0.04], rot: [-0.15, 0, 0], rough: 0.25 });
  [-1, 1].forEach(s => [-1, 0, 1].forEach(k => f.add(G.cap(0.013, 0.95, 6), 0x2a2026, { at: [s * 0.95, -0.17 + k * 0.10, 0.74], rot: [0, -s * 0.42, Math.PI / 2 + s * k * 0.17] })));
  [[-0.76, 0.46, 0.5], [-0.66, 0.40, 0.58]].forEach(([x, y], i) => f.add(G.box(0.24, 0.028, 0.03, 0.01, 1), 0xb3485a, { at: [x + 0.12, -0.12 - i * 0.09, onFace(x + 0.12, -0.12 - i * 0.09)], rot: [0, -0.6, 0.5], rough: 0.5 }));   // claw scars
  const fm = new T.Mesh(f.build(), TOY_NOFOG); fm.frustumCulled = false; h.add(fm);
  const c = new Parts().add(G.tor(0.80, 0.105, 6.2832, 40, 10), 0x1b181f, { at: [0, 1.98, 0.06], rot: [Math.PI / 2 - 0.05, 0, 0], sc: [1.06, 1.0, 1.1], rough: 0.45 }); for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; if (Math.cos(a) > 0.94) continue; c.add(G.cone(0.062, 0.18, 8), 0xc9cdd6, { at: [Math.sin(a) * 0.98, 1.98 - Math.cos(a) * 0.04, 0.06 + Math.cos(a) * 0.92], rot: [Math.PI / 2 * Math.cos(a), 0, -Math.PI / 2 * Math.sin(a)], metal: 0.9, rough: 0.25 }); }
  c.add(G.ball(), 0xd9a02c, { at: [0, 1.80, 1.06], sc: 0.18, metal: 0.9, rough: 0.28, glow: 0.12 }).add(G.box(0.20, 0.035, 0.05, 0.01), 0x1a0f08, { at: [0, 1.77, 1.225] }).add(G.ball(8, 6), 0x1a0f08, { at: [0, 1.72, 1.225], sc: 0.035 }); const cm = new T.Mesh(c.build(), TOY_NOFOG); cm.frustumCulled = false; P.body.add(cm);
  P.haze = v => { P.u.uHaze.value = v; };
  P.animate = (t, { mood = 'idle', slam = 0, dir = 0 }) => {
    const st = t * (mood === 'fight' ? 4.2 : 1.3), b = Math.sin(st);
    P.body.position.y = Math.abs(b) * (mood === 'fight' ? 0.10 : 0.03); P.body.scale.set(1 + 0.02 * Math.sin(st * 2), 1 - 0.022 * Math.sin(st * 2), 1); P.body.rotation.z = b * 0.05;
    P.legs.forEach((l, i) => { l.rotation.x = mood === 'fight' ? Math.sin(st + i * Math.PI) * 0.35 : 0; }); P.tail.rotation.z = Math.sin(t * 2) * 0.22; h.rotation.set(Math.sin(t * 1.4) * 0.05, dir * 0.4, Math.sin(t * 1.1) * 0.06);
    P.arms.forEach((a, i) => { const s = i ? 1 : -1; a.rotation.set(-0.2 - slam * 2.5 + Math.sin(st + i * 3.1) * 0.25, 0, s * (0.12 + slam * 0.25)); });
    const bl = (t % 3.7) < 0.12 ? 0.15 : 1; P.eyes.forEach(e => { e.scale.y = mood === 'ko' ? 0.15 : bl; });
  };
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
  mallow: () => mk('mallow', () => new Parts().add(G.box(1.25, 1.05, 1.25, 0.4, 5), 0xfffaf2, { rough: 0.65, glow: 0.1 }).add(G.ball(14, 10), 0x2a1238, { at: [-0.22, 0.12, 0.6], sc: [0.07, 0.11, 0.05] }).add(G.ball(14, 10), 0x2a1238, { at: [0.22, 0.12, 0.6], sc: [0.07, 0.11, 0.05] }).add(G.ball(10, 8), 0xff9ab8, { at: [-0.38, -0.05, 0.57], sc: [0.09, 0.05, 0.05] }).add(G.ball(10, 8), 0xff9ab8, { at: [0.38, -0.05, 0.57], sc: [0.09, 0.05, 0.05] }).build()),
};
export function makeProp(name) { const m = new T.Mesh(props[name](), TOY); m.castShadow = true; m.frustumCulled = false; return m; }
