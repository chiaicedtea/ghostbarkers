// New York: sky, wet street, buildings with real-looking rooms, neon signs, street furniture.
import * as T from '../vendor/three.min.js';
import { U, BEND_GLSL, LOOP, MIST, patchBend } from './engine.js';
import { Parts, G } from './mesher.js';
import { NOISE } from './models.js';
import { DISTRICTS, PARK_START, BOSS_AT } from './config.js';

const D1 = DISTRICTS[0].length, D2 = PARK_START, FAR = 1e6;
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const R = (a, b) => a + rnd() * (b - a);

export const THEMES = [[
  { fog: 0x161a38, top: 0x05070f, mid: 0x1b1f46, low: 0xc9582c, a: 0x34e0c0, b: 0xff8a35, key: 0x9db4ea, sky: 0x5a67a8, gnd: 0x2c1e2a },
  { fog: 0x2a1040, top: 0x0a0418, mid: 0x36124f, low: 0xd8356f, a: 0xff3585, b: 0x2fb2e6, key: 0xb9a4ea, sky: 0x8258ba, gnd: 0x361430 },
  { fog: 0x0b2630, top: 0x030a12, mid: 0x0a2c3a, low: 0x35c987, a: 0x4fe88c, b: 0x7a5ae0, key: 0x98dce8, sky: 0x4a9a94, gnd: 0x142632 },
], [   // Chinatown at dusk, its night market, then the Brooklyn Bridge
  { fog: 0x32131f, top: 0x0b0614, mid: 0x3d1430, low: 0xe8582c, a: 0xff5236, b: 0xffb83a, key: 0xf0c0a8, sky: 0x8a5a78, gnd: 0x3a1c1c },
  { fog: 0x2a1a14, top: 0x0a0710, mid: 0x3a2020, low: 0xf0902c, a: 0xffae34, b: 0x2fd6a0, key: 0xf2cc9a, sky: 0x86684c, gnd: 0x33201a },
  { fog: 0x1b2c5c, top: 0x070b26, mid: 0x25427e, low: 0xff9458, a: 0x6ac4ff, b: 0xffb45a, key: 0xb8ccff, sky: 0x5a78c0, gnd: 0x262a48 },
], [   // Coney Island at sundown, the rides, then the pier over the sea
  { fog: 0x46205e, top: 0x170c40, mid: 0x74307c, low: 0xff8450, a: 0xff62c8, b: 0xffd23a, key: 0xffccd8, sky: 0x9a68b8, gnd: 0x4a2a3c },
  { fog: 0x26285e, top: 0x0b0d34, mid: 0x3a3284, low: 0xff5a94, a: 0x3adcff, b: 0xff6aa8, key: 0xc4c4ff, sky: 0x6868c0, gnd: 0x33284c },
  { fog: 0x0c2a50, top: 0x040a20, mid: 0x144272, low: 0x3ac4d4, a: 0x4ad8ff, b: 0xff8ac0, key: 0xa8dcf4, sky: 0x468ab0, gnd: 0x1c2c40 },
]];

// ---------- Neon sign artwork ----------
// Pictures only, no words, because players come from all over the world. The one exception is the studio's own name. Each drawing fits a 200 x 200 square around 0, 0.
export const PIC = {
  pizza: (x, L, F) => { F('#ffb347', p => { p.moveTo(-82, -52); p.quadraticCurveTo(0, -104, 82, -52); p.lineTo(0, 92); p.closePath(); }); F('#ffe08a', p => { p.moveTo(-62, -40); p.quadraticCurveTo(0, -76, 62, -40); p.lineTo(0, 74); p.closePath(); }); [[-22, -30, 15], [24, -26, 14], [2, 16, 14]].forEach(([a, b, r]) => F('#ff4a3a', p => p.arc(a, b, r, 0, 7))); },
  doghouse: (x, L, F) => { F('#ffcf8a', p => p.rect(-60, -18, 120, 100)); F('#ff4f5e', p => { p.moveTo(-90, -12); p.lineTo(0, -92); p.lineTo(90, -12); p.lineTo(74, 6); p.lineTo(0, -58); p.lineTo(-74, 6); p.closePath(); }); F('#2a1420', p => { p.moveTo(-30, 82); p.lineTo(-30, 28); p.arc(0, 28, 30, Math.PI, 0); p.lineTo(30, 82); p.closePath(); }); bone(F, 0, -22, 0.36, '#fff6e6'); },
  hotdog: (x, L, F) => { x.save(); x.rotate(-0.35); F('#ffc26b', p => p.roundRect(-84, -40, 168, 80, 40)); F('#e8452e', p => p.roundRect(-98, -20, 196, 40, 20)); L('#ffe14a', 9, p => { p.moveTo(-78, 4); for (let i = 0; i < 6; i++) p.quadraticCurveTo(-65 + i * 26, i % 2 ? 22 : -22, -52 + i * 26, 0); }); x.restore(); },
  bone: (x, L, F) => { x.save(); x.rotate(-0.5); bone(F, 0, 0, 1, '#fff6e6'); x.restore(); },
  paw: (x, L, F, c) => { F(c, p => { p.moveTo(0, -8); p.bezierCurveTo(44, -8, 66, 34, 52, 60); p.bezierCurveTo(40, 80, 18, 62, 0, 62); p.bezierCurveTo(-18, 62, -40, 80, -52, 60); p.bezierCurveTo(-66, 34, -44, -8, 0, -8); }); [[-66, -14, 20, 26, -0.4], [-25, -52, 21, 29, -0.1], [25, -52, 21, 29, 0.1], [66, -14, 20, 26, 0.4]].forEach(([a, b, r, q, t]) => F(c, p => p.ellipse(a, b, r, q, t, 0, 7))); },
  dog: (x, L, F) => { [-1, 1].forEach(s => F('#ffab5e', p => { p.moveTo(s * 26, -46); p.quadraticCurveTo(s * 62, -112, s * 84, -84); p.quadraticCurveTo(s * 90, -44, s * 66, -6); p.closePath(); })); F('#ffab5e', p => p.ellipse(0, 10, 80, 66, 0, 0, 7)); F('#fff4e4', p => { p.moveTo(-10, -54); p.lineTo(10, -54); p.quadraticCurveTo(16, 0, 74, 34); p.quadraticCurveTo(40, 80, 0, 76); p.quadraticCurveTo(-40, 80, -74, 34); p.quadraticCurveTo(-16, 0, -10, -54); }, 0); [-1, 1].forEach(s => F('#1c0f0c', p => p.arc(s * 36, 4, 12, 0, 7), 0)); F('#1c0f0c', p => p.ellipse(0, 24, 13, 9, 0, 0, 7), 0); L('#1c0f0c', 6, p => { p.arc(-13, 36, 13, 0.2, 2.9); p.moveTo(26, 38); p.arc(13, 36, 13, 0.2, 2.9); }); },
  cat: (x, L, F) => { F('#ffffff', p => { p.moveTo(-74, -80); p.lineTo(-28, -50); p.lineTo(28, -50); p.lineTo(74, -80); p.lineTo(80, 14); p.quadraticCurveTo(70, 78, 0, 80); p.quadraticCurveTo(-70, 78, -80, 14); p.closePath(); }); [-1, 1].forEach(s => { F('#b8ff4a', p => p.ellipse(s * 34, 4, 17, 20, 0, 0, 7)); F('#141020', p => p.ellipse(s * 34, 4, 5, 17, 0, 0, 7), 0); L('#6a5a8a', 5, p => { p.moveTo(s * 58, 34); p.lineTo(s * 98, 26); p.moveTo(s * 58, 46); p.lineTo(s * 98, 52); }); }); F('#ff7aa8', p => p.ellipse(0, 28, 10, 7, 0, 0, 7), 0); L('#6a5a8a', 6, p => { p.arc(-12, 40, 12, 0.2, 2.9); p.moveTo(24, 42); p.arc(12, 40, 12, 0.2, 2.9); }); },
  camera: (x, L, F) => { F('#ff5a9a', p => p.roundRect(-78, -78, 156, 156, 44)); L('#ffffff', 14, p => { p.roundRect(-52, -52, 104, 104, 30); p.moveTo(26, 0); p.arc(0, 0, 26, 0, 7); }); F('#ffffff', p => p.arc(34, -34, 8, 0, 7), 0); },
  cone: (x, L, F) => { F('#ffbe6a', p => { p.moveTo(-42, 2); p.lineTo(42, 2); p.lineTo(0, 96); p.closePath(); }); L('#c97a2a', 5, p => { p.moveTo(-26, 34); p.lineTo(22, 6); p.moveTo(-12, 66); p.lineTo(34, 18); p.moveTo(26, 34); p.lineTo(-22, 6); }); F('#ff8ac0', p => p.arc(-24, -18, 36, 0, 7)); F('#8affe0', p => p.arc(24, -18, 36, 0, 7)); F('#fff3d6', p => p.arc(0, -56, 36, 0, 7)); F('#ff3a4a', p => p.arc(0, -92, 11, 0, 7)); },
  note: (x, L, F, c) => { F(c, p => { p.moveTo(-34, -78); p.lineTo(66, -96); p.lineTo(66, 48); p.lineTo(48, 48); p.lineTo(48, -46); p.lineTo(-16, -34); p.lineTo(-16, 66); p.lineTo(-34, 66); p.closePath(); }); F(c, p => p.ellipse(-44, 66, 30, 22, -0.35, 0, 7)); F(c, p => p.ellipse(38, 48, 30, 22, -0.35, 0, 7)); },
  bagel: (x, L, F) => { F('#e09a4a', p => p.arc(0, 0, 82, 0, 7)); F('#f6c47a', p => p.arc(0, -6, 66, 0, 7), 0); F('#0c0a22', p => p.arc(0, 0, 26, 0, 7)); [[-44, -30], [-10, -54], [34, -42], [50, 6], [24, 46], [-26, 44], [-54, 12]].forEach(([a, b], i) => F('#fff6da', p => p.ellipse(a, b, 9, 5, i, 0, 7), 0)); },
  cup: (x, L, F) => { L('#8fd0ff', 16, p => p.arc(56, 14, 26, -1.4, 1.5)); F('#5ab4ff', p => { p.moveTo(-64, -26); p.lineTo(56, -26); p.lineTo(46, 58); p.quadraticCurveTo(44, 74, 26, 74); p.lineTo(-34, 74); p.quadraticCurveTo(-52, 74, -54, 58); p.closePath(); }); L('#ffffff', 9, p => [-34, -4, 26].forEach(a => { p.moveTo(a, -44); p.quadraticCurveTo(a - 16, -62, a, -76); p.quadraticCurveTo(a + 14, -88, a, -100); })); },
  apple: (x, L, F) => { F('#ff3f4a', p => { p.moveTo(0, -36); p.bezierCurveTo(34, -66, 84, -40, 76, 14); p.bezierCurveTo(70, 62, 34, 92, 0, 74); p.bezierCurveTo(-34, 92, -70, 62, -76, 14); p.bezierCurveTo(-84, -40, -34, -66, 0, -36); }); L('#b9824a', 11, p => { p.moveTo(0, -38); p.quadraticCurveTo(2, -66, 16, -82); }); F('#7dff9a', p => { p.moveTo(12, -60); p.quadraticCurveTo(30, -98, 68, -88); p.quadraticCurveTo(54, -54, 12, -60); }); },
  ghost: (x, L, F) => { F('#8affea', p => { p.moveTo(-62, 78); p.lineTo(-62, -84); p.lineTo(-28, -58); p.quadraticCurveTo(0, -68, 28, -58); p.lineTo(62, -84); p.lineTo(60, 78); p.lineTo(30, 56); p.lineTo(0, 78); p.lineTo(-30, 56); p.closePath(); }); [-1, 1].forEach(s => F('#0b1c2a', p => p.ellipse(s * 22, -20, 11, 16, 0, 0, 7), 0)); F('#0b1c2a', p => p.ellipse(0, 18, 11, 14, 0, 0, 7), 0); },
  shirt: (x, L, F) => { F('#ffffff', p => { p.moveTo(-34, -72); p.quadraticCurveTo(0, -44, 34, -72); p.lineTo(92, -36); p.lineTo(66, 8); p.lineTo(46, -4); p.lineTo(46, 78); p.lineTo(-46, 78); p.lineTo(-46, -4); p.lineTo(-66, 8); p.lineTo(-92, -36); p.closePath(); }); x.save(); x.translate(0, 18); x.scale(0.36, 0.36); PIC.paw(x, L, F, '#ff7a2f'); x.restore(); },
  marsh: (x, L, F) => { L('#c98a4a', 12, p => { p.moveTo(-86, 90); p.lineTo(74, -78); }); x.save(); x.rotate(-0.8); F('#fffaf0', p => p.roundRect(-44, -36, 88, 72, 26)); F('#f2b46a', p => p.roundRect(6, -36, 38, 72, 24), 0); x.restore(); },
};
const bone = (F, a, b, k, c) => F(c, p => { const q = (x, y) => [a + x * k, b + y * k]; p.moveTo(...q(-52, -16)); p.lineTo(...q(52, -16)); p.arc(...q(66, -26), 24 * k, 2.6, 0.9); p.arc(...q(66, 26), 24 * k, -0.9, -2.6); p.lineTo(...q(-52, 16)); p.arc(...q(-66, 26), 24 * k, -0.5, 4.04); p.arc(...q(-66, -26), 24 * k, 2.24, 0.5); p.closePath(); });
function signAtlas(WIDE, TALL) {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const x = c.getContext('2d'); x.lineJoin = x.lineCap = 'round';
  // One big picture per board, so a glance is enough. More than one also fits, but looks busy.
  const wide = WIDE || [[['dog'], '#ffe14a', '#b01c50'], [['paw'], '#ffb03a', '#4a1430'], [['bone'], '#39ffd0', '#101a4a'], [['cat'], '#ff5ab0', '#2a0a4a'], [['camera'], '#ff8ac0', '#3a0f4a'], [['hotdog'], '#ffd23a', '#6a1410'], [['ghost'], '#8affea', '#0a3a4a'], [['marsh'], '#c8b8ff', '#33208a']];
  const tall = TALL || [[['cone'], '#ff5a7a'], [['doghouse'], '#4affd9'], [['pizza'], '#ffb03a'], [['dog'], '#ffe14a'], [['cup'], '#5ab4ff'], [['note'], '#ff6ad0'], [['bagel'], '#ffd27a'], [['shirt'], '#7dffa0']];
  const draw = (n, X, Y, s, fg) => { x.save(); x.translate(X, Y); x.scale(s, s);
    const F = (col, f, line = 12) => { x.beginPath(); f(x); if (line) { x.strokeStyle = 'rgba(8,5,24,.85)'; x.lineWidth = line; x.stroke(); } x.fillStyle = col; x.fill(); }, L = (col, w, f) => { x.beginPath(); f(x); x.strokeStyle = col; x.lineWidth = w; x.stroke(); };
    PIC[n](x, L, F, fg); x.restore(); };
  wide.forEach(([pics, fg, bg], i) => { const X = (i % 2) * 512, Y = (i >> 1) * 256, g = x.createLinearGradient(X, Y, X + 512, Y + 256); g.addColorStop(0, bg); g.addColorStop(1, '#0a0820'); x.fillStyle = g; x.fillRect(X, Y, 512, 256);
    { const q = x.createRadialGradient(X + 256, Y + 128, 20, X + 256, Y + 128, 250); q.addColorStop(0, fg); q.addColorStop(1, '#0000'); x.globalAlpha = 0.34; x.fillStyle = q; x.fillRect(X, Y, 512, 256); x.globalAlpha = 1; }
    x.strokeStyle = fg; x.lineWidth = 9; x.strokeRect(X + 14, Y + 14, 484, 228); const st = 450 / pics.length; pics.forEach((n, k) => { const mid = pics.length === 3 && k === 1; draw(n, X + 31 + st * (k + 0.5), Y + 128, pics.length === 1 ? 1.02 : mid ? 0.92 : pics.length === 3 ? 0.66 : 0.86, fg); }); });
  tall.forEach(([pics, fg], i) => { const X = 1024 + (i % 4) * 256, Y = (i >> 2) * 512; x.fillStyle = '#0c0a22'; x.fillRect(X, Y, 256, 512); x.strokeStyle = fg; x.lineWidth = 12; x.beginPath(); x.roundRect(X + 20, Y + 16, 216, 480, 40); x.stroke(); const st = 450 / pics.length; pics.forEach((n, k) => draw(n, X + 128, Y + 31 + st * (k + 0.5), pics.length > 1 ? 0.86 : 0.98, fg)); });
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}

