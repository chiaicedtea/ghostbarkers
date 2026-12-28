// The proton beam: a rope of light that hangs behind the finger, curls, crackles and drinks up slime.
// The rope is real (a chain of points on springs), so quick strokes bend it and letting go makes it whip back into the pack.
import * as T from '../vendor/three.min.js';
import { U } from './engine.js';
const { sin, cos, max, min, random, PI } = Math, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), N = 14;
const HUE = `vec3 hue(float h){ return .5+.5*cos(6.2832*(h+vec3(0.,.33,.67))); }
float h1(float n){ return fract(sin(n*127.1)*43758.5); } float n1(float x){ float i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(h1(i),h1(i+1.),f)*2.-1.; }`;

export function makeBeam(scene) {
  const P = Array.from({ length: N }, () => V()), W = P.map(() => V()), A = V(), B = V(), C = V(), goal = V(), tmp = V(), side = V(), up = V(), dir = V(); let k = 0, eat = 0, hueT = 0, was = false, gulp = 0;
  const u = { uP: { value: P }, uK: { value: 0 }, uT: U.uTime, uE: { value: 0 }, uH: { value: 0 }, uG: { value: 0 } };
  const base = { transparent: true, depthWrite: false, depthTest: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor };   // light, plus a little shade under it, so the colours also read on bright slime
  const rope = new T.Mesh(new T.PlaneGeometry(1, 1, 72, 1), new T.ShaderMaterial({ ...base, uniforms: u, vertexShader: `varying vec2 q; uniform vec3 uP[${N}]; uniform float uE;
    vec3 at(float t){ float x=clamp(t,0.,1.)*${N - 1}.; int i=int(min(floor(x),${N - 2}.)); float f=x-float(i); vec3 a=uP[max(i-1,0)],b=uP[i],c=uP[i+1],d=uP[min(i+2,${N - 1})]; return .5*(2.*b+(c-a)*f+(2.*a-5.*b+4.*c-d)*f*f+(3.*b-a-3.*c+d)*f*f*f); }
    void main(){ q=vec2(position.x+.5,position.y*2.); vec3 p=at(q.x),t=normalize(at(q.x+.02)-at(q.x-.02)+vec3(0.,1e-5,0.)),s=normalize(cross(t,cameraPosition-p)); p+=s*q.y*(.24+.22*sin(q.x*3.1416)+.10*q.x*q.x); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: `varying vec2 q; uniform float uK,uT,uE,uH,uG;\n${HUE}
    float line(float y,float w){ return w*w/(y*y+w*w); }
    void main(){ float x=q.x,y=q.y,env=sin(min(x*1.25,1.)*3.1416*.5); vec3 warm=vec3(1.,.50,.16),cool=mix(vec3(.25,.85,1.),hue(uH)*.9+.1,.55);
      float w0=(n1(x*5.-uT*5.)*.08+n1(x*13.-uT*9.)*.04)*env, d0=abs(y-w0), wd0=.13+.03*n1(x*9.-uT*7.);
      vec3 c=warm*exp(-y*y*6.)*.16; float sh=exp(-y*y*4.5)*.50; float b0=smoothstep(wd0,wd0*.7,d0); c=mix(c,mix(vec3(.95,.26,.06),vec3(1.,.66,.20),smoothstep(wd0,.03,d0)),b0); c=mix(c,vec3(1.,.93,.72),smoothstep(.055,.025,d0)); sh=max(sh,b0*.95);
      // two ribbons that wind around the core, one in front while the other is behind
      for(int i=0;i<2;i++){ float f=float(i)*3.1416,a=x*12.-uT*4.4+f, yy=sin(a)*(.56+.10*sin(x*5.+uT))*env, fr=.5+.5*cos(a), wd=.05+.07*fr, d=abs(y-yy); vec3 k=i==0?mix(vec3(.05,.62,.95),hue(uH)*.8,.35):mix(vec3(.92,.10,.52),hue(uH+.45)*.8,.25); float front=step(.5,fr)+step(fr,.5)*step(wd0*.8,d0), b=smoothstep(wd,wd*.7,d)*front; c+=k*exp(-d*d*50.)*.14; c=mix(c,vec3(.10,.03,.20),smoothstep(wd*1.45,wd*1.1,d)*front*.55); c=mix(c,k*(.55+.50*fr),b); c=mix(c,vec3(1.),smoothstep(wd*.34,wd*.12,abs(y-yy-wd*.25))*fr*.65*b); sh=max(sh,smoothstep(wd*1.45,wd*1.1,d)*.92); }
      // soft lightning that wanders, it never flashes
      float z=(n1(x*9.+uT*2.3)*.62+n1(x*23.-uT*3.7)*.30+n1(x*51.+uT*4.)*.10)*env; c+=mix(cool,vec3(1.),.2)*line(y-z,.012)*(.45+.45*n1(uT*1.7+x*3.));
      // gulps of light running home to the pack
      float g=fract(x*2.2+uT*1.5); c+=mix(cool,vec3(1.),.3)*exp(-pow((g-.5)*7.,2.))*exp(-y*y*40.)*(.10+uE*.4);
      float m=smoothstep(1.,.6,abs(y))*smoothstep(0.,.05,x)*smoothstep(1.,.94,x); gl_FragColor=vec4(c*m*uK*(.85+uG*.25),sh*m*uK); }` }));
  // where it touches: a slow whirlpool of light
  const s = { uK: u.uK, uT: U.uTime, uE: u.uE, uH: u.uH, uC: { value: B }, uS: { value: 0.5 } }, pool = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ ...base, uniforms: s, vertexShader: 'varying vec2 q; uniform vec3 uC; uniform float uS; void main(){ q=position.xy; vec4 p=viewMatrix*vec4(uC,1.); p.xy+=q*uS; gl_Position=projectionMatrix*p; }',
    fragmentShader: `varying vec2 q; uniform float uK,uT,uE,uH;\n${HUE}
    void main(){ float r=length(q); if(r>1.) discard; float a=atan(q.y,q.x),f=1.-r; vec3 cool=mix(vec3(.25,.85,1.),hue(uH)*.9+.1,.55),warm=vec3(1.,.58,.22);
      float L=log(r+.05), s1=smoothstep(.35,.95,sin(a*3.+L*5.+uT*6.)),s2=smoothstep(.55,1.,sin(a*2.+L*4.+uT*4.2+2.)); float rim=smoothstep(.055,.0,abs(r-.74-.035*sin(a*5.+uT*3.)-.02*sin(a*9.-uT*4.)));
      vec3 c=mix(vec3(.05,.55,.92),hue(uH)*.8,.35)*s1*smoothstep(.9,.2,r)*.9; c=mix(c,vec3(.92,.12,.52),s2*smoothstep(.75,.2,r)*.8); c=mix(c,vec3(1.,.50,.12),exp(-r*r*26.)); c=mix(c,vec3(1.,.94,.75),exp(-r*r*130.)); c+=cool*rim*(.40+.4*uE);
      float m=uK*(.55+.45*uE)*smoothstep(1.,.8,r); gl_FragColor=vec4(c*m,m*max(.40*smoothstep(1.,.3,r),max(s1,s2)*.7*smoothstep(.9,.2,r))); }` }));
  [rope, pool].forEach((m, i) => { m.frustumCulled = false; m.renderOrder = 7 + i * 0.1; m.visible = false; scene.add(m); });
  const at = (f, o = V()) => { const x = max(0, min(1, f)) * (N - 1), i = min(N - 2, x | 0); return o.copy(P[i]).lerp(P[i + 1], x - i); };
  return { at, end: B, get k() { return k; }, get hue() { return hueT; }, gulp() { gulp = 1; },
    // where a bit of slime is on its way home: f 1 at the finger, 0 in the pack. It winds around the rope.
    wind(f, ph, r, o) { at(f, o); at(f + 0.04, tmp).sub(o); dir.copy(tmp).normalize(); side.set(-dir.y, dir.x, 0).normalize(); up.crossVectors(dir, side); const a = ph + f * 11, w = r * sin(min(1, f * 1.6) * PI * 0.5); return o.addScaledVector(side, cos(a) * w).addScaledVector(up, sin(a) * w); },
    update(dt, t, on, muzzle, hit, got) {
      A.copy(muzzle); if (on && !was && k < 0.05) { B.copy(muzzle); P.forEach((p, i) => { p.copy(muzzle); W[i].set(0, 0, 0); }); } was = on;
      goal.copy(on ? hit : muzzle); B.lerp(goal, 1 - Math.exp(-dt * (on ? 26 : 9))); k += ((on ? 1 : 0) - k) * (1 - Math.exp(-dt * (on ? 14 : 7))); eat += (min(1, got / 9) - eat) * (1 - Math.exp(-dt * 7)); hueT = (hueT + dt * (0.02 + eat * 0.10)) % 1; gulp = max(0, gulp - dt * 3);
      const vis = k > 0.015; rope.visible = pool.visible = vis; if (!vis) return; C.copy(A).lerp(B, 0.45); C.y += 0.32 * A.distanceTo(B) * 0.32 + 0.12; C.z += 0.35;
      const n = max(1, Math.ceil(dt * 90)), h = dt / n; for (let j = 0; j < n; j++) for (let i = 0; i < N; i++) { const f = i / (N - 1), e = sin(f * PI); goal.copy(A).multiplyScalar((1 - f) * (1 - f)).addScaledVector(C, 2 * f * (1 - f)).addScaledVector(B, f * f); goal.x += sin(t * 2.1 + f * 6) * 0.07 * e; goal.y += sin(t * 2.7 + f * 8 + 1) * 0.06 * e;
        if (i === 0 || i === N - 1) { P[i].copy(goal); continue; } const st = 620 - 480 * e; W[i].addScaledVector(tmp.copy(goal).sub(P[i]), st * h).multiplyScalar(Math.exp(-h * 11)); P[i].addScaledVector(W[i], h); }
      u.uK.value = k; u.uE.value = eat; u.uH.value = hueT; u.uG.value = gulp; s.uS.value = (0.48 + 0.22 * eat + 0.10 * gulp) * (0.6 + 0.4 * k); } };
}
