// Renderer, bloom and color grading. Started as a copy of the Ghostbarkers engine, without the wet street.
import * as T from '../vendor/three.min.js';

// ---------- Shared uniforms ----------
export const U = {
  uTime: { value: 0 },
  uAmb: { value: new T.Color(1, 1, 1) },   // light in the room: blue and dim at first, warm when it is clean
  uAmbD: { value: new T.Color(1, 1, 1) },  // the same light on the dog, which stays bright when the room goes dim for the show
  uEye: { value: new T.Vector2(0, 0) },   // how far the player's eye has moved from the middle, in meters
  uScroll: { value: 0 },              // meters travelled
  uBend: { value: new T.Vector2(0, 0) }, // the room is straight
  uRes: { value: new T.Vector2(1, 1) },
  uFogColor: { value: new T.Color(0x1a1740) },
  uFogRange: { value: new T.Vector2(400, 900) },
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
  shader.uniforms.uBend = U.uBend; shader.uniforms.uScroll = U.uScroll; shader.uniforms.uSuck = U.uSuck; shader.uniforms.uAmb = U.uAmb; shader.fragmentShader = 'uniform vec3 uAmb;\n' + shader.fragmentShader;
  shader.vertexShader = '#define USE_BEND\n#ifdef USE_SUCK\nuniform vec4 uSuck;\n#endif\n' + BEND_GLSL + shader.vertexShader;
}
T.Material.prototype.onBeforeCompile = function (shader) { if (!this.isMeshDepthMaterial && !this.isShaderMaterial) patchBend(shader); };

const FSQ_V = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }';
const fsMat = (fs, uniforms) => new T.ShaderMaterial({ vertexShader: FSQ_V, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false, blending: T.NoBlending });