// La La Corgi Studios neon: a wide board (top half) and a tall one (bottom half), glowing tubes on dark glass
function brandAtlas() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 1024; const x = c.getContext('2d'); x.lineJoin = x.lineCap = 'round'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#0b0820'; x.fillRect(0, 0, 1024, 1024);
  const glow = (col, w, f) => { x.save(); x.strokeStyle = col; x.shadowColor = col; x.shadowBlur = 16; x.lineWidth = w; f(); x.restore(); };
  const word = (t, X, Y, size, col) => { x.font = `400 ${size}px "Lilita One"`; glow(col, size * 0.20, () => x.strokeText(t, X, Y)); x.fillStyle = '#fff4dc'; x.fillText(t, X, Y); };
  const pic = (n, X, Y, k) => { x.save(); x.translate(X, Y); x.scale(k, k); const F = (col, f, line = 12) => { x.beginPath(); f(x); if (line) { x.strokeStyle = 'rgba(8,5,24,.85)'; x.lineWidth = line; x.stroke(); } x.fillStyle = col; x.fill(); }, L = (col, w, f) => { x.beginPath(); f(x); x.strokeStyle = col; x.lineWidth = w; x.stroke(); }; PIC[n](x, L, F, '#ffd257'); x.restore(); };
  const frame = (X, Y, w, h, a, b) => { glow(a, 11, () => { x.beginPath(); x.roundRect(X + 20, Y + 20, w - 40, h - 40, 46); x.stroke(); }); glow(b, 5, () => { x.beginPath(); x.roundRect(X + 40, Y + 40, w - 80, h - 80, 30); x.stroke(); }); };
  frame(0, 0, 1024, 512, '#ff3f9a', '#3affd8'); pic('dog', 182, 262, 1.28); word('La La Corgi', 648, 196, 134, '#e8480f'); word('STUDIOS', 648, 348, 116, '#0a9c8c');
  frame(0, 512, 384, 512, '#ffb03a', '#ff3f9a'); pic('dog', 192, 634, 0.74); word('La La', 192, 762, 104, '#e8480f'); word('Corgi', 192, 862, 104, '#e8480f'); word('STUDIOS', 192, 948, 62, '#0a9c8c');
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}

