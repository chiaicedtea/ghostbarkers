// The way in: the camera follows the dog down the hall and through the door, where the cat ghosts are busy.
// One gets the dog right on the head. It turns around, shakes it off, and the camera pulls back to the whole room.
import * as T from '../vendor/three.min.js';
import { canvas, seeded, paw } from './kit.js';
import { smooth } from './mesher.js';
const { sin, cos, PI, min, max, abs, atan2 } = Math, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), clamp = x => max(0, min(1, x)), ease = k => k * k * (3 - 2 * k);
const DOOR = 7.3, X = -0.28;   // where the hall ends and the room begins, and the middle of the door

// The hall: a warm wall with a cat-eared door, seen for two seconds
const hallTex = () => canvas(1024, 1024, (x, W, H) => { let g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1c1020'); g.addColorStop(0.6, '#4a2436'); g.addColorStop(1, '#2a1424'); x.fillStyle = g; x.fillRect(0, 0, W, H); const Q = seeded(4); for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(255,205,150,${i % 2 ? 0.020 : 0.045})`; x.fillRect(i * 26, 0, 13, 700); }
  x.fillStyle = 'rgba(255,205,150,.14)'; for (let j = 0; j < 6; j++) for (let i = 0; i < 9; i++) paw(x, i * 122 + (j % 2) * 61, j * 116 + 40, 15);
  x.fillStyle = '#3a1c28'; x.fillRect(0, 700, W, 324); x.fillStyle = '#6d3f38'; x.fillRect(0, 692, W, 16); for (let i = 0; i < 8; i++) { x.strokeStyle = 'rgba(255,200,150,.16)'; x.lineWidth = 5; x.strokeRect(i * 134 + 14, 736, 104, 210); }
  [235, 789].forEach(a => { g = x.createRadialGradient(a, 420, 8, a, 420, 230); g.addColorStop(0, 'rgba(255,214,140,.95)'); g.addColorStop(0.10, 'rgba(255,190,110,.55)'); g.addColorStop(1, 'rgba(255,170,90,0)'); x.fillStyle = g; x.fillRect(a - 230, 190, 460, 460); x.fillStyle = '#ffe6b0'; x.beginPath(); x.moveTo(a - 24, 440); x.lineTo(a + 24, 440); x.lineTo(a + 15, 385); x.lineTo(a - 15, 385); x.fill(); x.fillStyle = '#c98f3e'; x.fillRect(a - 7, 440, 14, 44); });
  const door = (o, c) => { x.fillStyle = c; x.beginPath(); x.moveTo(512 - 160 - o, H); x.lineTo(512 - 160 - o, 505 - o); x.arc(512, 505 - o * 0.2, 160 + o, PI, 0); x.lineTo(512 + 160 + o, H); x.fill(); };
  [-1, 1].forEach(s => { [['#1b1024', 76, 12], ['#c98f3e', 64, 0], ['#f3a0b4', 36, -14]].forEach(([c, w, u]) => { x.fillStyle = c; x.beginPath(); x.moveTo(512 + s * (112 - w), 345); x.lineTo(512 + s * (142 + u * 0.4), 228 - u); x.lineTo(512 + s * (112 + w), 400); x.fill(); }); });
  door(46, '#1b1024'); door(36, '#c98f3e'); door(24, '#f0c878'); door(10, '#8a5034'); x.globalCompositeOperation = 'destination-out'; door(0, '#000'); });
