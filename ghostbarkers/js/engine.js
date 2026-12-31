// Renderer, curved world, wet-street reflections, bloom and color grading.
import * as T from '../vendor/three.min.js';

// ---------- Shared uniforms ----------
export const U = {
  uTime: { value: 0 },
  uScroll: { value: 0 },              // meters travelled
  uBend: { value: new T.Vector2(0.0, 0.0011) }, // sideways and downward world curve
  uMirror: { value: null },
  uRes: { value: new T.Vector2(1, 1) },
  uFogColor: { value: new T.Color(0x1a1740) },
  uFogRange: { value: new T.Vector2(40, 190) },
  uGlowA: { value: new T.Color(0x3affd8) },  // district accent colors
  uGlowB: { value: new T.Color(0xff8a3c) },
  uDistrict: { value: new T.Vector3(1, 0, 0) },
  uPlace: { value: 0 },               // which part of New York this round is in: 0 Manhattan, 1 Chinatown, 2 Coney Island
  uSuck: { value: new T.Vector4(0, 0, 0, 0) },  // ghost trap: where it is, and how far the giant cat has been pulled in (0 to 1)
  uMist: { value: new T.Color() },    // colour of the low mist at the far end of the street
  uLite: { value: 0 },                // 1 on phones: fewer reads for the wet street
  uFlash: { value: new T.Vector4(0, 0, 0, 0) }, // rgb + strength of blaster light on the street
};
// Low mist: thick at street level, gone by the second floor, and only far ahead so the lanes stay clear. Height, distance, metres along the street.
export const MIST = `uniform vec3 uMist; float mistAt(float y,float d,float s){ return exp(-max(y,0.)*.42)*smoothstep(22.,105.,d)*(.50+.14*sin(s*.11+uTime*.35)*sin(s*.047-uTime*.22)); }`;
export const LOOP = 280; // city repeats (with range rules) every LOOP meters

export const BEND_GLSL = /* glsl */`
uniform vec2 uBend; uniform float uScroll;
vec3 bendWorld(vec3 p){ float d=min(p.z,0.0); float q=d*d; p.y-=q*uBend.y; p.x+=q*uBend.x; return p; }
float wrapZ(float z){ return mod(z+uScroll, ${LOOP.toFixed(1)}) - ${(LOOP - 26).toFixed(1)}; }
`;
// Every built-in material gets the curved world. Shadow depth stays straight on purpose.
T.ShaderChunk.project_vertex = /* glsl */`
vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
  mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelMatrix * mvPosition;
#ifdef USE_SCROLL
  { float iz = instanceMatrix[3].z; float nz = wrapZ(iz); float s = uScroll - nz;
    mvPosition.z += nz - iz;
    if (s < uRange.x || s > uRange.y) mvPosition = vec4(0.0,-9999.0,0.0,1.0); }
#endif
#ifdef USE_SUCK
  if (uSuck.w > 0.0) { vec3 o = mvPosition.xyz - uSuck.xyz; float k = clamp(uSuck.w * 1.72 - length(o) / 18.0, 0.0, 1.0); k = k * k * (3.0 - 2.0 * k);
    float a = k * k * 4.5, c = cos(a), s = sin(a); o.xz = mat2(c, s, -s, c) * o.xz * pow(1.0 - k, 1.6); o.y *= 1.0 - k; mvPosition.xyz = uSuck.xyz + o; }
#endif
#ifdef USE_BEND
  mvPosition.xyz = bendWorld(mvPosition.xyz);
#endif
mvPosition = viewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;
`;
export function patchBend(shader) {
  shader.uniforms.uBend = U.uBend; shader.uniforms.uScroll = U.uScroll; shader.uniforms.uSuck = U.uSuck;
  shader.vertexShader = '#define USE_BEND\n#ifdef USE_SUCK\nuniform vec4 uSuck;\n#endif\n' + BEND_GLSL + shader.vertexShader;
}
T.Material.prototype.onBeforeCompile = function (shader) { if (!this.isMeshDepthMaterial && !this.isShaderMaterial) patchBend(shader); };