// Shop fronts: eight lit windows with things for sale and dogs looking out. Pictures only.
function shopAtlas(SHOPS) {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const x = c.getContext('2d'); x.lineJoin = x.lineCap = 'round';
  const F = (col, f, line = 12) => { x.beginPath(); f(x); if (line) { x.strokeStyle = 'rgba(8,5,24,.8)'; x.lineWidth = line; x.stroke(); } x.fillStyle = col; x.fill(); }, L = (col, w, f) => { x.beginPath(); f(x); x.strokeStyle = col; x.lineWidth = w; x.stroke(); };
  const pic = (n, X, Y, k, col = '#ffd257') => { x.save(); x.translate(X, Y); x.scale(k, k); PIC[n](x, L, F, col); x.restore(); };
  // sign picture, window goods, frame colour, light inside, neon colour
  const shops = SHOPS || [['pizza', ['pizza', 'pizza', 'apple'], '#5a1420', '#ffb45a', '#ff5a4a'], ['bone', ['bone', 'bone', 'bone'], '#143a4a', '#ffd9a0', '#3affd8'], ['cone', ['cone', 'cone', 'cone'], '#6a1f4a', '#ffc0d8', '#ff7ac0'], ['note', ['note', 'camera', 'note'], '#2a1a5a', '#b9a0ff', '#a07aff'],
    ['cup', ['bagel', 'cup', 'bagel'], '#3a2414', '#ffc070', '#ffb347'], ['shirt', ['shirt', 'shirt', 'shirt'], '#1a2450', '#d8e6ff', '#5ab4ff'], ['hotdog', ['hotdog', 'apple', 'hotdog'], '#6a2a10', '#ffcf6a', '#ffe14a'], ['paw', ['dog', 'cat', 'dog'], '#0f4a3a', '#ffe0b0', '#7dffa0']];
  shops.forEach(([sign, goods, frame, light, neon], i) => {
    x.save(); x.translate((i % 4) * 512, (i >> 2) * 512); x.beginPath(); x.rect(0, 0, 512, 512); x.clip(); x.fillStyle = frame; x.fillRect(0, 0, 512, 512);
    x.fillStyle = 'rgba(255,255,255,.10)'; x.fillRect(0, 118, 512, 8); x.fillStyle = 'rgba(0,0,0,.45)'; x.fillRect(0, 452, 512, 60);   // cornice and plinth
    // sign band: dark glass, neon line, the shop's picture in the middle
    x.fillStyle = '#0a0818'; x.beginPath(); x.roundRect(22, 14, 468, 98, 22); x.fill(); x.save(); x.shadowColor = neon; x.shadowBlur = 18; L(neon, 7, p => p.roundRect(32, 24, 448, 78, 16)); x.restore(); [110, 402].forEach(X => pic('paw', X, 64, 0.24, neon)); pic(sign, 256, 63, 0.40, neon);
    // window
    const door = i % 2 ? 24 : 356, wx = i % 2 ? 168 : 24, ww = 320, g = x.createLinearGradient(0, 140, 0, 450); g.addColorStop(0, light); g.addColorStop(0.55, light); g.addColorStop(1, '#5a3420'); x.fillStyle = g; x.fillRect(wx, 140, ww, 306);
    x.globalAlpha = 0.30; x.fillStyle = frame; x.fillRect(wx, 140, ww, 306); x.globalAlpha = 1; x.fillStyle = 'rgba(40,16,30,.55)'; x.fillRect(wx, 232, ww, 9); x.fillRect(wx, 330, ww, 9);   // shelves
    for (let k = 0; k < 9; k++) { const X = wx + 24 + k * 34, h = 22 + (k * 37 + i * 13) % 30; x.fillStyle = ['#ff7a5a', '#ffd25a', '#5ad0c0', '#8a7aff', '#ff8ac0'][(k * 3 + i) % 5]; x.fillRect(X - 11, 232 - h, 22, h); }   // jars and boxes
    goods.forEach((n, k) => pic(n, wx + 58 + k * 102, 286, 0.40, neon)); [0, 1].forEach(k => { const X = wx + 80 + k * 160; L('#20101c', 4, p => { p.moveTo(X, 140); p.lineTo(X, 158); }); x.save(); x.shadowColor = '#fff2c0'; x.shadowBlur = 26; F('#fffbe6', p => p.arc(X, 168, 12, 0, 7), 0); x.restore(); });
    pic(i % 3 === 1 ? 'cat' : 'dog', wx + (i % 2 ? 84 : 236), 398, 0.62);   // someone watching the street
    L(frame, 14, p => { p.rect(wx, 140, ww, 306); p.moveTo(wx + ww / 2, 140); p.lineTo(wx + ww / 2, 330); }); L('rgba(255,255,255,.35)', 6, p => { p.moveTo(wx + 26, 260); p.lineTo(wx + 96, 160); });
    // door
    x.fillStyle = light; x.fillRect(door, 160, 132, 292); x.globalAlpha = 0.42; x.fillStyle = frame; x.fillRect(door, 160, 132, 292); x.globalAlpha = 1; L(frame, 16, p => p.rect(door, 160, 132, 292)); x.fillStyle = frame; x.fillRect(door, 372, 132, 80); pic('paw', door + 66, 256, 0.34, '#fff6e6'); F('#ffd257', p => p.arc(door + (i % 2 ? 112 : 20), 340, 7, 0, 7), 0);
    x.restore(); });
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}