const floorTex = () => canvas(512, 512, (x, W) => { x.fillStyle = '#2a1622'; x.fillRect(0, 0, W, W); for (let i = 0; i < 9; i++) { x.fillStyle = i % 2 ? 'rgba(255,190,130,.05)' : 'rgba(0,0,0,.14)'; x.fillRect(i * 58, 0, 56, W); } x.fillStyle = '#7c2f47'; x.fillRect(160, 0, 192, W); x.fillStyle = '#e9c98f'; x.fillRect(168, 0, 6, W); x.fillRect(338, 0, 6, W); x.fillStyle = 'rgba(243,220,178,.75)'; for (let i = 0; i < 4; i++) paw(x, 256, 70 + i * 128, 30); const g = x.createLinearGradient(0, 0, 0, W); g.addColorStop(0, 'rgba(10,4,16,0)'); g.addColorStop(1, 'rgba(10,4,16,.8)'); x.fillStyle = g; x.fillRect(0, 0, W, W); });
const spillTex = () => canvas(128, 256, (x, W, H) => { const g = x.createLinearGradient(0, H, 0, 0); g.addColorStop(0, 'rgba(255,190,110,.55)'); g.addColorStop(1, 'rgba(255,190,110,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(34, H); x.lineTo(94, H); x.lineTo(126, 0); x.lineTo(2, 0); x.fill(); });

export function makeOpening(scene) {
  let hall = null, spill = null; const shot = { eye: V(), at: V(), half: 0.40, min: 0.36 }, me = { shot, k: 0, long: true, S: 0, get hall() { return hall; } };
  const build = () => { hall = new T.Group(); const w = new T.Mesh(new T.PlaneGeometry(7.6, 7.6), new T.MeshBasicMaterial({ map: hallTex(), alphaTest: 0.5 })); w.position.set(X, 3.8, DOOR); const f = new T.Mesh(new T.PlaneGeometry(7.6, 6), new T.MeshBasicMaterial({ map: floorTex() })); f.rotation.x = -PI / 2; f.position.set(X, 0.03, DOOR + 3); hall.add(w, f); spill = new T.Mesh(new T.PlaneGeometry(4.6, 4.2), new T.MeshBasicMaterial({ map: spillTex(), transparent: true, depthWrite: false, blending: T.AdditiveBlending })); spill.rotation.x = -PI / 2; spill.position.set(X, 0.045, DOOR - 2.1); spill.renderOrder = 2; scene.add(hall, spill); };
  const A = V(0.02, 0, 9.3), B = V(-0.92, 0, 3.35), FACE = atan2(B.x - A.x, B.z - A.z);
  // S: seconds before the first ghost sets off. The walk is longer the first time.
  return Object.assign(me, {
    start(long, wide) { shot.min = wide ? 0.47 : 0.36; if (!hall) build(); me.long = long; me.S = long ? 1.6 : 0.4; me.k = 1; me.step = 0; me.said = me.hit = me.shook = false; hall.visible = spill.visible = true; },
    stop() { me.k = 0; if (hall) hall.visible = spill.visible = false; },
    // d: the dog's place and where it looks. on: what happens at each moment
    update(dt, t, d, on) { const S = me.S, t1 = S + 0.80, from = me.long ? 0 : 0.52, u = clamp(t / t1), q = from + (1 - from) * (1 - (1 - u) ** 1.5), hit = S + 3.1, turn = S + 3.35, back = S + 3.8;
      d.pos.lerpVectors(A, B, q); d.pose = u < 0.97 ? 'run' : t > turn + 0.25 && t < turn + 1.9 ? 'lose' : 'idle'; d.speed = 0.55 * (1 - u * 0.4);
      if (u < 0.97 && (me.step -= dt) < 0) { me.step = 0.15; on.pat(); }
      if (u >= 0.97 && !me.said) { me.said = true; on.see(); } if (t > hit && !me.hit) { me.hit = true; on.hit(); } if (t > turn + 0.45 && !me.shook) { me.shook = true; on.shake(); }
      const to = t < turn ? FACE + (u < 1 ? 0 : sin((t - t1) * 2.6) * 0.28) : 0.30; let r = atan2(sin(to - d.yaw), cos(to - d.yaw)); if (t >= turn && abs(r) > 2.6) r = abs(r); d.yaw += r * (1 - Math.exp(-dt * (t < turn ? 9 : 8)));
      if (t < dt * 2) d.yaw = FACE;
      { const s = ease(clamp((q - 0.6) / 0.4)); d.trap.set(d.pos.x + 0.78 + (1.22 - B.x - 0.78) * s, 0, d.pos.z + 0.25 * (1 - s) - 0.05 * s); d.roll = -0.45 * s; }   // the trap rolls along beside it
      // behind the shoulder, a little lower once the dog has stopped, then slowly round to its face
      const rest = smooth(0.7, 1.1, u + max(0, t - t1)), e = shot.eye, z = max(d.pos.z + 2.75 + rest * 0.35, 6.0); e.set(d.pos.x + 0.42 + rest * 0.30, 1.42 + rest * 0.25 + sin(t * 6.5) * 0.020 * (1 - rest), z); shot.at.set(d.pos.x + 0.30 + rest * 0.30, 1.15 + rest * 0.62, d.pos.z - 2.4);
      const c = ease(clamp((t - hit) / 0.9)); shot.at.lerp(V(d.pos.x + 0.18, 0.95, d.pos.z), c); e.z -= c * 0.15; me.k = 1 - ease(clamp((t - back) / 2.3)); if (hall.visible && e.z < DOOR - 0.05) hall.visible = false; spill.material.opacity = clamp(me.k * 1.5) * (hall.visible ? 1 : 0.8); spill.visible = me.k > 0.01; } });
}