const FSQ_V = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }';
const fsMat = (fs, uniforms) => new T.ShaderMaterial({ vertexShader: FSQ_V, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false, blending: T.NoBlending });

// Picture quality, lightest first. px: sharpness, mp: most megapixels drawn (a tablet has far more to fill than a phone), lean: no shadow pass, simpler street, less glow, small street props only nearby.
const LEVELS = [
  { tier: 0, px: 0.6, mp: 0.36, lean: 1 }, { tier: 0, px: 0.8, mp: 0.5, lean: 1 }, { tier: 0, px: 1, mp: 0.7, lean: 1 }, { tier: 0, px: 1.1, mp: 0.9 },
  { tier: 1, px: 1.15, mp: 1.1 }, { tier: 1, px: 1.4, mp: 1.6 }, { tier: 2, px: 2, mp: 9 }];
// First guess from what the browser says about the device. The speed test on the loading screen then corrects it, up or down.
function guessLevel(coarse) {
  if (!coarse) return 6; const n = navigator, ua = n.userAgent, pad = /iPad/.test(ua) || (/Macintosh/.test(ua) && n.maxTouchPoints > 1), os = +((/ OS (\d+)_/.exec(ua) || /Version\/(\d+)/.exec(ua) || [])[1] || 99);
  if (pad) return os < 17 ? 2 : os < 19 ? 3 : 5;   // iPads that stopped getting updates have the oldest chips
  return (n.deviceMemory || 8) <= 2 || (n.hardwareConcurrency || 8) <= 2 ? 3 : 5;
}