function skyMesh() {
  const m = new T.Mesh(new T.SphereGeometry(330, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false,
    uniforms: { ...U, cTop: { value: new T.Color() }, cMid: { value: new T.Color() }, cLow: { value: new T.Color() } },
    vertexShader: 'varying vec3 p; void main(){ p=position; vec4 w=modelMatrix*vec4(position,1.); gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `varying vec3 p; uniform vec3 cTop,cMid,cLow,uFogColor,uGlowA,uDistrict; uniform float uTime,uScroll; ${NOISE}
      float fb(vec3 q){ return vn(q)*.5+vn(q*2.1)*.27+vn(q*4.3)*.14+vn(q*8.7)*.09; }
      void main(){ vec3 d=normalize(p); float y=d.y+.02; vec3 c=mix(cMid,cTop,smoothstep(.05,.6,y)); c=mix(c,cLow*.55,exp(-max(y,0.)*7.)*.75); c=mix(uFogColor,c,smoothstep(-.04,.16,y));
        vec3 g=floor(d*170.); float st=h31(g); c+=vec3(.9,.95,1.2)*step(.992,st)*smoothstep(.32,.08,length(fract(d*170.)-.5))*1.6*(.5+.5*sin(uTime*2.+st*900.))*smoothstep(.15,.5,y);
        vec3 md=normalize(vec3(-.36,.50,-1.)); float mo=dot(d,md); float disc=smoothstep(.99795,.9983,mo); if(disc>0.) c=mix(c,vec3(1.7,1.6,1.35)*(.78+.3*fb(d*26.)),disc); c+=vec3(.55,.55,.75)*(pow(max(mo,0.),220.)*.55+pow(max(mo,0.),18.)*.16);
        float a=atan(d.x,-d.z); vec3 q=vec3(a*3.2+uTime*.006,y*7.,uTime*.02); float cl=smoothstep(.02,.16,y)*smoothstep(.75,.3,y); if(cl>0.) cl*=smoothstep(.46,.78,fb(q)); c=mix(c,mix(cLow*.5,cMid*1.5,smoothstep(.0,.4,y))+pow(max(mo,0.),10.)*.25,cl*.6*(1.-disc*.6));
        // ghostly swirl over the park
        vec2 v=vec2(a*1.1,y-.42); float r=length(v*vec2(1.,1.5)); if(uDistrict.z>0.&&r<.36){ float sw=sin(atan(v.y,v.x)*3.+r*22.-uTime*1.6)*.5+.5; c+=uGlowA*uDistrict.z*sw*smoothstep(.36,.05,r)*(.35+.5*fb(vec3(v*9.,uTime*.2))); }
        // far skyline
        float cell=floor(a*46.); float h1=.045+.13*pow(h31(vec3(cell,3.,1.)),2.2)+.03*h31(vec3(floor(a*16.),1.,2.)); float fx=fract(a*46.); h1+=step(.9,h31(vec3(cell,9.,4.)))*.07*smoothstep(.5,.42,abs(fx-.5)+.38);
        if(y<h1){ vec3 b=mix(uFogColor*1.15,uFogColor*.62,smoothstep(0.,.16,y)); vec2 w=vec2(a*46.*5.,y*190.); float on=step(.62,h31(vec3(floor(w),5.)))*step(.25,fract(w.x))*step(.35,fract(w.y)); b+=mix(vec3(1.,.72,.38),uGlowA,step(.8,h31(vec3(floor(w),8.))))*on*.55*smoothstep(-.01,.05,y); c=b; }
        c+=cLow*exp(-a*a*7.)*exp(-max(y,0.)*13.)*.55;   // warm light at the end of the street
        gl_FragColor=vec4(c,1.); }` }));
  Object.keys(U).forEach(k => { m.material.uniforms[k] = U[k]; }); m.frustumCulled = false; m.renderOrder = 10; return m;   // drawn last, so the clouds are only worked out where the sky shows
}

// Random greys the road shader reads for puddles, wear and ripples. Much cheaper on phones than working them out per pixel.
function noiseTexture() { const n = 128, d = new Uint8Array(n * n * 4); let q = 11; for (let i = 0; i < d.length; i++) d[i] = (q = (q * 16807) % 2147483647) >> 8 & 255; const t = new T.DataTexture(d, n, n, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true; return t; }
function roadMesh() {
  // cross-section: sidewalk, curb, street, curb, sidewalk
  const xs = [-90, -30, -9.6, -4.72, -4.6, -4.5, 4.5, 4.6, 4.72, 9.6, 30, 90], ys = [.2, .2, .2, .2, .17, 0, 0, .17, .2, .2, .2, .2], N = 70, p = [], n = [], idx = [];
  for (let j = 0; j <= N; j++) { const z = 14 - Math.pow(j / N, 1.4) * 280; xs.forEach((x, i) => { p.push(x, ys[i], z); const s = i === 4 ? .8 : i === 7 ? -.8 : 0; n.push(-s, s ? .6 : 1, 0); }); }
  const w = xs.length; for (let j = 0; j < N; j++) for (let i = 0; i < w - 1; i++) { const a = j * w + i; idx.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(p), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(n), 3)); g.setIndex(idx);
  const m = new T.MeshStandardMaterial({ roughness: 0.6, metalness: 0, envMapIntensity: 0.5 });
  m.onBeforeCompile = sh => { patchBend(sh); ['uMirror', 'uRes', 'uTime', 'uGlowA', 'uGlowB', 'uFlash', 'uPlace', 'uMist', 'uLite'].forEach(k => { sh.uniforms[k] = U[k]; });
    // Rounds 2 and 3 end over water: past the walkway the ground drops straight down to it
    sh.vertexShader = 'varying vec3 vW; uniform float uPlace;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      if(uPlace>.5&&uScroll-position.z>${D2.toFixed(1)}){ float x=abs(position.x),d=uPlace>1.5?-3.5:-11.; if(x>29.){ transformed.x=sign(position.x)*(x>31.?240.:9.7); transformed.y=d; } } vW=vec3(transformed.x,position.y,position.z);`);
    sh.fragmentShader = `varying vec3 vW; uniform float uPlace; uniform sampler2D uMirror; uniform vec2 uRes; uniform float uTime,uScroll; uniform vec3 uGlowA,uGlowB; uniform vec4 uFlash; uniform sampler2D uNoise; ${MIST} float gWet,gSea,gPud; vec2 gRip; uniform float uLite; vec4 rn4(vec3 p){ vec2 q=p.xy+p.z*vec2(37.3,17.9),f=fract(q); return texture2D(uNoise,(floor(q)+f*f*(3.-2.*f)+.5)/128.); } float rn(vec3 p){ return rn4(p).r; }\n` + NOISE + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        float S=uScroll-vW.z; vec2 P=vec2(vW.x,S); float ax=abs(vW.x); float last=step(${D2.toFixed(1)},S), sq=step(${D1.toFixed(1)},S)*(1.-last), park=last*step(uPlace,.5), wood=step(1.5,uPlace); gSea=(last*step(.5,uPlace)*step(9.65,ax)+(1.-last)*wood*smoothstep(33.,35.,ax+sin(S*.13)*1.5)); if(gSea>.5) gSea=1.; else gSea=0.;
        float fw=fwidth(P.y)+.0001; float det=1./(1.+fw*14.);
        float n1=rn(vec3(P*vec2(.30,.20),1.)), n2=rn(vec3(P*1.6,2.)), n3=rn(vec3(P*24.,3.));
        vec3 col; gWet=0.; gPud=0.; gRip=vec2(0.);
        if(ax<4.55){
          col=vec3(.030,.032,.048)*(.75+.35*n2+.4*(n3-.5)*det);
          if(wood>.5){ float bx=vW.x/.47,bi=floor(bx),by=S/4.2+h31(vec3(bi,2.,7.)); float fx=abs(fract(bx)-.5),gap=smoothstep(.46-fwidth(bx),.5,fx)+smoothstep(.485,.5,abs(fract(by)-.5))*det; col=mix(vec3(.11,.060,.040),vec3(.19,.115,.072),h31(vec3(bi,floor(by),3.)))*(.8+.3*n2)*(1.-.75*min(gap,1.)); }
          // puddles with a clear edge: still water on worn, cracked asphalt
          float hq=n1*.76+n2*.20+n3*.04*det; gPud=smoothstep(.60,.635,hq-wood*.09); gWet=smoothstep(.36,.60,hq)*.55+.25;
          if(wood<.5){ float cr=abs(rn(vec3(P*.42+n2*.22,7.))-.5)+abs(n3-.5)*.02; col*=1.-.62*smoothstep(.022,.006,cr)*det*(1.-gPud); vec2 tp=vec2(floor(vW.x/2.35+.5),floor(S/9.)); col*=1.-.30*step(.78,h31(vec3(tp,6.))); }
          float worn=smoothstep(.22,.6,rn(vec3(P*2.7,5.)))*.75+.25;
          float dash=smoothstep(.075,.055,abs(ax-1.175))*step(fract(S/6.),.5); col=mix(col,vec3(.72,.74,.80),dash*worn*.8);
          float edge=smoothstep(.07,.05,abs(ax-4.05)); col=mix(col,vec3(.85,.55,.10),edge*worn*.85);
          float cw=mod(S,70.); float bar=step(2.,cw)*step(cw,5.4)*step(.5,fract(vW.x/1.0+.25))*step(ax,3.8)*(1.-wood)*(1.-last*step(.5,uPlace)); col=mix(col,vec3(.80,.82,.88),bar*worn*.8);
          float mh=length(vec2(vW.x-1.2,mod(S,46.)-20.)); float ring=smoothstep(.52,.50,mh)*(1.-wood)*(1.-last*step(.5,uPlace)); col=mix(col,vec3(.05,.05,.07)+.05*step(.5,fract(mh*7.)),ring); gWet*=1.-dash*.35-bar*.35; col*=1.-.42*gPud; if(gPud<.98) gRip=(rn4(vec3(P*12.,3.)).gb-.5)*.62;   // each colour of the noise picture is its own random field: one read gives both directions
          col*=1.-.55*exp(-(4.55-ax)*6.);
        } else {
          vec2 t=vec2(vW.x/1.6,S/1.6); vec2 f=abs(fract(t)-.5); float jn=smoothstep(.46,.49,max(f.x,f.y)); float tn=h31(vec3(floor(t),4.));
          col=mix(vec3(.085,.085,.12),vec3(.12,.115,.16),tn)*(.8+.4*n2)*(1.-jn*.5*det); gWet=.18+.3*smoothstep(.5,.8,n1);
          vec3 grass=mix(vec3(.012,.055,.030),vec3(.03,.12,.05),n2)*(.6+.8*rn(vec3(P*9.,6.))*det+.3); float path=smoothstep(7.4,7.7,ax+n2*.5); col=mix(col,grass,park*path); gWet*=1.-park*path; if(ax<4.75) col=mix(vec3(.17,.17,.21),mix(vec3(.75,.10,.12),vec3(.8,.76,.68),step(.5,fract(S/2.4))),wood);
          else if(wood>.5&&gSea<.5){ float sand=smoothstep(9.4,9.8,ax+n2*.4); float bi=floor(vW.x/.6); vec3 pl=mix(vec3(.09,.052,.038),vec3(.15,.092,.060),h31(vec3(bi,floor(S/5.+bi*.37),3.)))*(1.-.6*smoothstep(.44,.5,abs(fract(vW.x/.6)-.5))*det); col=mix(pl,vec3(.24,.17,.12)*(.75+.5*n2),sand); gWet=mix(.25,.0,sand); }
          if(gSea>.5){ float w1=rn(vec3(P*vec2(.16,.45)+uTime*vec2(.12,.35),1.)),w2=rn(vec3(P*vec2(.5,1.3)-uTime*vec2(.3,.2),4.)); col=mix(vec3(.006,.022,.050),vec3(.02,.075,.12),w1); col+=mix(uGlowA,uGlowB,w2)*smoothstep(.62,.95,w1*.5+w2*.55)*.22*det; gWet=.8; }
        }
        if(ax>4.75) col*=1.-.55*exp(-max(9.7-ax,0.)*1.7)*(1.-wood)*(1.-last);   // soft dark corner where walls meet the ground
        // light from street lamps and neon washing over the ground
        float lz=mod(S,28.)-14.; float lp=exp(-(lz*lz*.03+pow(ax-5.2,2.)*.10)); vec3 wash=mix(vec3(1.,.62,.28),vec3(.75,.9,1.),park)*lp*1.5;
        float nz=rn(vec3(S*.09,vW.x>0.?3.:8.,2.)); wash+=mix(uGlowA,uGlowB,smoothstep(.35,.65,nz))*exp(-max(9.-ax,0.)*.30)*(.35+.9*sq)*(1.-park*.75);
        wash*=1.-gSea*.9; wash+=uFlash.rgb*uFlash.a*exp(-pow((vW.x-uBendFlash)*.75,2.))*smoothstep(2.,-3.,vW.z)*exp(vW.z*.05);
        diffuseColor.rgb=col;`.replace('uBendFlash', 'uFlashX'))
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(mix(.90,.42,gWet),.07,gPud);')
      .replace('#include <normal_fragment_maps>', 'normal=normalize(normal+(viewMatrix*vec4(-gRip.x,0.,gRip.y,0.)).xyz*(1.-gPud)*.85/(1.+fwidth(vW.z)*9.));   // grain that catches the light')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=(col+.012)*wash*3.2;')
      .replace('#include <opaque_fragment>', `{ vec2 suv=gl_FragCoord.xy/uRes; float t=uTime;
          vec2 rp=(rn4(vec3(P*3.,t*.7)).rg-.5)*.018*(1.-gWet*.45)*(1.-gPud*.72)*(1.+gSea*2.5); // ripples, plus raindrop rings
          if(uLite<1.5){ vec2 c=P*1.1; vec2 ci=floor(c); float tt=t*1.3+h31(vec3(ci,1.))*9.; vec2 o=vec2(h31(vec3(ci,floor(tt))),h31(vec3(ci,floor(tt)+50.)))*.6+.2; vec2 dv=fract(c)-o; float dr=length(dv), k=fract(tt); float ring=sin((dr-k*.45)*42.)*smoothstep(.09,0.,abs(dr-k*.45))*(1.-k); rp+=dv/max(dr,.01)*ring*.007*det*step(ax,4.55); }
          // puddles mirror the city; damp asphalt pulls its lights into long streaks
          float lod=mix(mix(4.2,1.9,gWet)+uLite*.5,0.,gPud), sm=(1.-gPud)*(.35+.65*gWet); vec3 refl=textureLod(uMirror,suv+rp,lod).rgb;
          if(gPud<.98&&uLite<1.5){ refl=refl*.5+textureLod(uMirror,suv+rp*1.4+vec2(0.,.040)*sm,lod+.6).rgb*.5; if(uLite<.5) refl=refl*.72+textureLod(uMirror,suv+rp*1.6-vec2(0.,.040)*sm,lod+.7).rgb*.28; }
          float fr=pow(1.-saturate(normalize(vViewPosition).y*.0+dot(normal,normalize(vViewPosition))),3.); refl=min(refl,vec3(5.));
          outgoingLight=mix(outgoingLight,refl,saturate((.13+.80*fr)*mix(.22,1.,gWet)+gPud*(.30-.12*fr)))+refl*(.16*gWet+.10*gPud);
          outgoingLight=mix(outgoingLight,uMist,mistAt(0.,-vW.z,P.y)*.62); }
        #include <opaque_fragment>`);
    sh.uniforms.uFlashX = road.flashX; sh.uniforms.uNoise = { value: noiseTexture() }; sh.fragmentShader = 'uniform float uFlashX;\n' + sh.fragmentShader;
  };
  const road = new T.Mesh(g, m); road.flashX = { value: 0 }; road.receiveShadow = true; road.frustumCulled = false; return road;
}