export class Engine {
  constructor(container) {
    const r = this.renderer = new T.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false });
    r.outputColorSpace = T.LinearSRGBColorSpace; r.toneMapping = T.NoToneMapping;
    r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.shadowMap.autoUpdate = false;
    r.info.autoReset = false; r.autoClear = false;
    container.appendChild(r.domElement);
    this.scene = new T.Scene();
    this.scene.fog = new T.Fog(0x1a1740, 400, 900);
    this.camera = new T.PerspectiveCamera(55, 1, 0.1, 420);
    this.fx = { aberr: 0, speed: 0, flash: new T.Color(0, 0, 0), sat: 1.0, vig: 1.0, fade: 0 };
    const coarse = matchMedia('(pointer: coarse)').matches;
    this.tier = 2; // 2 full, 1 lighter, 0 lightest
    this.maxDpr = Math.min(window.devicePixelRatio || 1, coarse ? 2 : 1.75);
    this.dpr = this.maxDpr;
    this.noMirror = [];  // objects hidden in the reflection
    this.onTier = () => {};
    const ho = { type: T.HalfFloatType, depthBuffer: false };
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
        c+=(fract(sin(dot(gl_FragCoord.xy+time*60.,vec2(12.9898,78.233)))*43758.5453)-.5)*.018;
        gl_FragColor=vec4(c,1.); }`,
      { t: { value: null }, b: { value: null }, aberr: { value: 0 }, speed: { value: 0 }, vig: { value: 1 }, sat: { value: 1 }, time: { value: 0 }, fade: { value: 0 }, flash: { value: this.fx.flash } });
    this.frames = 0; this.acc = 0;
    this.resize();
    addEventListener('resize', () => this.resize());
  }
  resize(w = innerWidth, h = innerHeight) {
    w = Math.max(1, w); h = Math.max(1, h); this.w = w; this.h = h;
    this.renderer.setPixelRatio(this.dpr); this.renderer.setSize(w, h, true);
    const W = Math.max(2, Math.floor(w * this.dpr)), H = Math.max(2, Math.floor(h * this.dpr));
    this.rt.setSize(W, H); U.uRes.value.set(W, H);
    const k = Math.min(1, 1.5 / this.dpr); let a = W * k | 0, b = H * k | 0;   // the glow is soft anyway, so it never needs the full picture size
    this.mips.forEach((t, i) => { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); t.setSize(a, b); if (i < 5) this.ups[i].setSize(a, b); });
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    this.portrait = w / h < 0.8; this.onResize && this.onResize();
  }
  setTier(t) {
    this.tier = t; U.uLite.value = t < 2 ? 1 : 0; this.rt.samples = t ? 4 : 2; this.rt.dispose();
    this.dpr = this.maxDpr; this.onTier(t); this.resize();
  }
  // This is a calm game that people look at, so sharpness comes before frame rate. A slow phone first gives up a little size
  // (never under 1.5), then some smoothing, then draws a steady 30 frames per second. It starts sharp: timing frames while loading
  // measured phones that had not woken up yet, and left good ones on a blurry picture (2026-12-27).
  due(n) { if (!this.half) return true; if (n - (this.at || 0) < 30) return false; this.at = n; return true; }
  adapt(ms) {
    if (this.fixed || this.half || this.locked || ms > 200) return;
    this.acc += ms; if (++this.frames < 60) return;
    const avg = this.acc / this.frames, low = Math.min(this.maxDpr, 1.5); this.frames = 0; this.acc = 0;
    if (!this.settled) { this.settled = true; return; }   // the first second is never typical
    // If the last drop didn't help, the phone itself is capping the frame rate (battery saver): go back and leave it.
    if (this.before && avg > this.before.avg * 0.93) { this.locked = true; const b = this.before; if (this.tier !== b.tier) this.setTier(b.tier); this.dpr = b.dpr; this.resize(); return; }
    if (avg <= 21) { this.before = null; return; }
    if (this.dpr <= low && this.tier < 1) { this.half = true; return; }
    this.before = { avg, tier: this.tier, dpr: this.dpr };
    if (this.dpr > low) { this.dpr = Math.max(low, this.dpr - 0.25); this.resize(); } else { const d = this.dpr; this.setTier(this.tier - 1); this.dpr = d; this.resize(); }
  }
  // Get every shader ready without blocking the page: the browser builds them side by side while the picture of the room is on screen
  async warm() {
    const r = this.renderer, m = [this.mDown, this.mUp, this.mOut].map(q => { const o = new T.Mesh(this.tri.geometry, q), s = new T.Scene(); s.add(o); return s; });
    r.setRenderTarget(this.rt); const a = [r.compileAsync(this.scene, this.camera)]; r.setRenderTarget(this.mips[0]); a.push(...m.slice(0, 2).map(s => r.compileAsync(s, this.fsCam))); r.setRenderTarget(null); a.push(r.compileAsync(m[2], this.fsCam)); await Promise.all(a);
  }
  pass(mat, target) { this.tri.material = mat; this.renderer.setRenderTarget(target); this.renderer.render(this.fsScene, this.fsCam); }
  render() {
    const r = this.renderer, s = this.scene; r.info.reset();
    s.fog.color.copy(U.uFogColor.value); s.fog.near = U.uFogRange.value.x; s.fog.far = U.uFogRange.value.y;
    // 2. Main picture
    this.sh = (this.sh || 0) + 1; r.shadowMap.needsUpdate = this.tier === 2 || this.sh % 3 === 1;   // on phones shadows move every third frame, nobody sees the difference in a calm room
    r.setRenderTarget(this.rt); r.setClearColor(U.uFogColor.value, 1); r.clear(); r.render(s, this.camera);
    // 3. Bloom
    let src = this.rt;
    this.mips.forEach((m, i) => { const q = this.mDown.uniforms; q.t.value = src.texture; q.px.value.set(1 / src.width, 1 / src.height); q.first.value = i ? 0 : 1; this.pass(this.mDown, m); src = m; });
    for (let i = 4; i >= 0; i--) { const q = this.mUp.uniforms; q.t.value = src.texture; q.b.value = this.mips[i].texture; q.px.value.set(1 / src.width, 1 / src.height); this.pass(this.mUp, this.ups[i]); src = this.ups[i]; }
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