export class Engine {
  constructor(container) {
    const r = this.renderer = new T.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false });
    r.outputColorSpace = T.LinearSRGBColorSpace; r.toneMapping = T.NoToneMapping;
    r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.shadowMap.autoUpdate = false;
    r.info.autoReset = false; r.autoClear = false;
    container.appendChild(r.domElement);
    this.scene = new T.Scene();
    this.scene.fog = new T.Fog(0x1a1740, 40, 190);
    this.camera = new T.PerspectiveCamera(55, 1, 0.1, 420);
    this.fx = { aberr: 0, speed: 0, flash: new T.Color(0, 0, 0), sat: 1.0, vig: 1.0, fade: 0 };
    const coarse = matchMedia('(pointer: coarse)').matches;
    this.top = coarse ? 5 : 6; this.level = guessLevel(coarse); this.tier = 2; // 2 full, 1 lighter, 0 lightest
    this.maxDpr = Math.min(window.devicePixelRatio || 1, coarse ? 2 : 1.75);
    this.dpr = 1; this.lean = false; this.cost = 99; this.onSettle = () => {};
    this.noMirror = [];  // objects hidden in the reflection
    this.onTier = () => {};
    const ho = { type: T.HalfFloatType, depthBuffer: false };
    this.mirror = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter });
    U.uMirror.value = this.mirror.texture;
    this.rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 });
    this.mips = Array.from({ length: 6 }, () => new T.WebGLRenderTarget(4, 4, ho));
    this.ups = Array.from({ length: 5 }, () => new T.WebGLRenderTarget(4, 4, ho));
    this.fsScene = new T.Scene(); this.fsCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    g.setAttribute('uv', new T.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
    this.tri = new T.Mesh(g, null); this.tri.frustumCulled = false; this.fsScene.add(this.tri);
    this.mDown = fsMat(`uniform sampler2D t; uniform vec2 px; uniform float first; varying vec2 vUv;
      vec3 s(vec2 o){ vec3 c=min(texture2D(t,vUv+o*px).rgb,vec3(40.)); if(first>.5){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.75,1.7,l); c/=1.+l*.06; } return c; }
      void main(){ vec3 c=s(vec2(0))*.25; c+=(s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.125;
        c+=(s(vec2(-2,0))+s(vec2(2,0))+s(vec2(0,-2))+s(vec2(0,2)))*.0625; gl_FragColor=vec4(c,1.); }`,
      { t: { value: null }, px: { value: new T.Vector2() }, first: { value: 0 } });
    this.mUp = fsMat(`uniform sampler2D t,b; uniform vec2 px; uniform float k; varying vec2 vUv;
      void main(){ vec3 c=texture2D(t,vUv).rgb*.25;
        c+=(texture2D(t,vUv+px*vec2(1,0)).rgb+texture2D(t,vUv-px*vec2(1,0)).rgb+texture2D(t,vUv+px*vec2(0,1)).rgb+texture2D(t,vUv-px*vec2(0,1)).rgb)*.125;
        c+=(texture2D(t,vUv+px).rgb+texture2D(t,vUv-px).rgb+texture2D(t,vUv+px*vec2(1,-1)).rgb+texture2D(t,vUv+px*vec2(-1,1)).rgb)*.0625;
        gl_FragColor=vec4(texture2D(b,vUv).rgb+c*k,1.); }`,
      { t: { value: null }, b: { value: null }, px: { value: new T.Vector2() }, k: { value: 0.9 } });
    this.mOut = fsMat(`uniform sampler2D t,b; uniform float aberr,speed,vig,sat,time,fade; uniform vec3 flash; varying vec2 vUv;
      vec3 aces(vec3 x){ mat3 a=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777); mat3 o=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);
        x=a*x; x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081); return clamp(o*x,0.,1.); }
      void main(){ vec2 d=vUv-vec2(.5,.52); float r=dot(d,d); vec3 c;
        float mb=speed*smoothstep(.07,.42,r); if(mb>.03){ c=vec3(0); float w=0.; float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5);
          for(int i=0;i<5;i++){ float k=(float(i)+j)/5.; float s=1.-k*mb*.16; c+=texture2D(t,vec2(.5,.52)+d*s).rgb; w+=1.; } c/=w; }
        else c=texture2D(t,vUv).rgb;
        if(aberr>.01){ float a=aberr*.03*(r+.05); c.r=texture2D(t,vUv-d*a*2.).r; c.b=texture2D(t,vUv+d*a*2.).b; }
        c+=texture2D(b,vUv).rgb*.17; c+=flash;
        c=aces(c*1.28); float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,sat);
        c=pow(max(c,0.),vec3(1./2.2)); c=mix(c,c*c*(3.-2.*c),.48); c*=mix(vec3(.90,1.,1.06),vec3(1.04,1.,.94),smoothstep(.1,.7,l));
        c*=1.-smoothstep(.12,.62,r)*.62*vig; c*=1.-fade;
        c+=(fract(sin(dot(gl_FragCoord.xy+time*60.,vec2(12.9898,78.233)))*43758.5453)-.5)*.036;
        gl_FragColor=vec4(c,1.); }`,
      { t: { value: null }, b: { value: null }, aberr: { value: 0 }, speed: { value: 0 }, vig: { value: 1 }, sat: { value: 1 }, time: { value: 0 }, fade: { value: 0 }, flash: { value: this.fx.flash } });
    this.frames = 0; this.acc = 0;
    this.setLevel(this.level);
    addEventListener('resize', () => this.resize());
  }
  resize(w = innerWidth, h = innerHeight) {
    w = Math.max(1, w); h = Math.max(1, h); this.w = w; this.h = h;
    this.renderer.setPixelRatio(this.dpr); this.renderer.setSize(w, h, true);
    const W = Math.max(2, Math.floor(w * this.dpr)), H = Math.max(2, Math.floor(h * this.dpr));
    this.rt.setSize(W, H); U.uRes.value.set(W, H);
    const m = this.tier === 2 ? 0.5 : 0.3; this.mirror.setSize(Math.max(2, W * m | 0), Math.max(2, H * m | 0));
    let a = W, b = H;
    this.mips.forEach((t, i) => { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); t.setSize(a, b); if (i < 5) this.ups[i].setSize(a, b); });
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    this.portrait = w / h < 0.8; this.onResize && this.onResize();
  }
  setLevel(n) {
    this.level = n = Math.max(0, Math.min(this.top, n)); const L = LEVELS[n], t = L.tier, was = this.tier;
    if (t !== was) { this.tier = t; this.rt.samples = t === 2 ? 4 : t === 1 ? 2 : 0; this.rt.dispose(); }
    this.lean = !!L.lean; U.uLite.value = this.lean ? 2 : t < 2 ? 1 : 0; this.bare = false;
    this.dpr = Math.max(0.5, Math.min(this.maxDpr, L.px, Math.sqrt(L.mp * 1e6 / (innerWidth * innerHeight))));
    if (t !== was) this.onTier(t); this.resize();
  }
  // Hands every shader to the graphics driver at once and waits without blocking, so the loading screen keeps moving. The first real picture is quick after that.
  async compile() {
    const r = this.renderer, wait = []; r.setRenderTarget(this.rt); wait.push(r.compileAsync(this.scene, this.camera));
    for (const [m, t] of [[this.mDown, this.mips[0]], [this.mUp, this.ups[0]], [this.mOut, null]]) { this.tri.material = m; r.setRenderTarget(t); wait.push(r.compileAsync(this.fsScene, this.fsCam)); }
    r.setRenderTarget(null); await Promise.race([Promise.all(wait), new Promise(d => setTimeout(d, 15000))]).catch(() => {});
  }
  // On the loading screen: time real frames, and move down (or up, if there is lots of room) until the picture suits this device
  calibrate() {
    const gl = this.renderer.getContext(), px = new Uint8Array(4), time = () => { const t = performance.now(); this.render(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return performance.now() - t; };
    let best = this.top;
    for (let n = 0; n < 3; n++) {
      time(); let ms = time(); if (ms < 45) ms = Math.min(ms, time()); this.cost = ms;   // no need to time a slow device twice
      if (ms > 22 && this.level > 0) { best = this.level - 1; this.setLevel(this.level - (ms > 45 ? 3 : ms > 30 ? 2 : 1)); }
      else if (ms < 9 && this.level < best) this.setLevel(this.level + 1);
      else break;
    }
  }
  // While playing and on the menu: step down if frames come too slowly
  adapt(ms) {
    if (this.fixed || this.locked || ms > 1000) return;
    this.acc += ms; this.frames++; if (this.frames < 45 && !(this.acc > 900 && this.frames > 11)) return;
    const avg = this.acc / this.frames; this.frames = 0; this.acc = 0;
    if (avg <= 18.6) { if (this.from) { this.from = null; this.onSettle(this.level); } return; }
    // Screens show 60 or 30 pictures a second and little in between, so one step down often changes nothing you can measure. Go on to the bottom before judging.
    const from = this.from || (this.from = { avg, level: this.level }), capped = Math.abs(avg - 33.3) < 1 && this.cost < 12;
    if (this.level > 0 && !capped) { this.setLevel(this.level - (avg > 36 ? 2 : 1)); return; }
    // Nothing helped at all: the device itself holds the frame rate down (battery saver). Give the good picture back, or a middle one if this device was slow in the speed test too.
    if (capped || avg > from.avg * 0.93) this.setLevel(this.cost < 12 ? from.level : Math.min(from.level, 3)); else this.onSettle(this.level);
    this.locked = true;
  }
  pass(mat, target) { this.tri.material = mat; this.renderer.setRenderTarget(target); this.renderer.render(this.fsScene, this.fsCam); }
  render() {
    const r = this.renderer, s = this.scene; r.info.reset();
    s.fog.color.copy(U.uFogColor.value); s.fog.near = U.uFogRange.value.x; s.fog.far = U.uFogRange.value.y;
    // 1. Mirror image of the world for the wet street
    if (this.tier > 0 || !this.mirrorCleared) {
      const hid = this.noMirror.filter(o => o.visible); s.traverseVisible(o => { if (o.material && o.material.userData.ink) hid.push(o); }); hid.forEach(o => o.visible = false);
      s.scale.y = -1; r.setRenderTarget(this.mirror); r.setClearColor(U.uFogColor.value, 1); r.clear();
      if (this.tier > 0) { r.render(s, this.camera); }
      s.scale.y = 1; hid.forEach(o => o.visible = true); s.updateMatrixWorld(true);
      this.mirrorCleared = this.tier === 0;
    }
    // 2. Main picture
    if (!this.lean) r.shadowMap.needsUpdate = true;
    else if (!this.bare) { const c = []; s.traverse(o => { if (o.isMesh && o.castShadow) { o.castShadow = false; c.push(o); } }); r.shadowMap.needsUpdate = true; this.unbare = c; this.bare = true; }   // empty the shadow picture once, then leave it: the soft contact shadows stay
    r.setRenderTarget(this.rt); r.setClearColor(U.uFogColor.value, 1); r.clear(); r.render(s, this.camera);
    if (this.unbare) { this.unbare.forEach(o => { o.castShadow = true; }); this.unbare = null; }
    // 3. Bloom
    let src = this.rt;
    const deep = this.lean ? 4 : 6; this.mips.forEach((m, i) => { if (i >= deep) return; const q = this.mDown.uniforms; q.t.value = src.texture; q.px.value.set(1 / src.width, 1 / src.height); q.first.value = i ? 0 : 1; this.pass(this.mDown, m); src = m; });
    for (let i = deep - 2; i >= 0; i--) { const q = this.mUp.uniforms; q.t.value = src.texture; q.b.value = this.mips[i].texture; q.px.value.set(1 / src.width, 1 / src.height); this.pass(this.mUp, this.ups[i]); src = this.ups[i]; }
    // 4. Final color
    const o = this.mOut.uniforms, f = this.fx; o.t.value = this.rt.texture; o.b.value = this.ups[0].texture;
    o.aberr.value = f.aberr; o.speed.value = f.speed; o.vig.value = f.vig; o.sat.value = f.sat; o.time.value = U.uTime.value % 10; o.fade.value = f.fade;
    this.pass(this.mOut, null);
  }
  buildEnv() { // small neon studio used for shiny reflections on eyes, cabs and metal
    const sc = new T.Scene(); const add = (c, k, x, y, z, w, h) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); sc.add(m); };
    const dome = new T.Mesh(new T.SphereGeometry(20, 24, 16), new T.ShaderMaterial({ side: T.BackSide, vertexShader: 'varying vec3 p; void main(){p=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p; void main(){ vec3 c=mix(vec3(.10,.09,.22),vec3(.30,.34,.62),smoothstep(-.1,.9,p.y)); c=mix(c,vec3(.12,.07,.10),smoothstep(0.,-.5,p.y)); gl_FragColor=vec4(c,1.);}' }));
    sc.add(dome);
    add(0xfff0dc, 9, 5, 9, 5, 6, 4); add(0x46ffe0, 5, -10, 3, 0, 3, 7); add(0xff5aa8, 5, 10, 2, -3, 3, 7); add(0xffa04a, 4, 0, 3, -11, 8, 2.5); add(0xbfd4ff, 4, -6, 9, 7, 5, 3);
    const p = new T.PMREMGenerator(this.renderer); const keep = this.renderer.autoClear; this.renderer.autoClear = true;
    this.scene.environment = p.fromScene(sc, 0.03).texture; this.renderer.autoClear = keep; this.scene.environmentIntensity = 0.75;
  }
}