// Buildings: one shader draws walls, ledges, shops and lit rooms you can look into
function buildingMaterial(range, park) {   // park: far away, so no shops
  const m = new T.ShaderMaterial({ uniforms: { uRange: { value: range }, uShops: { value: null } }, defines: { PARK: park ? 1 : 0 },
    vertexShader: `attribute vec4 aB; varying vec3 vL,vSz,vNo,vEye,vWp; varying float vD,vSd,vDist; uniform vec2 uRange; ${BEND_GLSL}
      void main(){ vec4 q=instanceMatrix*vec4(position,1.); float iz=instanceMatrix[3].z,nz=wrapZ(iz),s=uScroll-nz; q.z+=nz-iz; vSz=aB.xyz; vSd=aB.w; vL=(position+vec3(.5,0.,.5))*aB.xyz; vNo=normal; vDist=s;
        if(s<uRange.x||s>uRange.y) q=vec4(0.,-9999.,0.,1.); vec4 w=modelMatrix*q; vWp=w.xyz; vec3 cam=cameraPosition; cam.y*=sign(modelMatrix[1][1]); vEye=(q.xyz-cam); w.xyz=bendWorld(w.xyz); vec4 mv=viewMatrix*w; vD=-mv.z; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `varying vec3 vL,vSz,vNo,vEye,vWp; varying float vD,vSd,vDist; uniform vec3 uFogColor,uGlowA,uGlowB; uniform vec2 uFogRange; uniform float uTime; uniform sampler2D uShops; ${MIST} ${NOISE}
      void main(){ float sq=step(${D1.toFixed(1)},vDist)*(1.-float(PARK)); vec3 N=vNo; float fog=smoothstep(uFogRange.x,uFogRange.y,vD);
        if(N.y>.5){ gl_FragColor=vec4(mix(vec3(.03,.03,.06),uFogColor,fog),1.); return; }
        bool side=abs(N.x)>.5; vec2 p=side?vec2(vL.z,vL.y):vec2(vL.x,vL.y); float W=side?vSz.z:vSz.x; float H=vSz.y;
        float kind=floor(vSd*5.); float rs=fract(vSd*77.7);
        vec3 wall=kind<1.?vec3(.23,.095,.07):kind<2.?vec3(.17,.15,.15):kind<3.?vec3(.075,.09,.17):kind<4.?vec3(.20,.13,.085):vec3(.10,.08,.15); wall=mix(wall,vec3(.085,.085,.16),.42)*(.8+.4*rs);
        float cw=kind==2.?1.7:2.3, ch=kind==2.?2.6:3.0; float nW=max(1.,floor(W/cw)); cw=W/nW; float base=side||true?4.6:0.; vec2 g=vec2(p.x/cw,(p.y-base)/ch); vec2 id=floor(g), f=fract(g); float aa=fwidth(g.x)+fwidth(g.y);
        float br=0.; if(kind!=2.&&kind!=4.){ vec2 b=vec2(p.x*2.2,p.y*6.); b.x+=.5*mod(floor(b.y),2.); vec2 bf=abs(fract(b)-.5); br=smoothstep(.42,.5,max(bf.x*.92,bf.y))/(1.+fwidth(b.y)*4.); wall*=.86+.3*h31(vec3(floor(b),2.))*(1./(1.+fwidth(b.y)*4.)); wall*=1.-br*.45; }
        vec3 lit=vec3(.34,.36,.62)*(.35+.4*max(dot(N,normalize(vec3(-.4,.4,.8))),0.)); vec3 neon=mix(uGlowA,uGlowB,smoothstep(.3,.7,vn(vec3(vDist*.07,p.y*.06,N.x))));
        lit+=vec3(1.,.6,.32)*exp(-p.y*.20)*1.0*(1.-sq*.5)+neon*exp(-p.y*mix(.16,.055,sq))*mix(.55,2.0,sq); vec3 c=wall*lit*1.5;
        // stone piers run the full height between the windows, so a wall reads as tall lines and not as a grid
        if(kind!=2.&&p.y>base){ float pr=min(f.x,1.-f.x); c*=mix(.74,1.42,smoothstep(.11+aa*.5,.07,pr)); }
        float ledge=smoothstep(.12,.05,abs(mod(p.y-base,ch*5.)-.12)); c+=wall*lit*ledge*1.4; c*=1.-.45*smoothstep(.35,.1,abs(mod(p.y-base,ch*5.)+.25-ch*5.)); // cornices
        if(p.y>base&&p.y<H-1.0&&aa>1.1){ c=mix(c,wall*lit*1.2+mix(vec3(.03,.03,.07),vec3(1.,.70,.38)*.55,.42)*.45,.8); }   // too far away to see single rooms
        else if(p.y>base&&p.y<H-1.0){
          vec2 mw=kind==2.?vec2(.06,.10):vec2(.20,.20); vec2 e=min(f-mw,1.-mw-f); float win=smoothstep(0.,aa*.6+.012,min(e.x,e.y));
          float frame=win*(1.-smoothstep(.0,.05+aa*.4,min(e.x,e.y)-.02)); if(kind!=2.){ frame=max(frame,win*smoothstep(.03+aa*.3,.015,abs(f.y-.52))); } c+=wall*lit*2.*smoothstep(.07,.03,abs(f.y-mw.y+.05))*step(mw.x-.05,f.x)*step(f.x,1.05-mw.x);
          float h=h31(vec3(id,vSd*91.+N.x*3.+N.z)); float on=step(mix(.66,.62,sq),h*.5+.5*h31(vec3(id.y,vSd*57.,N.x)));   // whole floors are up late, others sleep 
          // look into the room
          vec3 V=normalize(vEye); vec3 rd=side?vec3(V.z,V.y,-V.x*sign(N.x)):vec3(V.x*1.,V.y,-V.z*sign(N.z)); rd.z=max(abs(rd.z),.12);
          vec3 ro=vec3(f.x*cw,f.y*ch,0.); vec3 inv=1./(rd+vec3(1e-4)); float dp=2.6; float tx=((rd.x>0.?cw:0.)-ro.x)*inv.x, ty=((rd.y>0.?ch:0.)-ro.y)*inv.y, tz=dp*inv.z; float t=min(tx,min(ty,tz)); vec3 hit=ro+rd*t;
          float hue=h31(vec3(id,vSd*33.)); float bh=fract(vSd*51.3); vec3 lamp=hue>.95?neon:bh<.6?vec3(1.,.66,.30):bh<.85?vec3(1.,.82,.56):vec3(.50,.78,1.); vec3 room=lamp*(.30+.7*exp(-length(hit-vec3(cw*.5,ch*.92,dp*.5))*.55));
          if(t==tz){ room*=.85; vec2 pic=abs(hit.xy-vec2(cw*(.3+.4*hue),ch*.55))-vec2(.32,.24); room*=max(pic.x,pic.y)<0.?.45+hue:1.; float fur=step(hit.y,.75+.5*h31(vec3(id,4.)))*step(abs(hit.x-cw*.5),.6); room*=1.-.7*fur; } else if(t==ty&&rd.y<0.) room*=.45; else if(t==ty) room*=1.25; else room*=.7;
          float cur=step(f.y,1.-mw.y-.22*h31(vec3(id,6.)))*1.; room=mix(lamp*.55,room,cur);
          vec3 off=mix(vec3(.018,.02,.05),mix(uFogColor*.9,neon*.35,sq*.8),pow(1.-abs(dot(V,N)),2.)*.8+.12); float fl=h31(vec3(id,vSd*17.)); float tv=hue>.88&&hue<.93?.7+.3*sin(uTime*7.+fl*40.)*sin(uTime*3.1+fl*9.):1.;
          vec3 wc=mix(off,room*1.75*tv,on)+off*.4; c=mix(c,wc,win*(1.-frame*.85)); 
          c=mix(c,wall*lit*1.2+mix(off,lamp*.62,on)*.45,smoothstep(.35,1.1,aa)*.8);
        } else if(p.y<=base&&PARK==0){ // shop fronts
          float sw=W/max(1.,floor(W/5.)); vec2 st=vec2(p.x/sw,p.y/base); float si=floor(st.x); vec2 dx=dFdx(st),dy=dFdy(st); float shop=floor(fract(vSd*37.3+si*.381)*8.); vec2 cell=vec2(mod(shop,4.),1.-floor(shop/4.));
          vec3 tx=textureGrad(uShops,(cell+clamp(vec2(fract(st.x),st.y),.006,.994))*vec2(.25,.5),dx*vec2(.25,.5),dy*vec2(.25,.5)).rgb; float l=max(tx.r,max(tx.g,tx.b)); c=tx*lit*1.1+tx*(.35+1.55*smoothstep(.18,.75,l)); }
        float top=smoothstep(H-1.0,H-.9,p.y); c=mix(c,wall*lit*2.,top*.6);
        // light lines: one along the street above every shop, and on about half the towers up the corners and around the roof
        { vec3 ac=fract(vSd*23.1)<.5?uGlowA:uGlowB; float fy=fwidth(p.y),fx=fwidth(p.x),tall=step(.5,fract(vSd*9.7)); float ed=min(p.x,W-p.x);
          float ln=smoothstep(.09+fy,.03,abs(p.y-H+.5))*tall+smoothstep(.09+fx,.03,abs(ed-.16))*tall*step(base,p.y)*step(p.y,H-.45)*.8; if(PARK==0) ln+=smoothstep(.08+fy,.02,abs(p.y-base-.22))*.75*step(vWp.y,8.); c+=ac*ln*1.9+ac*wall*tall*exp(-max(H-p.y,0.)*.55)*2.2; }
        c=mix(c,mix(uFogColor,uFogColor*1.35+neon*.05,exp(-p.y*.05)),fog); c=mix(c,uMist,mistAt(vWp.y,vD,vDist)); gl_FragColor=vec4(c,1.); }` });
  Object.keys(U).forEach(k => { m.uniforms[k] = U[k]; }); m.uniforms.uRange = { value: range }; m.uniforms.uShops = { value: null }; return m;
}
function boxes(list, mat) {
  const g = new T.BoxGeometry(1, 1, 1); g.translate(0, 0.5, 0); const b = new Float32Array(list.length * 4), im = new T.InstancedMesh(g, mat, list.length), M = new T.Matrix4();
  list.forEach((q, i) => { M.makeScale(q.w, q.h, q.d).setPosition(q.x, q.y || 0, -q.z); im.setMatrixAt(i, M); b.set([q.w, q.h, q.d, q.s], i * 4); }); g.setAttribute('aB', new T.InstancedBufferAttribute(b, 4)); im.frustumCulled = false; return im;
}
// Street furniture and trees: simple painted light, a fraction of the cost of the material the dogs use
const LIT = { uSky: { value: new T.Color() }, uGnd: { value: new T.Color() }, uKey: { value: new T.Color() } };
// spin: the whole shape turns around its own middle, for a big wheel
function propMaterial(range, spin = 0) {
  const m = new T.ShaderMaterial({ defines: spin ? { SPIN: spin.toFixed(3) } : {}, vertexShader: `uniform float uTime; attribute vec3 aSurf,color; varying vec3 vC,vN; varying vec2 vS,vM; varying float vD; uniform vec2 uRange; ${BEND_GLSL}
      void main(){ vec3 lp=position,ln=normal;
        #ifdef SPIN
        float sa=uTime*SPIN,sc=cos(sa),ss=sin(sa); mat2 sm=mat2(sc,ss,-ss,sc); lp.xy=sm*lp.xy; ln.xy=sm*ln.xy;
        #endif
        vec4 q=instanceMatrix*vec4(lp,1.); float iz=instanceMatrix[3].z,nz=wrapZ(iz),s=uScroll-nz; q.z+=nz-iz; if(s<uRange.x||s>uRange.y) q=vec4(0.,-9999.,0.,1.); vC=color; vS=vec2(aSurf.z,aSurf.y); vN=mat3(instanceMatrix)*ln; vN.y*=sign(modelMatrix[1][1]); vM=vec2(q.y,s); vec4 w=modelMatrix*q; w.xyz=bendWorld(w.xyz); vec4 mv=viewMatrix*w; vD=-mv.z; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `varying vec3 vC,vN; varying vec2 vS,vM; varying float vD; uniform float uTime; uniform vec3 uSky,uGnd,uKey,uFogColor,uGlowA; uniform vec2 uFogRange; ${MIST}
      void main(){ vec3 N=normalize(vN); vec3 l=mix(uGnd,uSky,N.y*.5+.5)*.48+vec3(.13,.13,.19)*(1.+N.y*.4)+uKey*max(dot(N,vec3(-.371,.796,.478)),0.)*.76+uGlowA*max(dot(N,vec3(.566,.424,-.707)),0.)*.5;
        vec3 c=vC*l*(1.-.45*vS.y)+vS.y*vec3(.05,.06,.10)*(N.y*.5+.6)+vC*vS.x; c=mix(c,uFogColor,smoothstep(uFogRange.x,uFogRange.y,vD)); gl_FragColor=vec4(mix(c,uMist,mistAt(vM.x,vD,vM.y)*.8),1.); }` });
  Object.keys(U).forEach(k => { m.uniforms[k] = U[k]; }); Object.assign(m.uniforms, LIT, { uRange: { value: range } }); return m;
}
function scatter(geo, range, list, spin) { const mat = propMaterial(range, spin); mat.userData.range = range; const m = new T.InstancedMesh(geo, mat, list.length), o = new T.Object3D(); list.forEach((q, i) => { o.position.set(q.x, q.y || 0, -q.z); o.rotation.set(0, q.r || 0, 0); o.scale.setScalar(q.s || 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.frustumCulled = false; return m; }

export function buildCity(scene, engine) {
  const C = { place: 0 }, plain = m => { scene.add(m); engine.noMirror.push(m); return m; };   // plain: left out of the street's reflection
  const v2 = (a, b) => new T.Vector2(a, b), NYC = v2(-FAR, D2 + 6), PARK = v2(D2 - 2, FAR);
  C.sky = skyMesh(); scene.add(C.sky); C.road = roadMesh(); scene.add(C.road); engine.noMirror.push(C.road);
  const only = (m, ...w) => { m.userData.places = w; return m; };   // which rounds a set of scenery belongs to
  // Street walls with setbacks like real New York towers
  const near = [], tanks = [], far = [];
  for (const s of [-1, 1]) for (let z = 0; z < LOOP - 4;) { const w = Math.min(R(11, 19), LOOP - z), h = R(20, 46), d = 14, S = rnd() * .999; near.push({ x: s * (9.7 + d / 2), z: z + w / 2, w: d, d: w - .25, h, s: S }); if (rnd() < .75) { const h2 = R(8, 24); near.push({ x: s * (12.2 + d / 2), z: z + w / 2, w: d - 2, d: w - 3.4, h: h2, y: h, s: S }); tanks.push({ x: s * 14.5, z: z + w / 2, y: h + h2, s: R(1.1, 1.6) }); } else tanks.push({ x: s * 12.5, z: z + w * .4, y: h, s: R(1.0, 1.5) }); z += w; }
  for (const s of [-1, 1]) for (let z = 0; z < LOOP; z += R(15, 24)) far.push({ x: s * R(46, 66), z, w: R(14, 22), d: R(12, 18), h: R(30, 78), s: rnd() * .999 });
  const walls = boxes(near, buildingMaterial(NYC, false)), shops = [shopAtlas()], fars = boxes(far, buildingMaterial(PARK, true)); walls.material.uniforms.uShops.value = shops[0]; only(walls, 0, 1); only(fars, 0); scene.add(walls, fars);
  const tank = new Parts().add(G.cyl(1.1, 1.1, 1.9, 16), 0x6b4630, { at: [0, 2.2, 0], rough: .9 }).add(G.cone(1.25, .8, 16), 0x3a2a30, { at: [0, 3.5, 0], rough: .8 }); [[-.7, -.7], [.7, -.7], [-.7, .7], [.7, .7]].forEach(([x, z]) => tank.add(G.cyl(.07, .07, 1.4, 6), 0x2a2a38, { at: [x, .6, z] })); tank.add(G.ball(8, 6), 0xff3040, { at: [0, 4.05, 0], sc: .11, glow: 5 });
  only(plain(scatter(tank.build(), NYC, tanks)), 0, 1);
  // Striped awnings over most shops, with warm light under them, and little trees by the doors
  const aw = [[0xe8343c, 0xfff2dc], [0x18a090, 0xfff2dc], [0xf08a20, 0x4a1c4a]].map(([a, b]) => { const P = new Parts(); for (let i = 0; i < 8; i++) { const z = (i - 3.5) * .5, col = i % 2 ? b : a; P.add(new T.BoxGeometry(1.35, .06, .5), col, { at: [-.6, 3.62, z], rot: [0, 0, .42], glow: .16 }).add(G.cyl(.25, .25, .05, 8), col, { at: [-1.2, 3.33, z], rot: [0, 0, Math.PI / 2], glow: .16 }); } return P.add(new T.BoxGeometry(.9, .03, 3.7), 0xffb060, { at: [-.5, 3.3, 0], glow: 1.5 }).build(); }), awn = [[], [], []], pots = [];
  near.forEach(q => { if (q.y) return; const n = Math.max(1, Math.floor(q.d / 5)), sw = q.d / n, s = q.x > 0 ? 1 : -1; for (let i = 0; i < n; i++) { const z = q.z - q.d / 2 + sw * (i + .5); if (rnd() < .7) awn[Math.floor(rnd() * 3)].push({ x: s * 9.75, z, r: s > 0 ? 0 : Math.PI, s: sw / 5.2, y: .55 * (1 - sw / 5.2) * 3.4 }); if (rnd() < .4) pots.push({ x: s * 9.1, z: z + sw * .5, y: .2, s: R(.8, 1.15) }); } });
  aw.forEach((g, i) => scene.add(only(scatter(g, NYC, awn[i]), 0, 1)));
  const pot = new Parts().add(G.cyl(.3, .22, .5, 8), 0x8a3c2a, { at: [0, .25, 0], rough: .8 }).add(G.cyl(.04, .05, .7, 6), 0x5a3a24, { at: [0, .8, 0] }).add(new T.IcosahedronGeometry(.42, 1), 0x2c9a58, { at: [0, 1.3, 0], rough: .9, glow: .08 }).add(new T.IcosahedronGeometry(.26, 1), 0x38b868, { at: [0, 1.85, 0], rough: .9, glow: .08 }); [[.36, 1.35, .2], [-.3, 1.2, .3], [.1, 1.9, .24], [-.2, 1.5, -.32], [.3, 1.1, -.25]].forEach(p => pot.add(G.ball(6, 4), 0xffe2a0, { at: p, sc: .05, glow: 6 }));
  only(plain(scatter(pot.build(), NYC, pots)), 0, 1);
  // Neon signs
  const atlas = signAtlas(), signGeo = new T.PlaneGeometry(1, 1), signs = [], uvw = i => [(i % 2) * .25, 1 - ((i >> 1) + 1) * .25, .25, .25], uvt = i => [.5 + (i % 4) * .125, 1 - ((i >> 2) + 1) * .5, .125, .5];
  const add = (range, x, y, z, w, h, ry, uv) => signs.push({ range, x, y, z, w, h, ry, uv });
  // The studio's name, seen on every block or two, turned towards the player and clear of the wall
  const LA = [0, .5, 1, .5], LB = [0, 0, .375, .5], brand = brandAtlas(), named = (range, x, y, z, w, tall) => signs.push({ range, x, y, z, w, h: tall ? w * 1.333 : w / 2, ry: x > 0 ? -.32 : .32, uv: tall ? LB : LA, brand: true });
  for (let z = 30, i = 0; z < LOOP; z += 70, i++) { const s = i & 1 ? -1 : 1; named(0, s * 6.8, 7.0, z, 5.4, false); named(1, -s * 7.4, 7.8, z + 6, 4.4, true); }
  // Few, large and in line, so the buildings can be seen: slim signs at one height in Midtown,
  // and in Times Square one big screen along the wall per block, with a slim sign between screens.
  let k = 0; for (let z = 12, i = 0; z < LOOP; z += 35, i++) { const s = i & 1 ? 1 : -1; add(0, s * 8.7, 7.4, z, 1.9, 3.8, 0, uvt(k++ % 8)); }
  for (let z = 10, i = 0; z < LOOP; z += 35, i++) for (const s of [-1, 1]) { add(1, s * 8.0, 13, z + (s > 0 ? 17 : 0), 10, 5, -s * 1.25, uvw((i * 2 + (s > 0 ? 1 : 0)) % 8)); if ((i + (s > 0 ? 1 : 0)) % 2) add(1, s * 8.6, 7.4, z + 9 + (s > 0 ? 17 : 0), 2, 4, 0, uvt(k++ % 8)); }
  C.boards = (L, range, map, own) => { const g = signGeo.clone(), a = new Float32Array(L.length * 4), m = new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { map: { value: own ? brand : map }, uAmp: { value: own ? .52 : 1 } },
      vertexShader: `attribute vec4 aUv; varying vec2 vU,vQ; varying float vD,vI; uniform vec2 uRange; ${BEND_GLSL} void main(){ vQ=uv; vU=aUv.xy+uv*aUv.zw; vec4 q=instanceMatrix*vec4(position,1.); float iz=instanceMatrix[3].z,nz=wrapZ(iz),s=uScroll-nz; q.z+=nz-iz; vI=iz; if(s<uRange.x||s>uRange.y) q=vec4(0.,-9999.,0.,1.); vec4 w=modelMatrix*q; w.xyz=bendWorld(w.xyz); vec4 mv=viewMatrix*w; vD=-mv.z; gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `varying vec2 vU,vQ; varying float vD,vI; uniform sampler2D map; uniform vec3 uFogColor; uniform vec2 uFogRange; uniform float uTime,uAmp; void main(){ vec3 c=texture2D(map,vU).rgb; float fl=.88+.12*sin(uTime*3.+vI*2.)-.5*step(.985,sin(uTime*1.7+vI*7.)*sin(uTime*23.+vI)); float sw=smoothstep(.12,0.,abs(fract(vQ.x*.6+vQ.y*.2-uTime*.22+vI*.1)-.5)); c=c*c*3.3*uAmp*mix(1.,fl,uAmp)+c*sw*1.2*uAmp*uAmp; c*=gl_FrontFacing?1.:.15; c=mix(c,uFogColor,smoothstep(uFogRange.x*1.2,uFogRange.y,vD)); gl_FragColor=vec4(c,1.); }` });
    Object.keys(U).forEach(q => { m.uniforms[q] = U[q]; }); m.uniforms.uRange = { value: range }; const im = new T.InstancedMesh(g, m, L.length), o = new T.Object3D();
    L.forEach((q, i) => { o.position.set(q.x, q.y, -q.z); o.rotation.set(0, q.ry, 0); o.scale.set(q.w, q.h, 1); o.updateMatrix(); im.setMatrixAt(i, o.matrix); a.set(q.uv, i * 4); }); g.setAttribute('aUv', new T.InstancedBufferAttribute(a, 4)); im.frustumCulled = false; scene.add(im); return im; };
  [[v2(-FAR, D1), 0], [v2(D1 - 30, D2), 1], [v2(-FAR, D1), 0, true], [v2(D1 - 30, D2), 1, true]].forEach(([range, idx, own]) => only(C.boards(signs.filter(q => q.range === idx && !!q.brand === !!own), range, atlas, own), ...(own ? [0, 1] : [0])));
  Object.assign(C, { LA, LB, uvw, uvt });
  // Lamps (all districts)
  const every = C.every = (step, off, x, extra = {}) => { const L = []; for (let z = off; z < LOOP - 1; z += step) for (const s of [-1, 1]) L.push({ x: s * x, z: z + (s > 0 ? (extra.stag || 0) : 0), r: s > 0 ? Math.PI : 0, ...(extra.f ? extra.f(s) : {}) }); return L; };
  const lamp = new Parts().add(G.cyl(.06, .10, 5.4, 10), 0x232a45, { at: [0, 2.7, 0], metal: .7, rough: .35 }).add(G.cyl(.2, .26, .5, 12), 0x232a45, { at: [0, .25, 0], metal: .7, rough: .4 }).add(G.tor(.55, .05, Math.PI, 14, 8), 0x232a45, { at: [.55, 5.35, 0], metal: .7, rough: .35 }).add(G.cone(.34, .28, 16), 0x232a45, { at: [1.1, 5.32, 0], metal: .6, rough: .4 }).add(G.ball(14, 10), 0xffc27a, { at: [1.1, 5.14, 0], sc: [.24, .2, .24], glow: 7 });
  scene.add(only(scatter(lamp.build(), NYC, every(28, 14, 5.3)), 0, 1));
  const plamp = new Parts().add(G.cyl(.05, .09, 3.2, 10), 0x1a2c2a, { at: [0, 1.6, 0], metal: .6, rough: .4 }).add(G.cyl(.17, .22, .4, 10), 0x1a2c2a, { at: [0, .2, 0], metal: .6 }).add(G.ball(10, 8), 0xd8f2ff, { at: [0, 3.45, 0], sc: [.27, .34, .27], glow: 5 }).add(G.cone(.2, .2, 12), 0x1a2c2a, { at: [0, 3.85, 0] });
  scene.add(scatter(plamp.build(), PARK, every(28, 14, 5.3)));
  // Street life
  const hyd = new Parts().add(G.cyl(.17, .2, .62, 16), 0xe0302a, { at: [0, .38, 0], rough: .35 }).add(G.ball(), 0xe0302a, { at: [0, .7, 0], sc: [.19, .15, .19], rough: .35 }).add(G.cyl(.09, .09, .5, 12), 0xf2c14a, { at: [0, .5, 0], rot: [0, 0, Math.PI / 2], metal: .6, rough: .3 }).add(G.cyl(.26, .26, .08, 16), 0xb0221e, { at: [0, .05, 0] });
  only(plain(scatter(hyd.build(), NYC, every(47, 6, 5.15, { stag: 20 }).map(q => ({ ...q, y: .2 })))), 0, 1);
  const cart = new Parts().add(G.box(1.1, .95, 1.9, .1), 0xe8edf5, { at: [0, .85, 0], metal: .7, rough: .25 }).add(G.box(1.14, .3, 1.94, .05), 0xe03028, { at: [0, .95, 0], rough: .4 }).add(G.cyl(.04, .04, 1.7, 8), 0xdddddd, { at: [0, 2, 0], metal: .8 }); for (let i = 0; i < 8; i++) cart.add(new T.ConeGeometry(1.45, .62, 3, 1, true, i * Math.PI / 4, Math.PI / 4), i % 2 ? 0xffd23a : 0xe03028, { at: [0, 2.95, 0], glow: .25 }); cart.add(G.cyl(.32, .32, 1.2, 18), 0x1a1a22, { at: [0, .32, .55], rot: [0, 0, Math.PI / 2] }).add(G.cyl(.32, .32, 1.2, 18), 0x1a1a22, { at: [0, .32, -.55], rot: [0, 0, Math.PI / 2] }).add(G.cap(.1, .5), 0xc9572a, { at: [-.2, 1.42, .3], rot: [Math.PI / 2, 0, 0], glow: .3 }).add(G.ball(12, 8), 0xfff0c0, { at: [0, 2.5, 0], sc: .12, glow: 6 });
  C.cart = cart.build(); scene.add(only(scatter(C.cart, NYC, [{ x: -6.8, z: 34, y: .2 }, { x: 6.9, z: 96, y: .2, r: Math.PI }, { x: -6.8, z: 176, y: .2 }, { x: 6.9, z: 238, y: .2, r: Math.PI }]), 0));
  const tl = new Parts().add(G.cyl(.07, .11, 6.2, 10), 0x2b3350, { at: [0, 3.1, 0], metal: .6, rough: .4 }).add(G.cyl(.05, .05, 1.3, 8), 0x2b3350, { at: [.55, 6, 0], rot: [0, 0, Math.PI / 2], metal: .6, rough: .4 }).add(G.box(.42, 1.15, .36, .08), 0xf2b01e, { at: [1.0, 5.7, 0], rough: .4 }); [[0xff3a30, .5, .36], [0xffb020, .5, 0], [0x3dff8a, 7, -.36]].forEach(([c, g, y]) => tl.add(G.cyl(.13, .13, .06, 16), c, { at: [1.0, 5.7 + y, .19], rot: [Math.PI / 2, 0, 0], glow: g })); tl.add(G.box(.9, .3, .06, .02), 0x0f7a45, { at: [.1, 6.35, .06], glow: .5 });
  scene.add(only(scatter(tl.build(), NYC, [{ x: -5.0, z: 1 }, { x: -5.0, z: 71 }, { x: -5.0, z: 141 }, { x: -5.0, z: 211 }]), 0));
  const bag = new Parts().add(G.ball(12, 9), 0x15161f, { at: [0, .3, 0], sc: [.42, .36, .4], rough: .3 }).add(G.ball(12, 9), 0x1d1f2b, { at: [.5, .24, .15], sc: [.34, .29, .33], rough: .3 }).add(G.box(.7, .5, .5, .03), 0xa87a48, { at: [.1, .25, -.6], rough: .9 });
  only(plain(scatter(bag.build(), NYC, every(39, 20, 6.2, { stag: 13 }).map(q => ({ ...q, y: .2 })))), 0);
  // Park
  const makeTree = leaf => { const tree = new Parts().add(G.cyl(.16, .3, 2.6, 8), 0x4a3324, { at: [0, 1.3, 0], rough: .95 }); [[0, 3.5, 0, 1.55, 0x1f8a55], [.95, 3.0, .3, 1.1, 0x187048], [-.9, 3.1, -.25, 1.15, 0x2a9c5a], [.2, 4.5, -.2, 1.1, 0x35b566], [-.3, 3.3, .9, 1.0, 0x23804c], [.4, 3.6, -.95, 1.0, 0x1b7a4e]].forEach(([x, y, z, r, c], i) => { if (leaf) c = leaf[i]; const g = new T.IcosahedronGeometry(1, 2), P = g.attributes.position, N = g.attributes.normal, v = new T.Vector3(); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const n = Math.sin(v.x * 7 + x * 9) * Math.sin(v.y * 8 + y) * Math.sin(v.z * 7.5 + z * 5); P.setXYZ(i, v.x * (1 + n * .16), v.y * (1 + n * .16), v.z * (1 + n * .16)); N.setXYZ(i, v.x + n * .3, v.y + n * .2, v.z - n * .3); } tree.add(g, c, { at: [x, y, z], sc: r, rough: .85, glow: leaf ? .16 : .05 }); }); for (let i = 0; i < 16; i++) { const a = i * 2.4, y = 2.5 + (i % 6) * .42, q = 1.95 - Math.abs(y - 3.3) * .62; tree.add(new T.IcosahedronGeometry(1, 0), i % 3 ? 0xffe2a0 : 0xfff6e0, { at: [Math.cos(a) * q, y, Math.sin(a) * q], sc: .055, glow: 6 }); } return tree.build(); };
  const tr = [], bl = []; for (const s of [-1, 1]) for (const [x, st] of [[8.6, 14], [14.5, 14], [23, 19]]) for (let z = R(0, 6); z < LOOP - 3; z += st) (rnd() < (x < 9 ? .42 : .28) ? bl : tr).push({ x: s * (x + R(-.8, .8)), z, r: R(0, 6), s: R(.9, 1.35), y: .15 });
  // Green trees, and blossom trees in pink that glow under the lamps
  C.trees = [scatter(makeTree(), PARK, tr), scatter(makeTree([0xff8fc0, 0xf56aa8, 0xffa8d0, 0xffc4e0, 0xe85a9a, 0xff7ab4]), PARK, bl)]; C.trees.forEach(m => only(m, 0)); scene.add(...C.trees); engine.noMirror.push(...C.trees);
  // Lanterns hung over the road, a dog statue on a rock, flower beds. No lanterns in the boss fight, so the cat stays clear.
  const lan = new Parts(), LC = [0xffc46a, 0xff7ab4, 0x6affd8, 0xffe08a, 0xa890ff]; for (let i = 0; i <= 14; i++) { const u = i / 14, X = (u - .5) * 14, Y = 10.6 - 4 * u * (1 - u) * 1.7; if (i < 14) { const u2 = (i + 1) / 14, Y2 = 10.6 - 4 * u2 * (1 - u2) * 1.7; lan.add(new T.BoxGeometry(1.02, .035, .035), 0x141a22, { at: [X + .5, (Y + Y2) / 2, 0], rot: [0, 0, Math.atan2(Y2 - Y, 1)] }); } if (i && i < 14) lan.add(G.ball(8, 6), LC[i % 5], { at: [X, Y - .34, 0], sc: [.24, .29, .24], glow: 2.6 }); }
  [-7, 7].forEach(X => lan.add(G.cyl(.07, .12, 10.6, 8), 0x1a2c2a, { at: [X, 5.3, 0], metal: .6, rough: .4 })); scene.add(only(scatter(lan.build(), new T.Vector2(D2 + 12, BOSS_AT - 8), Array.from({ length: 10 }, (_, i) => ({ x: 0, z: 9 + i * 28 }))), 0));
  const br = { metal: .75, rough: .34 }, BZ = 0xb07a3a, st = new Parts().add(new T.IcosahedronGeometry(1, 1), 0x5a6078, { at: [0, .5, 0], sc: [1.5, .9, 1.3], rough: .95 }).add(G.ball(12, 9), BZ, { at: [0, 1.85, -.1], sc: [.42, .62, .5], ...br }).add(G.ball(12, 9), BZ, { at: [0, 2.72, .16], sc: [.42, .38, .40], ...br }).add(G.ball(10, 7), BZ, { at: [0, 2.6, .52], sc: [.2, .16, .24], ...br }).add(G.ball(8, 6), BZ, { at: [.1, 1.5, -.7], sc: [.14, .14, .4], ...br });
  [-1, 1].forEach(q => st.add(G.cone(.17, .42, 8), BZ, { at: [q * .25, 3.15, .08], rot: [0, 0, -q * .2], ...br }).add(G.cap(.1, .8), BZ, { at: [q * .2, 1.6, .38], ...br })); st.add(G.ball(8, 6), 0xffd9a0, { at: [0, .95, 1.35], sc: .13, glow: 6 }); only(plain(scatter(st.build(), PARK, [{ x: -7.4, z: 40, r: .7 }, { x: 7.4, z: 132, r: -.7 }, { x: -7.4, z: 222, r: .7 }])), 0);
  const bed = new Parts().add(G.box(.9, .22, 3.4, .06), 0x2a5a3a, { at: [0, .11, 0], rough: .95 }); for (let i = 0; i < 16; i++) { const c = [0xff6a9a, 0xffd257, 0xfff4f8, 0xa88aff][i % 4]; bed.add(G.ball(6, 5), c, { at: [((i * 7) % 5 - 2) * .16, .34 + (i % 3) * .06, (i - 7.5) * .21], sc: .13, glow: .5 }); }
  only(plain(scatter(bed.build(), PARK, every(28, 9, 5.35, { stag: 9 }).map(q => ({ ...q, y: .2, r: 0 })))), 0);
  const bench = new Parts(); [0, .16, .32].forEach(o => bench.add(G.box(.13, .05, 1.9, .02), 0x9a6338, { at: [o, .5, 0], rough: .7 })); [.68, .86].forEach(y => bench.add(G.box(.05, .13, 1.9, .02), 0x9a6338, { at: [-.1, y, 0], rough: .7 })); [-.8, .8].forEach(z => bench.add(G.box(.5, .5, .07, .02), 0x1c2b2b, { at: [.1, .25, z], metal: .5 }));
  plain(scatter(bench.build(), PARK, every(28, 2, 6.4, { stag: 14 }).map(q => ({ ...q, y: .2 })))).userData.places = [0, 2];
  // Only send what the camera can see: nothing behind it, nothing lost in the fog, nothing from another district
  const sets = [], track = L => sets.push(...L.filter(o => o.isInstancedMesh).map(o => { const n = o.count, at = Object.values(o.geometry.attributes).filter(a => a.isInstancedBufferAttribute); return { o, n, w: o.userData.places, r: o.material.userData.range || (o.material.uniforms && o.material.uniforms.uRange.value), M: o.instanceMatrix.array.slice(), at, A: at.map(a => a.array.slice()), z: o.material.isShaderMaterial ? 16 : 9 }; }).filter(q => q.r)); track(scene.children);
  let seen = -1e9; C.near = false; C.cull = (d, near = false) => { if (Math.abs(d - seen) < 3 && near === C.near) return; seen = d; C.near = near; for (const q of sets) { let k = 0; const far = near && q.z < 16 ? -105 : -205; const { o, r, M } = q; if ((!q.w || q.w.includes(C.place)) && d + 262 > r.x && d - 30 < r.y) for (let i = 0; i < q.n; i++) { const w = M[i * 16 + 14] + d, z = w - Math.floor(w / LOOP) * LOOP - (LOOP - 26), s = d - z; if (z > q.z + 3 || z < far || s < r.x - 3 || s > r.y + 3) continue; for (let j = 0; j < 16; j++) o.instanceMatrix.array[k * 16 + j] = M[i * 16 + j]; q.at.forEach((a, e) => { for (let j = 0; j < a.itemSize; j++) a.array[k * a.itemSize + j] = q.A[e][i * a.itemSize + j]; }); k++; }
    o.count = k; o.visible = k > 0; if (k) { o.instanceMatrix.needsUpdate = true; q.at.forEach(a => { a.needsUpdate = true; }); } } };
  // Another round, another part of town. Its scenery is only built when someone gets that far.
  C.addPlace = (place, list, more = {}) => { list.forEach(m => { m.userData.places = [place]; if (!m.parent) scene.add(m); }); track(list); list.forEach(m => { m.count = 0; m.visible = false; }); if (more.shops) shops[place] = more.shops; };
  C.setPlace = place => { C.place = place; U.uPlace.value = place; walls.material.uniforms.uShops.value = shops[place] || shops[0]; seen = -1e9; };
  // Lights
  C.hemi = new T.HemisphereLight(0x8a96ff, 0x3a2440, 1.5); C.key = new T.DirectionalLight(0xc0ccff, 2.4); C.key.position.set(-7, 15, 9); C.key.target.position.set(0, 0, -6);
  C.key.castShadow = true; C.key.shadow.mapSize.set(1024, 1024); Object.assign(C.key.shadow.camera, { left: -8, right: 8, top: 16, bottom: -22, near: 1, far: 60 }); C.key.shadow.bias = -.0008; C.key.shadow.normalBias = .03; C.key.shadow.radius = 3;
  C.rim = new T.DirectionalLight(0x46ffe0, 1.6); C.rim.position.set(8, 6, -10); C.fill = new T.PointLight(0xffb27a, 14, 14, 1.8); C.fill.position.set(2.5, 3.2, 4.5);
  C.blast = new T.PointLight(0x5effdc, 0, 16, 1.6); C.blast.position.set(0, 1.4, -3); scene.add(C.hemi, C.key, C.key.target, C.rim, C.fill, C.blast);
  // Blend between district moods
  const c = {}; Object.keys(THEMES[0][0]).forEach(q => { c[q] = new T.Color(); }); const A = new T.Color(), B = new T.Color();
  C.setMood = f => { f = Math.max(0, Math.min(2, f)); const i = Math.min(1, Math.floor(f)), k = f - i; Object.keys(c).forEach(q => c[q].copy(A.set(THEMES[C.place][i][q])).lerp(B.set(THEMES[C.place][i + 1][q]), k));
    U.uFogColor.value.copy(c.fog); U.uMist.value.copy(c.fog).multiplyScalar(1.5).lerp(c.low, .22); U.uGlowA.value.copy(c.a); U.uGlowB.value.copy(c.b); U.uDistrict.value.set(Math.max(0, 1 - f), 1 - Math.abs(f - 1), Math.max(0, f - 1)); const s = C.sky.material.uniforms; s.cTop.value.copy(c.top); s.cMid.value.copy(c.mid); s.cLow.value.copy(c.low); C.hemi.color.copy(c.sky); C.hemi.groundColor.copy(c.gnd); C.key.color.copy(c.key); LIT.uSky.value.copy(c.sky); LIT.uGnd.value.copy(c.gnd); LIT.uKey.value.copy(c.key); C.rim.color.copy(c.a); };
  C.setMood(0); return C;
}
export { signAtlas, shopAtlas, scatter, boxes, buildingMaterial };
