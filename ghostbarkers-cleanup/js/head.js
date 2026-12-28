// Depth: the picture is a window. Tilt the phone (or move the mouse) and the player's eye moves a little to the side,
// so near things, the room and the city outside slide past each other. Where there is no tilt, the view leans away from the finger.
const { sin, cos, abs, max, min, PI, atan2, asin, tanh } = Math;
export function makeHead(E, ptr, onReady) {
  const fine = matchMedia('(pointer: fine)').matches, still = matchMedia('(prefers-reduced-motion: reduce)').matches, D = window.DeviceOrientationEvent, needs = !still && !fine && !!D && typeof D.requestPermission === 'function';
  let live = 0, roll = 0, pitch = 0, bx = null, by = 0, x = 0, y = 0, on = false, mouse = false, k = 0;
  // Which way is up, seen from the phone. This stays steady when the phone is held upright, where plain angles jump.
  const read = e => { if (e.beta === null || e.gamma === null || e.beta === undefined) return; const b = e.beta * PI / 180, g = e.gamma * PI / 180, ux = -cos(b) * sin(g), uy = sin(b), uz = cos(b) * cos(g), a = ((screen.orientation && screen.orientation.angle) ?? window.orientation ?? 0) * PI / 180, sx = ux * cos(a) - uy * sin(a), sy = ux * sin(a) + uy * cos(a);
    if (abs(sx) > 0.94) return; roll = asin(sx); pitch = atan2(uz, sy); if (bx === null || live <= 0) { bx = roll; by = pitch; } live = 1.5; };
  const start = () => { if (on || still) return; on = true; addEventListener('deviceorientation', read); };
  if (D && !fine && !needs) start();
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') mouse = true; }, { passive: true }); document.addEventListener('pointerleave', () => { mouse = false; });
  return { get x() { return x; }, get y() { return y; }, get needs() { return needs && !on; }, get tilting() { return live > 0; }, read,
    // iPhones ask the player first, and only after a tap
    async ask() { try { if (await D.requestPermission() === 'granted') start(); } catch (e) {} onReady && onReady(on); return on; },
    // size: how far the eye may go, in meters
    update(dt, t, size) { live = max(0, live - dt); let tx = 0, ty = 0; if (still) { x = y = 0; return; }
      if (live > 0) { const q = min(1, dt * 0.22); let dp = pitch - by; dp = atan2(sin(dp), cos(dp)); bx += (roll - bx) * q; by += dp * q * 1.4; tx = tanh((roll - bx) * 4.2); ty = -tanh(dp * 3.6); }   // the middle follows slowly, so any way of holding the phone is fine
      else if (mouse || ptr.on) { tx = -ptr.nx * (mouse && !ptr.on ? 0.9 : 0.8); ty = -ptr.ny * 0.6; }
      tx += sin(t * 0.23) * 0.16; ty += sin(t * 0.17 + 1) * 0.12; const s = 1 - Math.exp(-dt * (live > 0 ? 7 : 1.9)); k += (size - k) * (1 - Math.exp(-dt * 2)); x += (tx * k - x) * s; y += (ty * k * 0.42 - y) * s; } };
}
