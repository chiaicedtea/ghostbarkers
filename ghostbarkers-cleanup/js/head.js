// Depth: the picture is a window. Tilt the phone (or move the mouse) and the player's eye moves a little to the side,
// so near things, the room and the city outside slide past each other. Where there is no tilt, the view leans away from the finger.
const { sin, cos, abs, max, min, PI, atan2, asin, tanh } = Math;
export function makeHead(E, ptr) {
  const fine = matchMedia('(pointer: fine)').matches && !/Android/.test(navigator.userAgent), still = matchMedia('(prefers-reduced-motion: reduce)').matches, D = window.DeviceOrientationEvent, can = !still && !fine && !!D && navigator.maxTouchPoints > 0, asks = can && typeof D.requestPermission === 'function';
  let live = 0, roll = 0, pitch = 0, bx = null, by = 0, x = 0, y = 0, on = false, mouse = false, k = 0, heard = false, mx = 0, my = 0;
  // Which way is up, seen from the phone. This stays steady when the phone is held upright, where plain angles jump.
  const read = e => { if (e.beta === null || e.gamma === null || e.beta === undefined) return; const b = e.beta * PI / 180, g = e.gamma * PI / 180, ux = -cos(b) * sin(g), uy = sin(b), uz = cos(b) * cos(g), a = ((screen.orientation && screen.orientation.angle) ?? window.orientation ?? 0) * PI / 180, sx = ux * cos(a) - uy * sin(a), sy = ux * sin(a) + uy * cos(a);
    if (abs(sx) > 0.94) return; heard = true; if (!on) return; roll = asin(sx); pitch = atan2(uz, sy); if (bx === null || live <= 0) { bx = roll; by = pitch; } live = 1.5; };
  if (can) addEventListener('deviceorientation', read);
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { mouse = true; mx = e.clientX / innerWidth * 2 - 1; my = 1 - e.clientY / innerHeight * 2; } }, { passive: true }); document.addEventListener('pointerleave', () => { mouse = false; });
  return { get x() { return x; }, get y() { return y; }, can, get on() { return on; }, get tilting() { return live > 0; }, read,
    // Turns tilting on. iPhones, and newer Chrome on Android, must be asked, and only right after a tap. Answers false when the phone says no.
    async start() { on = true; bx = null; if (asks) try { if (await D.requestPermission() !== 'granted' && !heard) on = false; } catch (e) {} return on; },
    stop() { on = false; live = 0; },
    // size: how far the eye may go, in meters
    update(dt, t, size) { live = max(0, live - dt); let tx = 0, ty = 0; if (still) { x = y = 0; return; }
      if (live > 0) { const q = min(1, dt * 0.22); let dp = pitch - by; dp = atan2(sin(dp), cos(dp)); bx += (roll - bx) * q; by += dp * q * 1.4; tx = tanh((roll - bx) * 4.7); ty = -tanh(dp * 4.0); }   // the middle follows slowly, so any way of holding the phone is fine
      else if (mouse) { tx = -mx * 0.92; ty = -my * 0.7; } else if (ptr.on) { tx = -ptr.nx * 0.85; ty = -ptr.ny * 0.65; }
      tx += sin(t * 0.23) * 0.16; ty += sin(t * 0.17 + 1) * 0.12; const s = 1 - Math.exp(-dt * (live > 0 ? 7 : mouse && !ptr.on ? 2.65 : 2.05)); k += (size - k) * (1 - Math.exp(-dt * 2)); x += (tx * k - x) * s; y += (ty * k * 0.44 - y) * s; } };
}
