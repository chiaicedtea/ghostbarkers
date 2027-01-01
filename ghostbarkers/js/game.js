// Ghostbarkers: rules, run flow and screens.
import * as T from '../vendor/three.min.js';
import * as K from './config.js';
import { Engine, U } from './engine.js';
import { buildDog, buildMeow, buildTrap, makeGhost, makeProp, props, GHOSTS, TOY } from './models.js';
import { buildCity } from './city.js';
import { Particles, Beam, Decals, Funnel, makeTag } from './fx.js';
import { Sound } from './audio.js';
import { PATTERNS, MOVERS } from './patterns.js';
import { openPlace, placeOf } from './places.js';
import { svg, path } from './icons.js';
import { Board } from './board.js';
import { word, LANG, RTL } from './words.js';

const $ = q => document.querySelector(q), $$ = q => [...document.querySelectorAll(q)], body = document.body;
const rand = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)], clamp = (x, a, b) => Math.max(a, Math.min(b, x)), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const PERKS = { power: '#ff7a2f', twin: '#1fc7a8', chain: '#4a7dff', magnet: '#e23a5c', double: '#d9a400', zoomer: '#b04ae0', heart: '#ff3d68' };
const PICON = { double: 'star', zoomer: 'paw' }, PNUM = { double: '\u00d72', heart: '+1' }; // a few upgrades also show a number

// ---------- Save ----------
const save = { best: 0, bones: 0, dog: 'corgi', seen: false, muted: false, won: false, level: 1, lvl: 1, missions: [], mlv: {}, tips: {} };   // level: furthest one opened, lvl: the one picked
try { Object.assign(save, JSON.parse(localStorage.getItem(K.SAVE_KEY) || '{}')); } catch (e) {}
const store = () => { try { localStorage.setItem(K.SAVE_KEY, JSON.stringify(save)); } catch (e) {} };
delete save.outfit; if (save.won && save.level < 2) save.level = save.lvl = 2;
if (!K.DOGS.some(d => d.id === save.dog)) save.dog = 'corgi';

// ---------- World ----------
const snd = new Sound(); snd.muted = save.muted;
let E, city, dog, meow, trap, funnel, fxp, beams, arcs, dec, boneMesh, heroHolder;
const G = { mode: 'menu', paused: false, t: 0, dist: 0 };
window.GB = G;

function resetRun() {
  clearEnts();
  Object.assign(G, { dist: 0, speed: 0, lane: 1, x: 0, vx: 0, jump: 0, y: 0, hearts: K.HEARTS, inv: 0, slow: 0, combo: 0, comboT: 0, maxCombo: 0, score: 0, shown: 0, bones: 0, busts: 0, zooms: 0, zoom: 0, zoomT: 0, perks: {}, nextRow: save.seen ? 46 : 1e9, queue: [], district: -1, gates: [...K.GATES_AT], laneT: -9, fromLane: 1, run: 0, boss: null, boneRun: 0, boneT: 0, gold: 0, hitstop: 0, ts: 1, tsTarget: 1, shake: 0, over: false, lastPat: null, readyT: 0, beamK: 0, fired: false, pads: [...K.PADS_AT], lap: 0, revives: 0, banked: 0, jumpD: 0.64, jumpH: 2.15, clearedAll: false, crowned: false, stepT: 0, movers: 0 });
  picks(null); setPlace(0);
  G.goldAt = [rand(330, 470), rand(900, 1080), rand(1350, 1500)];
  if (!save.seen) { G.tut = 0; [[44, '.C.'], [84, 'FFF'], [122, 'g.b'], [134, 'g.b'], [172, 'bgb'], [LESSON_WALL, 'CCC']].forEach(([d, r]) => placeRow(r, d)); G.nextRow = LESSON_WALL + 54; } else G.tut = -1;
}
// Which part of town: Manhattan first, then Chinatown, then Coney Island, then around again
function setPlace(p) { G.place = p; if (G.sim || !city) return; openPlace(city, p); if (city.place !== p) city.setPlace(p); meow && meow.wear(p); }
const ents = G.ents = [];
function addEnt(e) { ents.push(e); return e; }
function drop(e) { e.dead = true; if (e.mesh) { E.scene.remove(e.mesh); if (e.mesh.userData.pool) { e.mesh.userData.pool.push(e.mesh); } else if (e.kind === 'gate') { const m = e.mesh.children[0].material; m.uniforms.map.value.dispose(); m.dispose(); } e.mesh = null; } }
function clearEnts() { ents.forEach(e => e.dead || drop(e)); ents.length = 0; dec && dec.lanes.forEach((_, i) => dec.lane(i, 0, 0, 1, 0)); }
const GH = { boo: [0.32, 100], weaver: [0.42, 150], splitter: [0.52, 180], mini: [0.14, 60], dasher: [0.5, 250], gold: [1.15, 1000] };
function addGhost(kind, lane, z) { const m = makeGhost(kind); E.scene.add(m); const [hp, pts] = GH[kind], h = hp * K.DISTRICTS[clamp(G.district, 0, 2)].ghostHp * (1 + 0.15 * (G.lap || 0)); m.position.set(K.LANES[lane], 0.75, z); return addEnt({ kind: 'ghost', type: kind, lane, x: K.LANES[lane], z, y: 0.75, hp: h, max: h, pts, mesh: m, ph: Math.random() * 6, hop: rand(0.5, 1.1), st: 0, t: 0 }); }
const SIZE = { cab: [2.1, 99], mallow: [0.6, 0.85], fence: [0.4, 0.8], cone: [0.4, 0.7], scooter: [0.7, 1.15], bumper: [0.8, 0.95], wave: [0.3, 0.6] };   // half length, and how high to jump to clear it
function addProp(name, lane, z) { const m = makeProp(name === 'cab' && G.place === 2 ? 'van' : name); m.position.set(K.LANES[lane], 0, z); if (name === 'cone') m.rotation.y = rand(-0.4, 0.4); E.scene.add(m); return addEnt({ kind: 'block', type: name, lane, x: K.LANES[lane], z, mesh: m, half: SIZE[name][0], clear: SIZE[name][1], st: 0 }); }
const lapK = () => 1 + (G.lap || 0) * K.LAP_SPEED;
const addBone = (lane, z, y = 0.85) => addEnt({ kind: 'bone', x: K.LANES[lane], y, z });
function boneArc(lane, z) { for (let i = -2; i <= 2; i++) addBone(lane, z + i * 1.9, 2.75 - i * i * 0.33); }
function placeRow(row, d) {
  const z = -(d - G.dist);
  [...row].forEach((c, l) => {
    if (c === 'C') addProp('cab', l, z); else if (c === 'k') addProp('cone', l, z); else if (c === 'F') addProp('fence', l, z); else if (c === 'A') { addProp('fence', l, z); boneArc(l, z); } else if (c === 'B') boneArc(l, z);
    else if (c === 'b') for (let i = 0; i < 4; i++) addBone(l, z - i * 2.4 + 3.6);
    else if (c === 'M') { const e = addProp(G.place === 2 ? 'bumper' : 'scooter', l, z); e.from = l; e.to = [l + 1, l - 1].find(q => q >= 0 && q < 3 && row[q] === '.') ?? l; e.ph = Math.random(); }
    else if (c === 'D') addGhost('dasher', l, z); else if (c === 'S') addGhost('splitter', l, z);
    else if (c === 'g') { const D = G.district, r = Math.random(); addGhost(D < 1 ? (r < 0.82 ? 'boo' : 'weaver') : D === 1 ? (r < 0.55 ? 'boo' : r < 0.85 ? 'weaver' : 'splitter') : (r < 0.4 ? 'boo' : r < 0.72 ? 'weaver' : r < 0.9 ? 'splitter' : 'dasher'), l, z); }
  });
}
function spawnAhead() {
  const horizon = G.dist + 118;
  while (G.nextRow < horizon && G.nextRow < K.BOSS_AT - 25) {
    const g = G.gates[0]; if (g && G.nextRow > g - 38) { placeGates(g); G.gates.shift(); G.nextRow = Math.max(G.nextRow, g + 18); G.queue = []; continue; }
    const pd = G.pads[0]; if (pd && G.nextRow > pd - 8) { G.pads.shift(); G.queue = []; const l = Math.floor(Math.random() * 3), di = districtAt(pd); for (let q = 0; q < 3; q++) if (q === l) { const m = makeProp('pad'); m.position.set(K.LANES[l], 0, -(G.nextRow - G.dist)); E.scene.add(m); addEnt({ kind: 'pad', x: K.LANES[l], lane: l, z: -(G.nextRow - G.dist), mesh: m }); for (let i = 1; i < 4; i++) addBone(l, -(G.nextRow - G.dist) + i * 2.4); } else if (di) addProp(di > 1 ? 'cab' : 'cone', q, -(G.nextRow - G.dist)); G.nextRow += 16; continue; }
    const di = districtAt(G.nextRow), D = K.DISTRICTS[di];
    if (!G.queue.length) { let p; const own = MOVERS[G.place], fresh = own && G.movers < 1; do p = own && (fresh || Math.random() < 0.3) ? (G.movers++, fresh ? own[0] : pick(own)) : pick(PATTERNS[Math.min(3, pick(D.tiers) + (G.lap ? 1 : 0))]); while (p === G.lastPat); G.lastPat = p; const flip = Math.random() < 0.5; G.queue = p.map(r => (flip ? [...r].reverse().join('') : r)); if (di < 2 || Math.random() < 0.5) G.queue.push('...'); }   // a clear row to breathe and aim: after every layout, or every other one near the end
    const keep = G.district; G.district = di; placeRow(G.queue.shift(), G.nextRow); G.district = keep; G.nextRow += D.gap * lapK();
  }
}
const districtAt = d => (d < K.DISTRICTS[0].length ? 0 : d < K.PARK_START ? 1 : 2);
function placeGates(d) {
  let ids = Object.keys(PERKS).filter(p => p !== 'heart' && (G.perks[p] || 0) < (K.PERK_MAX[p] || 1)); ids = ids.sort(() => Math.random() - 0.5).slice(0, 3); while (ids.length < 3) ids.push('heart');
  if (d < 200 && !ids.includes('power') && !ids.includes('twin')) ids[0] = Math.random() < 0.5 ? 'power' : 'twin'; // the first pick always offers a blaster upgrade
  if (G.hearts < K.HEARTS && Math.random() < 0.25) ids[Math.floor(Math.random() * 3)] = 'heart';
  ids.forEach((id, l) => { const m = makeTag(PERKS[id], x => { const n = PNUM[id], z = n ? 4.4 : 6; x.save(); x.translate(128 - 12 * z, (n ? 140 : 172) - 12 * z); x.scale(z, z); x.fill(path(PICON[id] || id), 'evenodd'); x.restore(); if (n) { x.font = '400 66px "Lilita One"'; x.fillText(n, 128, 226); } });
    m.position.set(K.LANES[l], 0, -(d - G.dist)); E.scene.add(m); addEnt({ kind: 'gate', id, lane: l, x: K.LANES[l], z: -(d - G.dist), mesh: m }); });
}

// ---------- Screen bits ----------
const v3 = new T.Vector3(), v3b = new T.Vector3();
function project(x, y, z, out) { const d = Math.min(z, 0), q = d * d; v3.set(x + q * U.uBend.value.x, y - q * U.uBend.value.y, z).project(E.camera); out.x = (v3.x * 0.5 + 0.5) * innerWidth; out.y = (-v3.y * 0.5 + 0.5) * innerHeight; return v3.z < 1; }
const pops = Array.from({ length: 14 }, () => { const d = document.createElement('div'); d.className = 'pop'; d.style.opacity = 0; $('#fx').append(d); return { d, t: 1 }; }); let popI = 0, popN = 0, popT = 0; const scr = {};
function pop(txt, x, y, z, col = '#fff', size = 26, ic = '') { if (G.sim) return; const p = pops[popI = (popI + 1) % pops.length]; if (!project(x, y, z, scr)) return; p.t = 0; popN = G.t - popT < 0.3 ? (popN + 1) % 4 : 0; popT = G.t; p.x = scr.x; p.y = clamp(scr.y, 190, innerHeight - 90) - popN * 34; if (ic) p.d.innerHTML = svg(ic) + txt; else p.d.textContent = txt; p.d.style.color = col; p.d.style.fontSize = size + 'px'; p.w = p.d.offsetWidth; p.x = clamp(p.x, p.w / 2 + 6, innerWidth - p.w / 2 - 6); }
function updPops(dt) { pops.forEach(p => { if (p.t >= 1) return; p.t += dt / 0.85; const s = p.t < 0.15 ? p.t / 0.15 * 1.3 : p.t < 0.28 ? 1.3 - (p.t - 0.15) * 2.3 : 1; p.d.style.transform = `translate(${p.x - p.w / 2}px,${p.y - p.t * 54}px) scale(${s})`; p.d.style.opacity = p.t >= 1 ? 0 : Math.min(1, (1 - p.t) * 3); }); }
// Big announcement made of pictures: banner([icon, color], ...) or plain numbers
let bannerWord = ''; function banner(...a) { if (G.sim) return; const said = bannerWord; bannerWord = ''; const e = $('#banner'); e.classList.remove('go'); void e.offsetWidth; e.innerHTML = a.map(q => Array.isArray(q) ? `<span style="color:${q[1]}">${svg(q[0])}</span>` : `<b>${q}</b>`).join('') + (said ? `<p>${said}</p>` : ''); e.classList.add('go'); }
let toastT; function toast(k, s = '') { const e = $('#toast'); e.innerHTML = svg(k) + s; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 2200); }
const KEYS = matchMedia('(hover: hover) and (pointer: fine)').matches, CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
// The first lesson: three steps at the top, ticked off one by one, with one word for the move
const LESSON_WALL = 226; let coachKey = ''; function coach(n, w = '') { if (G.sim || coachKey === n + w) return; coachKey = n + w; const e = $('#coach'); e.classList.toggle('on', n >= 0); if (n < 0) return; e.classList.toggle('word', n === 9); e.querySelectorAll('li').forEach((l, i) => { l.className = i < n ? 'ok' : i === n ? 'now' : ''; }); const p = e.querySelector('p'); p.textContent = w && !(KEYS && w === 'swipe') ? word(w) : ''; p.style.setProperty('--n', p.textContent.length); p.style.animation = 'none'; void p.offsetWidth; p.style.animation = ''; }
let hintKey = ''; function hint(k) { if (hintKey === k) return; hintKey = k; const h = $('#hint'); h.className = k ? 'on ' + k : ''; }
const buzz = p => { try { !G.sim && navigator.vibrate && navigator.vibrate(p); } catch (e) {} };
const shown = {}; const set = (k, v, f) => { if (shown[k] !== v) { shown[k] = v; f(v); } };
const mult = () => Math.min(8, 1 + Math.floor(G.combo / 4));
function hud() {
  set('s', Math.round(G.shown), v => { const t = v.toLocaleString(), e = $('#score'); e.textContent = t; e.classList.toggle('long', t.length > 7); });
  set('h', G.hearts + '/' + Math.max(K.HEARTS, G.hearts), () => { const n = Math.max(K.HEARTS, G.hearts); $('#hearts').innerHTML = Array.from({ length: n }, (_, i) => svg('heart', i < G.hearts ? '' : 'off')).join(''); });
  set('m', mult(), v => { $('#multx').textContent = '\u00d7' + v; $('#mult').style.setProperty('--m', v); }); set('mo', G.combo > 1, v => $('#mult').classList.toggle('on', v)); set('mb', Math.round(G.comboT / K.COMBO_TIME * 40), v => { $('#multbar').style.transform = `scaleX(${clamp(v / 40, 0, 1)})`; });
  set('z', Math.round((G.zoomT > 0 ? G.zoomT / K.ZOOM_TIME : G.zoom / 100) * 60), v => { $('#zoom u').style.transform = `scaleX(${v / 60})`; });
  const full = G.zoom >= 100 && G.zoomT <= 0; set('zf', full, v => $('#zoom').classList.toggle('full', v)); if (board.on && G.score > rivalS) { const r = board.rival(G.score), e = $('#rival'); e.className = r ? 'on' : ''; delete shown.rn; if (r) { e.innerHTML = board.chip(r); if (rivalS > 0) { void e.offsetWidth; e.className = 'on hop'; snd.gate(); } } rivalS = r ? r.s : Infinity; }
  set('rn', rivalS > 0 && G.score > rivalS * 0.6, v => $('#rival').classList.toggle('near', v));   // the next player up only appears once they can be caught
  set('bn', G.bones, v => { $('#bones b').textContent = v.toLocaleString(); if (v) $('#bones').animate([{ transform: 'scale(1.22)' }, { transform: 'none' }], 160); }); set('lp', G.lap, v => { $('#lap').innerHTML = v ? svg(SHOWN[G.place][0][0][0]) + (v + 1) : ''; });
  set('ub', G.bones > 0, v => $('#bones').classList.toggle('wait', !v)); set('uz', G.zoom > 0 || G.zoomT > 0 || !(G.tut >= 0), v => $('#zoom').classList.toggle('wait', !v));   // counters show up once there is something to count
  if (hintKey === 'up') set('ho', G.lane === 2 ? -1 : 1, v => $('#hint').style.setProperty('--o', v));
  if (hintKey && project(G.x, 0, 0, scr)) set('hx', Math.round(scr.x - innerWidth / 2), v => $('#hint').style.setProperty('--x', v + 'px'));
  set('tr', Math.round(clamp(G.dist / K.BOSS_AT, 0, 1) * 200), v => { $('#track u').style.width = v / 2 + '%'; });
  if (G.boss) set('bh', Math.round(clamp(G.boss.hp / G.boss.max, 0, 1) * 100), v => { $('#bosshp u').style.transform = `scaleX(${v / 100})`; });
  set('pk', JSON.stringify(G.perks), () => { $('#perks').innerHTML = Object.keys(G.perks).map(p => `<span style="--c:${PERKS[p]}">${svg(PICON[p] || p)}<b>${word(p)}</b></span>`).join(''); });
}

// ---------- Actions ----------
function move(d) {
  if (G.mode !== 'play' || G.paused) return; const n = clamp(G.lane + d, 0, 2); if (n === G.lane) { G.nudge = d * 0.35; return; }
  G.fromLane = G.lane; G.lane = n; G.laneT = G.t; snd.swish(); if (G.y < 0.1) for (let i = 0; i < 5; i++) fxp.emit(G.x, 0.15, rand(-0.3, 0.5), -d * rand(1, 4), rand(0.5, 2), rand(1, 4), rand(0.2, 0.45), 0.35, 0x9fb4ff, 2);
}
function jump() { if (G.mode !== 'play' || G.paused) return; if (G.jump > 0) { G.buffer = G.t; return; } G.jump = 1e-4; G.jumpD = G.boss ? 0.6 : 0.64; G.jumpH = 2.15; snd.jump(); dec.ring(G.x, 0.07, 0, 0x9fd8ff, 2.6, 0.35); }
function duck() { if (G.jumpH < 3 && G.jump > 0 && G.jump < 0.7) G.jump = 0.8; }
function tap() { if (G.mode !== 'play' || G.paused) return; if (G.zoom >= 100 && G.zoomT <= 0) zoomies(); else if (G.t - (G.barkT || -9) > 0.35) { G.barkT = G.t; snd.bark(); if (!G.sim) { dec.ring(G.x, 0.07, -0.6, 0xffe2a8, 3.4, 0.35); } } }
function zoomies() { G.zoom = 0; if (!(G.tut >= 0)) G.zooms++; G.zoomT = K.ZOOM_TIME; G.shake = 0.5; snd.zoomies(); snd.zoom = true; buzz([30, 30, 60]); banner(['paw', '#5effdc'], ['power', '#ffd257']); mission('paw'); dec.ring(G.x, 0.08, 0, 0x5effdc, 12, 0.6); E.fx.flash.setRGB(0.25, 0.5, 0.45); if (hintKey === 'tap') hint(''); }
const HEAT = [0x46ffd8, 0x46ffd8, 0x5fd0ff, 0xffd257, 0xffb03a, 0xff8a2b, 0xff5a9a, 0xff4fd0, 0xffffff];   // blaster colour for each step of the combo
function addCombo(n = 1) { const m = mult(); G.combo += n; G.comboT = K.COMBO_TIME; G.maxCombo = Math.max(G.maxCombo, G.combo); mission('flame', G.combo); if (mult() > m) { const x = mult(), c = HEAT[x]; pop('\u00d7' + x, G.x, 3.1, 0, '#ffd257', 34 + x * 4, 'flame'); snd.streak(x); if (!G.sim) { dec.ring(G.x, 0.08, 0, c, 3 + x, 0.45); fxp.burst(G.x + 0.8, 1.2, -0.8, c, 8 + x * 3, 5, 0.4, 0, 3); dog.kick = 1; } } }
function points(p) { const v = Math.round(p * mult() * (G.perks.double ? 2 : 1)); G.score += v; return v; }
function charge(v) { if (G.zoomT > 0) return; const was = G.zoom; G.zoom = Math.min(100, G.zoom + v / (1 + K.ZOOM_STEP * Math.min(G.zooms, 3)) * (1 + 0.5 * (G.perks.zoomer || 0))); if (was < 100 && G.zoom >= 100) snd.ready(); }
// Players forget the bar is full (owner, 2026-12-27): a tapping paw under the dog and a ring at its feet, right away and again every few seconds until they tap
function remind(dt) {
  if (G.zoom < 100 || G.zoomT > 0 || G.tut >= 0) { G.readyT = 0; if (hintKey === 'tap') hint(''); return; }
  const t = G.readyT, on = !save.zoomed || t % K.REMIND_EVERY < K.REMIND_FOR; G.readyT += dt; if (hintKey && hintKey !== 'tap') return; hint(on ? 'tap' : '');
  if (on && !G.sim) { if (Math.floor(t / 0.6) !== Math.floor(G.readyT / 0.6) || !t) dec.ring(G.x, 0.07, 0, 0x5effdc, 6.5, 0.55); if (t > 1 && Math.floor(t / K.REMIND_EVERY) !== Math.floor(G.readyT / K.REMIND_EVERY)) snd.ready(); }
}
function bust(e, chained) {
  if (e.dead) return; const d = GHOSTS[e.type], mini = e.type === 'mini', big = e.type === 'gold'; G.busts++; mission('ghost'); addCombo(); const v = points(e.pts); snd.bust(G.combo); buzz(12); charge(K.ZOOM_PER_BUST * (mini ? 0.5 : 1));
  const y = e.y + 0.6; fxp.burst(e.x, y, e.z, d.rim, mini ? 12 : 26, mini ? 5 : 8, 0.42, 0, 6); fxp.burst(e.x, y, e.z, 0xffffff, mini ? 3 : 7, 5, 0.7, 3, 0); for (let i = 0; i < (mini ? 3 : 7); i++) fxp.emit(e.x + rand(-0.4, 0.4), y + rand(-0.4, 0.4), e.z, rand(-2, 2), rand(1, 4), rand(-1, 1), rand(0.9, 1.7), rand(0.4, 0.7), d.col, 2);
  dec.ring(e.x, 0.08, e.z, d.rim, mini ? 3 : 5.5, 0.45); pop('+' + v.toLocaleString(), e.x, y + 1, e.z, d.css, clamp(20 + mult() * 3, 22, 42)); G.hitstop = Math.max(G.hitstop, big ? 0.09 : 0.022); G.shake = Math.max(G.shake, big ? 0.5 : 0.10);
  if (big) { banner(['ghost', '#ffd257'], '+20', ['bone', '#ffd257']); for (let i = 0; i < 20; i++) addEnt({ kind: 'bone', x: e.x, y: 1.2, z: e.z, fly: rand(0.1, 0.9), vx: rand(-5, 5), vy: rand(3, 8) }); }
  if (e.type === 'splitter' && e.z < -9) [-1, 1].forEach(s => { const l = e.lane + s; if (l < 0 || l > 2) return; const m = addGhost('mini', l, e.z - 1); m.x = e.x; });
  const x0 = e.x, z0 = e.z; drop(e);
  if (G.perks.chain && !chained) ents.filter(o => o.kind === 'ghost' && !o.dead && o.z < -1 && o.z > -46 && Math.hypot(o.x - x0, o.z - z0) < 17).sort((a, b) => Math.abs(a.z - z0) - Math.abs(b.z - z0)).slice(0, 1 + G.perks.chain).forEach((o, i) => { const a = arcs[i % arcs.length]; a.life = 0.2; a.b.set(v3.set(x0, y, z0), v3b.set(o.x, o.y + 0.6, o.z), 1.6); o.hp -= 0.45; o.hit = 1; if (o.hp <= 0) bust(o, true); });
}
function smash(e) { addCombo(); const v = points(50); snd.smash(); pop('+' + v, e.x, 2, e.z, '#ffd257', 28, 'power'); fxp.burst(e.x, 0.8, e.z, e.type === 'cab' ? 0xffb70f : e.type === 'cone' ? 0xff6a1f : 0xffffff, 26, 11, 0.32, 1, 20); fxp.burst(e.x, 0.8, e.z, 0xffe0a0, 14, 9, 0.5); dec.ring(e.x, 0.08, e.z, 0xffd257, 6, 0.4); G.shake = Math.max(G.shake, 0.35); buzz(20); drop(e); }
// Someone who keeps running into things is told how to get past them (owner, 2027-01-01): swipe up for cones and fences, left or right for cars.
// It starts right after the second hit, then shows each time one comes up in their lane, until they have got past two.
// Kept in the save (tips), so it carries on in the next run.
const LOW = e => e.clear < 2;
function learn(e, hit) {
  if (G.sim || G.tut >= 0 || !e || e.kind !== 'block') return; const k = LOW(e) ? 'up' : 'side', t = save.tips[k] ||= { n: 0, on: false }, was = t.n;
  t.n = hit ? (was ? 3 : 1) : Math.max(0, was - 1); if (t.n > 2) t.on = true; else if (t.n < 2) t.on = false;
  if (hit && t.on) { G.tipT = 1.8; G.tipE = e; } if (t.n !== was) store();
}
// Which way round a car: the lane beside it with nothing in it, or both
function wayPast(e) {
  const free = l => l >= 0 && l < 3 && !ents.some(o => !o.dead && o !== e && o.kind === 'block' && o.lane === l && o.z < 3 && Math.abs(o.z - e.z) < 7), a = free(G.lane - 1), b = free(G.lane + 1);
  return a && b ? 'both' : a ? 'left' : b ? 'right' : '';
}
function moveTip(dt) {
  if (G.sim || G.tut >= 0) return; G.tipT = Math.max(0, (G.tipT || 0) - dt); const mine = /^(up|side)/.test(hintKey); let next = null, near = 9;
  for (const e of ents) { if (e.kind !== 'block' || e.dead || e.ok || e.lane !== G.lane) continue; const t = -e.z / (G.speed + (e.vz || 0)); if (t > 0 && t < (LOW(e) ? K.TIP_AHEAD : K.TIP_CAR)) { e.near = true; if (t < near) { near = t; next = e; } } }
  next ||= G.tipT > 0 ? G.tipE : null; let k = '', w = '';
  if (next && G.zoomT <= 0 && G.jump <= 0 && !(G.boss && G.boss.ko)) { if (LOW(next)) { if (save.tips.up && save.tips.up.on) { k = 'up'; w = 'jump'; } } else if (save.tips.side && save.tips.side.on) { const d = wayPast(next); if (d) { k = 'side ' + d; w = d; } } }
  if (k) { hint(k); coach(9, w); } else if (mine) { hint(''); coach(-1); }
}
function hurt(e) {
  if (G.inv > 0 || G.zoomT > 0 || G.mode !== 'play') return; if (!(G.tut >= 0)) G.hearts--; // no hearts lost while learning
  G.run = 0; G.inv = 1.7; G.combo = 0; G.comboT = 0; G.slow = 1; G.shake = 1; G.hitstop = 0.09; snd.hit(); buzz([60, 40, 60]); E.fx.aberr = 1; $('#warnhit').style.opacity = 1; fxp.burst(G.x, 1, 0, 0xff5a7a, 20, 8, 0.4); fxp.burst(G.x, 1.5, 0, 0xffe27a, 6, 4, 0.8, 3, 0);
  if (e && e.kind) { if (e.kind === 'ghost') fxp.burst(e.x, 1, e.z, GHOSTS[e.type].col, 12, 5); G.killer = e.type; if (e.type !== 'cab') drop(e); }
  learn(e, true);
  if (G.hearts <= 0) { G.tipT = 0; coach(-1); G.revived = false; G.mode = 'dying'; G.dieT = 0; G.speed = 0; G.tsTarget = 1; snd.stop(); snd.beam(false); snd.lose(); hint(''); }
}
function takePerk(id) { snd.gate(); buzz(30); const P = PERKS[id]; if (id === 'heart') G.hearts = Math.min(5, G.hearts + 1); else G.perks[id] = (G.perks[id] || 0) + 1; bannerWord = word(id); banner([PICON[id] || id, P], ...(PNUM[id] ? [PNUM[id]] : [])); dec.ring(G.x, 0.08, 0, P, 9, 0.6); fxp.burst(G.x, 1.4, 0, P, 36, 8, 0.45, 0, 2); const c = new T.Color(P); E.fx.flash.setRGB(c.r * 0.35, c.g * 0.35, c.b * 0.35); }
// Steam geyser: up over the rooftops along a trail of bones
function launch() {
  G.jump = 1e-4; G.jumpD = 1.9; G.jumpH = 6.4; G.inv = Math.max(G.inv, 2.3); snd.launch(); mission('up'); buzz([20, 20, 40]); G.shake = 0.5; banner(['up', '#5effdc']); dec.ring(G.x, 0.08, 0, 0x5effdc, 9, 0.6); for (let i = 0; i < 26; i++) fxp.emit(G.x + rand(-0.6, 0.6), rand(0, 1), rand(-0.6, 0.6), rand(-3, 3), rand(5, 20), rand(-1, 4), rand(1, 2.4), rand(0.5, 1), 0xcfe6ff, 2);
  let l = G.lane; const v = G.speed, side = pick([-1, 1]); for (let i = 1; i < 22; i++) { const t = i / 22; if (i === 7 || i === 14) l = clamp(l + (l === 1 ? side : l ? -1 : 1), 0, 2); addBone(l, -v * t * 1.9, 4 * t * (1 - t) * 6.4 + 0.9); }
}

// ---------- Missions: always something nearly finished ----------
function newMission(skip = []) { const ks = Object.keys(K.MISSIONS).filter(k => !skip.includes(k) && (k !== 'cat' || save.seen)), k = pick(ks), m = K.MISSIONS[k]; return { k, g: m.goal + m.step * (save.mlv[k] || 0), p: 0 }; }
function fillMissions() { save.missions = save.missions.filter(m => K.MISSIONS[m.k]); while (save.missions.length < 3) save.missions.push(newMission(save.missions.map(m => m.k))); }
function mission(k, v = 1) { if (G.sim) return; const m = save.missions.find(q => q.k === k); if (!m || m.done) return; m.p = K.MISSIONS[k].best ? Math.max(m.p, v) : m.p + v; if (m.p >= m.g) { m.p = m.g; m.done = true; save.mlv[k] = (save.mlv[k] || 0) + 1; G.bones += K.MISSION_BONES; snd.mission(); const e = $('#mdone'); e.innerHTML = `${svg(MI[k])}<b>${m.g}</b>${svg('check', 'ok')}<i>+${K.MISSION_BONES}${svg('bone')}</i>`; e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); } }
const MI = { ghost: 'ghost', bone: 'bone', taxi: 'taxi', paw: 'paw', up: 'up', flame: 'flame', cat: 'cat' };
const chips = q => { $('#mis').hidden = !save.seen;  $(q).innerHTML = save.missions.map(m => `<div class="chip${m.done ? ' done' : ''}">${svg(MI[m.k])}<b>${m.done ? svg('check') : `${m.p}/${m.g}`}</b><i><u style="transform:scaleX(${m.p / m.g})"></u></i></div>`).join(''); };

// ---------- Boss ----------
function startBoss() {
  const mx = K.BOSS_HP * (1 + 0.25 * G.lap); G.boss = { hp: mx, max: mx, t: 0, x: 0, lane: 1, moveT: 2.6, atk: 2.2, n: 0, warn: null, y: 34, half: false, slam: 0 }; body.classList.add('boss'); meow.root.visible = true; U.uSuck.value.w = 0; meow.haze(0); meow.root.scale.setScalar(2.9); meow.root.rotation.y = 0; meow.u.uToast.value = 0; banner(['cat', '#fff4e0'], ['warn', '#ff4a5c']); snd.meow(14); snd.level = 3; snd.bpm = 126;
}
function bossUpdate(dt) {
  const B = G.boss; B.t += dt; const Z = -27;
  if (B.ko && B.leap) { B.leap = null; B.y = 0; }
  if (B.ko) return trapBoss(B, dt, Z);
  // Someone who has never won and isn't aiming at the cat gets an arrow towards it
  if (!save.won && B.t > 1.5 && !/^(up|side)/.test(hintKey)) { B.off = B.lane === G.lane || B.warn || ents.some(e => !e.dead && e.type === 'mallow' && e.lane === B.lane && e.z < 0) ? 0 : (B.off || 0) + dt; if (B.off > 1) hint(B.lane > G.lane ? 'gor' : 'gol'); else if (hintKey !== 'tap') hint(''); }
  if (B.t < 1) { B.y = 34 * Math.pow(1 - B.t, 2); if (B.t + dt >= 1) { snd.boom(); G.shake = 1.4; dec.ring(0, 0.1, Z, 0xffffff, 24, 0.7); for (let i = 0; i < 30; i++) fxp.emit(rand(-3, 3), 0.4, Z, rand(-12, 12), rand(1, 5), rand(0, 12), rand(2, 4), rand(0.6, 1), 0x9aa8d8, 2); } } else if (!B.leap) B.y = 0;
  const rage = B.hp < B.max * 0.5; if ((B.moveT -= dt) <= 0) { const o = [0, 1, 2].filter(l => l !== B.lane); B.lane = pick(o); B.moveT = rage ? rand(1.7, 2.4) : rand(2.3, 3.2); } B.x = damp(B.x, K.LANES[B.lane] * 0.95, 3.2, dt);
  // Coney Island: the cat leaps, and its landing sends a wave down all three lanes
  if (B.leap) { const t = B.leap.t += dt, D = 1.0, k = clamp(t / D, 0, 1); B.y = 4 * k * (1 - k) * 6; B.slam = damp(B.slam, k < 1 ? 1 : 0, 8, dt); [0, 1, 2].forEach(l => dec.lane(l, K.LANES[l], 2, Z, k < 1 ? 0.4 + k * 0.5 : 0, 0x3ac8ff));
    if (k >= 1) { B.y = 0; B.leap = null; const go = back => [0, 1, 2].forEach(l => { const m = addProp('wave', l, Z + 3 - back); m.vz = 6; }); go(0); if (rage) go((G.speed + 6) * 0.95); snd.boom(); G.shake = 1.1; dec.ring(B.x, 0.1, Z + 2, 0x8ae8ff, 26, 0.6); if (!G.sim) for (let i = 0; i < 26; i++) fxp.emit(rand(-4, 4), 0.4, Z + 2, rand(-7, 7), rand(3, 10), rand(2, 9), rand(0.3, 0.8), rand(0.5, 0.9), 0xbff2ff, 1, 1, 16); B.atk = rage ? 1.7 : 1.0; } }
  else if (B.warn) { B.warn.t -= dt; const k = 0.5 + 0.5 * (1 - B.warn.t / B.warn.d); [0, 1, 2].forEach(l => dec.lane(l, K.LANES[l], 2, Z, B.warn.lanes.includes(l) || B.warn.to === l ? k : 0, B.warn.jump || B.warn.to === l ? 0xffc21f : 0xff3a20)); B.slam = damp(B.slam, 1, 9, dt);
    if (B.warn.t <= 0) { B.warn.lanes.forEach(l => { const m = addProp('mallow', l, Z + 3); m.vz = rage ? 9 : 5; m.spin = true; if (B.warn.to !== undefined) { m.hop = true; m.from = l; m.to = B.warn.to; } }); snd.smash(); G.shake = Math.max(G.shake, 0.35); dec.ring(B.x, 0.1, Z + 3, 0xffffff, 10, 0.4); B.warn = null; B.atk = rage ? 0.28 : 0.58; } }
  else { B.slam = damp(B.slam, 0, 12, dt); if ((B.atk -= dt) <= 0) { B.n++; const r = B.n % 4; if (r === 2 && G.place === 2) { B.leap = { t: 0 }; snd.warn(); snd.meow(6); pop('', 0, 3.4, -4, '#8ae8ff', 62, 'up'); } else if (r === 2 && G.place === 1) { const to = G.lane, l = to === 1 ? pick([0, 2]) : 1, d = rage ? 0.6 : 0.8; B.warn = { lanes: [l], to, t: d, d }; snd.warn(); } else if (r === 3 && B.t < K.BOSS_FEED) { const l = Math.floor(Math.random() * 3); [l, (l + 1) % 3].forEach((q, i) => addGhost(i && rage ? 'weaver' : 'boo', q, Z - 6)); for (let i = 0; i < 5; i++) addBone((l + 2) % 3, Z - 4 - i * 2.4); B.atk = 1.2; snd.meow(8); } else { const all = r === 0 || (rage && Math.random() < 0.25), l = G.lane; const lanes = all ? [0, 1, 2] : rage || B.n > 4 ? [l, pick([0, 1, 2].filter(q => q !== l))] : [l]; const d = rage ? 0.48 : 0.68; B.warn = { lanes, t: d, d, jump: all }; snd.warn(); if (all) pop('', 0, 3.4, -4, '#ffd257', 62, 'up'); } } }
  // A rolling marshmallow keeps its lane lit until it has passed
  if (!B.warn && !B.leap) [0, 1, 2].forEach(l => { let z = 0; ents.forEach(e => { if (!e.dead && e.type === 'mallow' && (e.lane === l || e.to === l) && e.z < -1.5) z = Math.min(z, e.z); }); dec.lane(l, K.LANES[l], 1.5, z, z ? 0.75 : 0, 0xff5a20); });
  if (!B.half && B.hp < B.max * 0.5) { B.half = true; const h = makeProp('heart'); E.scene.add(h); addEnt({ kind: 'heart', x: K.LANES[pick([0, 2])], y: 1, z: Z - 4, mesh: h }); snd.meow(4); banner(['cat', '#e8963c'], ['flame', '#ff7a2f']); }
  meow.u.uToast.value = damp(meow.u.uToast.value, 0.95 * (1 - B.hp / B.max), 4, dt); meow.u.uHit.value = damp(meow.u.uHit.value, 0, 10, dt); meow.root.position.set(B.x, B.y, Z); B.ph = (B.ph || 0) - dt * 1.15; meow.animate(G.t, { mood: 'fight', slam: B.slam, dir: clamp((G.x - B.x) * 0.2, -1, 1), walk: 0.9, ph: B.ph });
}
// The ending: the dog throws a ghost trap, the doors open and the giant cat is pulled in, then it snaps shut
const TRAP_Z = -11.5, TRAP = { throw: 0.25, land: 0.75, open: 0.95, suck: 1.25, shut: 2.85 };
function trapBoss(B, dt, Z) {
  const was = B.koT, t = B.koT += dt, at = k => was < k && t >= k, S = TRAP, w = clamp((t - S.suck) / (S.shut - S.suck), 0, 1);
  if (!was) { hint(''); G.zoomT = Math.min(G.zoomT, 0.01); ents.forEach(e => { if (e.kind !== 'bone' && !e.dead) { e.kind === 'ghost' ? fxp.burst(e.x, 1, e.z, GHOSTS[e.type].col, 14) : fxp.burst(e.x, 1, e.z, 0xffffff, 8, 6, 0.4, 1, 14); drop(e); } }); B.x0 = B.x; }
  if (at(S.throw)) { G.tsTarget = 1; snd.bark(2); snd.swish(); B.tx = G.x; }
  if (at(S.land)) { snd.clank(); G.shake = 0.5; dec.ring(0, 0.08, TRAP_Z, 0xffd257, 6, 0.4); fxp.burst(0, 0.3, TRAP_Z, 0xffc070, 16, 6, 0.3, 0, 12); buzz(25); }
  if (at(S.open)) { snd.clank(); snd.ready(); dec.ring(0, 0.08, TRAP_Z, 0x5effdc, 12, 0.6); E.fx.flash.setRGB(0.2, 0.5, 0.45); }
  if (at(S.suck)) { snd.suck(S.shut - S.suck); meow.shadow(false); }
  const go = w * w * (3 - 2 * w), sx = t > S.suck ? Math.sin(t * 46) * 0.12 : Math.sin(t * 26) * 0.1; meow.u.uToast.value = damp(meow.u.uToast.value, 0.75, 4, dt); meow.u.uHit.value = damp(meow.u.uHit.value, 0, 8, dt);
  meow.root.position.set(B.x0 * (1 - go) + sx, Math.sin(Math.min(1, w * 1.5) * Math.PI) * 2.2 + (w ? 0 : Math.abs(Math.sin(t * 7)) * 0.3), Z + (TRAP_Z - 1 - Z) * Math.min(1, go * 1.5)); meow.root.rotation.z = Math.sin(t * 23) * 0.04; U.uSuck.value.set(0, 0.9, TRAP_Z, Math.pow(w, 1.5)); meow.animate(G.t, { mood: t < S.open ? 'ko' : 'suck' });
  if (t > S.suck) { G.shake = Math.max(G.shake, 0.18 + w * 0.3); for (let i = 0; i < 3; i++) { const a = rand(0, 6.283), r = rand(3, 7), y = rand(3, 11), l = rand(0.3, 0.5); fxp.emit(Math.cos(a) * r, y, TRAP_Z + Math.sin(a) * r, -Math.cos(a) * r / l * 1.5, -y / l * 1.5, -Math.sin(a) * r / l * 1.5, rand(0.2, 0.6), l, pick([0x7dffe0, 0xffe2a8, 0xffffff]), i ? 0 : 1); } }
  if (t >= S.shut) {
    meow.root.visible = false; meow.root.rotation.z = 0; U.uSuck.value.w = 0; meow.shadow(true); snd.clank(); snd.boom(); snd.win(); G.shake = 1.4; E.fx.flash.setRGB(0.6, 0.6, 0.5); buzz([80, 40, 140]);
    for (let i = 0; i < 60; i++) fxp.emit(rand(-0.6, 0.6), rand(0.6, 1.2), TRAP_Z, rand(-9, 9), rand(3, 15), rand(-3, 12), rand(0.25, 0.7), rand(0.8, 1.6), pick([0xfffaf0, 0xfff0dc, 0xf2b46a, 0xffd3e0]), 1, 1, 17); for (let i = 0; i < 16; i++) fxp.emit(rand(-0.8, 0.8), 0.8, TRAP_Z, rand(-3, 3), rand(1, 6), rand(-1, 3), rand(1.4, 2.8), rand(0.8, 1.6), 0xdfe8ff, 2);
    for (let i = 0; i < 40; i++) addEnt({ kind: 'bone', x: rand(-0.6, 0.6), y: rand(1, 2), z: TRAP_Z, fly: rand(0.4, 1.4), vx: rand(-7, 7), vy: rand(5, 14) }); dec.ring(0, 0.1, TRAP_Z, 0xffe0b0, 30, 0.9);
    G.mode = 'won'; G.wonT = 0; G.tsTarget = 1; snd.stop(); G.inv = 99; body.classList.remove('boss'); body.classList.add('won'); banner([lastLevel() ? 'trophy' : 'crown', '#ffd257']); mission('cat'); if (!G.sim) openNext();
  }
}
// Where the trap is: flying out, on the street, then hopping back to sit by the dog, still rattling
function showTrap(raw) {
  const B = G.boss, won = G.mode === 'won' || (G.mode === 'end' && G.wasWin), t = B && B.ko ? B.koT : 0, S = TRAP; trap.root.visible = won || t > S.throw; if (!trap.root.visible) { funnel.set(0, 0, 0, 0); return; }
  if (!won) { const k = clamp((t - S.throw) / (S.land - S.throw), 0, 1), e = 1 - (1 - k) * (1 - k); trap.root.position.set((B.tx || 0) * (1 - e), Math.sin(k * Math.PI) * 2.4 + 0.02, -0.5 + (TRAP_Z + 0.5) * e); trap.root.rotation.set(0, (1 - e) * 5, 0); trap.root.scale.setScalar(0.5 + 0.85 * e); const o = clamp((t - S.open) / 0.18, 0, 1), w = clamp((t - S.suck) / (S.shut - S.suck), 0, 1), big = o * (1 + Math.sin(w * 26) * 0.08);
    trap.animate(G.t, { open: o, shake: w > 0 ? 0.15 + w * 0.35 : 0 }); funnel.set(0, 0.75, TRAP_Z, big, 4.4 - w * 1.8, 12 - w * 3); city.blast.position.set(0, 2.2, TRAP_Z + 0.5); city.blast.intensity = 30 * o; return; }
  const p = trap.root.position, x = G.x + (E.portrait ? 0.92 : 1.3); if (G.wonT > 0.35 || G.mode === 'end') { p.x = damp(p.x, x, 5, raw); p.z = damp(p.z, 0.25, 5, raw); trap.root.rotation.y = damp(trap.root.rotation.y, -0.35 + Math.PI, 5, raw); trap.root.scale.setScalar(damp(trap.root.scale.x, 0.42, 5, raw)); } p.y = Math.abs(Math.sin(p.z * 0.9)) * 0.5 * clamp(-p.z / 4, 0, 1);
  const beat = (G.t % 1.7) < 0.55 ? 1 : 0.06; trap.animate(G.t, { shake: G.wonT < 0.8 && G.mode === 'won' ? 1 : beat * 0.6, full: true }); funnel.set(0, 0, 0, 0); if (Math.random() < 0.12) fxp.emit(p.x + rand(-0.2, 0.2), p.y + 0.5, p.z, rand(-0.2, 0.2), rand(0.6, 1.4), 0, rand(0.3, 0.7), 0.9, 0xcfe0ff, 2);
}
function bossHit(d) { const B = G.boss; if (!B || B.ko || B.t < 1) return; B.hp -= d; meow.u.uHit.value = Math.min(0.5, meow.u.uHit.value + d * 2.2); G.score += d * 60 * mult(); G.siz = (G.siz || 0) - d; if (G.siz <= 0) { G.siz = 0.09; snd.sizzle(); } if (G.comboT > 0) G.comboT = Math.max(G.comboT, 1); if (B.hp <= 0) { B.ko = true; B.koT = 0; B.warn = null; G.tsTarget = 0.35; snd.meow(-3); G.inv = 99; G.score += 5000 + G.hearts * 1000; dec.lanes.forEach((_, i) => dec.lane(i, 0, 0, 1, 0)); pop('+' + (5000 + G.hearts * 1000).toLocaleString(), 0, 4, -8, '#ffd257', 46); } }

// ---------- One step of the game ----------
const SHOWN = [[[['city', '#ffcf8a']], [['sign', '#ff7ac0'], ['ghost', '#ff6fb5']], [['tree', '#6fe39a'], ['ghost', '#ff5a3c'], ['warn', '#ffd257']]],   // the pictures that announce each district
  [[['lantern', '#ff5a3a']], [['bowl', '#ffb83a'], ['ghost', '#ff6fb5']], [['bridge', '#8ad0ff'], ['ghost', '#ff5a3c'], ['warn', '#ffd257']]],
  [[['wheel', '#ff7ad0']], [['star', '#ffd23a'], ['ghost', '#ff6fb5']], [['wave', '#4ad8ff'], ['ghost', '#ff5a3c'], ['warn', '#ffd257']]]];
const muz = new T.Vector3(), tgt = new T.Vector3();
function update(raw) {
  G.t += raw; U.uTime.value += raw;
  if (G.hitstop > 0) { G.hitstop -= raw; raw *= 0.08; } G.ts = damp(G.ts, G.tsTarget, 12, raw || 0.001); const dt = raw * G.ts; let ds = 0;
  if (G.mode === 'play') {
    const di = districtAt(G.dist); if (di !== G.district && !G.boss) { G.district = di; if (!(G.tut >= 0) && (di || !G.lap)) banner(...SHOWN[G.place][di]); snd.level = di + 1; snd.bpm = 114 + di * 5; if (di) snd.bark(); if (di === 1) { roam.x = 0; roam.wait = 2.4; roam.yaw = 0; snd.meow(-5); G.shake = Math.max(G.shake, 0.4); } }   // the giant cat shows itself for the first time, facing the player
    if (!G.boss && G.dist >= K.BOSS_AT) startBoss();
    const base = lapK() * (G.boss ? (G.boss.ko ? 0 : K.BOSS_SPEED) : K.DISTRICTS[di].speed + 4 * ((G.dist - (di ? (di > 1 ? K.PARK_START : K.DISTRICTS[0].length) : 0)) / K.DISTRICTS[di].length)); G.slow = Math.max(0, G.slow - dt * 0.9);
    G.speed = damp(G.speed, base * (G.zoomT > 0 && !G.boss ? 1.6 : 1) * (1 - G.slow * 0.55), 3.2, dt); ds = G.speed * dt; G.dist += ds; G.score += ds;
    if (!G.boss) spawnAhead();
    // Golden ghost visits
    if (G.goldAt.length && G.dist > G.goldAt[0]) { G.goldAt.shift(); if (Math.random() < 0.8) { const g = addGhost('gold', pick([0, 1, 2]), -52); g.stay = 5.5; snd.ready(); } }
    if (G.comboT > 0 && (G.comboT -= dt) <= 0) { G.combo = 0; } G.inv = Math.max(0, G.inv - dt);
    if (G.zoomT > 0) { G.zoomT -= dt; if (!save.zoomed) { save.zoomed = true; store(); } if (G.zoomT <= 0) { snd.zoom = false; G.inv = Math.max(G.inv, 1); } fxp.emit(G.x + rand(-0.4, 0.4), rand(0.3, 1.4), 0.9, 0, rand(0, 1), 9, rand(0.5, 1), 0.4, Math.random() < 0.5 ? 0x5effdc : 0xffa040); }
    remind(dt); moveTip(dt);
    if (G.jump > 0) { G.jump += dt / G.jumpD; if (G.jump >= 1) { G.jump = 0; snd.land(); dec.ring(G.x, 0.07, 0, 0x9fb4ff, 2.2, 0.3); if (G.t - (G.buffer || -9) < 0.18) { G.buffer = -9; jump(); } } } G.y = G.jump > 0 ? 4 * G.jump * (1 - G.jump) * G.jumpH : 0;
    const tx = K.LANES[G.lane] + (G.nudge || 0); G.nudge = damp(G.nudge || 0, 0, 14, dt); const px = G.x; G.x = damp(G.x, tx, 17, dt); G.vx = damp(G.vx, (G.x - px) / Math.max(dt, 1e-3), 18, dt);
    if (G.zoomT > 0 && G.jump <= 0 && (G.stepT -= dt) <= 0) { G.stepT = 0.21; snd.stomp(); G.shake = Math.max(G.shake, 0.28); dec.ring(G.x + (G.sf = -(G.sf || 1)) * 0.6, 0.07, 0.4, 0x5effdc, 4.5, 0.35); }
    if (!G.crowned && save.best > 0 && G.score > save.best) { G.crowned = true; if (!G.sim) { banner(['crown', '#ffd257']); snd.gate(); } }
    if (G.tut >= 0) tutorial();
    stepEnts(dt, ds); choosing(); if (G.mode === 'play') fire(dt); if (G.boss) bossUpdate(dt);
  } else if (G.mode === 'dying') { G.dieT += dt; G.y = 0; stepEnts(dt, 0, true); if (G.dieT > 0.9) { if (!offerRevive()) finish(false); } }
  else if (G.mode === 'revive') { G.revT -= raw; $('#rring').style.strokeDashoffset = 283 * (1 - G.revT / (G.broke ? 3 : K.REVIVE_TIME)); if (G.revT <= 0) finish(false); }
  else if (G.mode === 'won') { G.wonT += dt; G.y = 0; G.x = damp(G.x, 0, 4, dt); G.speed = damp(G.speed, 0, 3, dt); ds = G.speed * dt; G.dist += ds; stepEnts(dt, ds); if (G.wonT > 0.9 && Math.random() < 0.22) { const c = pick([0xff5a9a, 0xffd257, 0x5effdc, 0x8a7bff]); fxp.burst(rand(-7, 7), rand(5, 10), rand(-16, -6), c, 34, 9, 0.55, 0, 6); snd.noise(0.2, 0.12, 'bandpass', 900); } if (G.wonT > 3.1) finish(true); }
  G.ds = ds; if (G.sim) return; visuals(raw, dt, ds);
}
// Three power-ups ahead: time slows a little and the screen says what each one does, lit up for the lane the dog is in
let pickKey = '';
function picks(l) {
  const key = l ? l.map(e => e.id).join() + G.lane : ''; if (G.sim || key === pickKey) return; pickKey = key; const e = $('#picks'); e.className = l ? 'on' : '';
  if (l) $('#banner').classList.remove('go');
  if (l) e.innerHTML = l.map(o => `<div class="${o.lane === G.lane ? 'me' : ''}" style="--c:${PERKS[o.id]}">${svg(PICON[o.id] || o.id)}<b>${word(o.id)}</b></div>`).join('');
}
// The run never slows down here (owner). The cards come up about 2.6 seconds ahead instead, whatever the speed.
function choosing() {
  const far = -Math.max(46, G.speed * 2.6), l = ents.filter(e => e.kind === 'gate' && !e.dead && !e.used && e.z > far && e.z < 0).sort((a, b) => a.lane - b.lane);
  picks(l.length === 3 && G.mode === 'play' ? l : null);
}
function tutorial() {
  const near = (k, a, b) => ents.find(e => !e.dead && e.kind === 'block' && e.type === k && e.z > a && e.z < b);
  // Three moves, one at a time (owner, 2026-12-31). Time all but stops until the player makes the move.
  const slow = k => { G.tsTarget = 0.06; hint(k); }, go = () => { G.tsTarget = 1; hint(''); };
  if (G.tut === 0) { coach(0, 'swipe'); const c = near('cab', -17, 2); if (c && c.lane === G.lane) slow('side'); else if (!c && G.lane === 1 && near('cab', -40, -16)) hint('side'); else { if (G.tsTarget < 1 || (c && c.z > 0)) { G.tut = 1; snd.gate(); } go(); } }
  else if (G.tut === 1) { coach(1, 'jump'); const c = near('fence', -8.5, 1); if (!c && near('fence', -26, -8)) hint('up'); else if (c && G.jump <= 0) slow('up'); else { if (G.tsTarget < 1) { G.tut = 2; snd.gate(); } go(); } if (G.dist > 90) G.tut = 2; }
  else if (G.tut === 2) { coach(2); if (G.dist > 94 && G.dist < 146 && (G.dist >= 119 || !G.busts)) hint('side'); else if (G.dist >= 148) hint(''); if (G.dist >= LESSON_WALL - 28) { G.tut = 3; $('#banner').classList.remove('go'); if (G.zoomT <= 0) { G.zoom = 100; snd.ready(); } } }
  else { coach(2, 'tap'); if (G.zoomT > 0) go(); else if (near('cab', -17, 2)) slow('tap'); else hint('tap'); if (G.dist > LESSON_WALL + 3) { go(); coach(-1); snd.gate(); G.tut = -1; save.seen = true; store(); } }   // taxis block every lane: only a tap gets through
}
function stepEnts(dt, ds, frozen) {
  const magnet = G.perks.magnet || G.zoomT > 0 || G.mode === 'won';
  for (const e of ents) {
    if (e.dead) continue; e.z += ds + (frozen ? 0 : (e.vz || 0) * dt);
    if (e.kind === 'bone') { if (e.fly !== undefined) { e.fly -= dt; e.x += e.vx * dt; e.vy -= 16 * dt; e.y = Math.max(0.5, e.y + e.vy * dt); e.z += (-4 - e.z) * dt * 0.8 - ds * 0.8; }
      const dx = G.x - e.x, dy = G.y + 0.9 - e.y, dist = Math.hypot(dx, dy * 0.7, e.z); if ((magnet && dist < (G.zoomT > 0 || G.mode === 'won' ? 12 : 8.5) && !(e.fly > 0)) || e.fly < 0) { const k = Math.min(1, dt * (11 + (e.pull = (e.pull || 0) + dt * 40))); e.x += dx * k; e.y += dy * k; e.z += -e.z * k; }
      if (dist < 1.15 && !(e.fly > 0) && !frozen) { drop(e); G.bones++; mission('bone'); G.score += 10 * mult(); G.boneRun = G.t - G.boneT < 0.45 ? G.boneRun + 1 : 0; G.boneT = G.t; if (G.comboT > 0) G.comboT = Math.min(K.COMBO_TIME, G.comboT + 0.3); snd.bone(G.boneRun % 8); charge(K.ZOOM_PER_BONE); fxp.emit(e.x, e.y, e.z, 0, 1.5, 0, 1.0, 0.3, 0xffd257, 3); fxp.burst(e.x, e.y, e.z, 0xffc93c, 3, 3, 0.3); } else if (e.z > 5) drop(e); continue; }
    if (e.kind === 'heart') { e.mesh.position.set(e.x, e.y + Math.sin(G.t * 4) * 0.15, e.z); e.mesh.rotation.y = G.t * 3; if (Math.abs(e.z) < 1 && Math.abs(e.x - G.x) < 1.3) { drop(e); takePerk('heart'); } else if (e.z > 6) drop(e); continue; }
    if (e.kind === 'pad') { e.mesh.position.z = e.z; e.mesh.position.y = Math.sin(G.t * 9) * 0.03; if (!G.sim && Math.random() < 0.5 && e.z > -70) fxp.emit(e.x + rand(-0.5, 0.5), 0.2, e.z, rand(-0.5, 0.5), rand(4, 9), 0, rand(0.7, 1.5), 0.7, 0xbfe8ff, 2); if (!frozen && Math.abs(e.z) < 1.3 && Math.abs(e.x - G.x) < 1.3 && G.y < 1.6 && !e.used) { e.used = true; launch(); } if (e.z > 5) drop(e); continue; }
    if (e.kind === 'gate') { e.mesh.position.set(e.x, Math.sin(G.t * 3 + e.lane) * 0.08, e.z); e.mesh.userData.tag.rotation.y = Math.sin(G.t * 2.2 + e.lane * 1.3) * 0.35; if (e.z > -0.4 && !e.used) { e.used = true; const l = ents.filter(o => o.kind === 'gate' && !o.dead && Math.abs(o.z - e.z) < 1); l.forEach(o => { o.used = true; }); const best = l.reduce((a, b) => (Math.abs(b.x - G.x) < Math.abs(a.x - G.x) ? b : a)); takePerk(best.id); picks(null); } if (e.used) e.mesh.userData.k.value *= Math.exp(-dt * 12); if (e.z > 5) drop(e); continue; }
    if (e.kind === 'ghost') {
      e.t += dt; if (!frozen) {
        if (e.type === 'weaver' && e.z > -62 && e.z < -13) { if ((e.hop -= dt) <= 0) { e.hop = rand(0.75, 1.25); e.lane = clamp(e.lane + (e.lane === 1 ? pick([-1, 1]) : e.lane ? -1 : 1), 0, 2); } }
        if (e.type === 'dasher') { if (e.st === 0 && e.z > -40) { e.st = 1; e.t = 0; snd.warn(); } if (e.st === 1) { e.z -= ds; e.z = damp(e.z, -31, 4, dt); if (e.t > 0.8) { e.st = 2; snd.zoom || snd.swish(); } } if (e.st === 2) e.z += 26 * dt; }
        if (e.type === 'gold') { if (e.z > -17 && e.stay > 0) { e.z = -17; e.stay -= dt; if ((e.hop -= dt) <= 0) { e.hop = rand(0.8, 1.3); e.lane = clamp(e.lane + (e.lane === 1 ? pick([-1, 1]) : e.lane ? -1 : 1), 0, 2); } if (Math.random() < 0.4) fxp.emit(e.x + rand(-0.6, 0.6), rand(0.6, 2), e.z, 0, 1, 3, 0.6, 0.5, 0xffd257, 3); } else if (e.stay <= 0) { e.z -= ds + 26 * dt; e.y += dt * 5; if (e.z < -70) { drop(e); continue; } } }
      }
      e.x = damp(e.x, K.LANES[e.lane], 7, dt); e.hit = damp(e.hit || 0, 0, 12, dt); const m = e.mesh, s = GHOSTS[e.type].scale * (1 + (e.hit > 0.1 ? 0.12 * Math.sin(G.t * 60) * e.hit : 0)); m.scale.setScalar(s); m.position.set(e.x + (e.hit > 0.2 ? rand(-0.08, 0.08) : 0), e.y + Math.sin(G.t * 3.2 + e.ph) * 0.14, e.z); m.rotation.y = clamp((G.x - e.x) * 0.12, -0.5, 0.5); m.rotation.z = (K.LANES[e.lane] - e.x) * 0.16; m.rotation.x = e.st === 2 ? 0.5 : 0; m.material.uniforms.uHit.value = e.hit;
      if (frozen) continue; if (e.z > -1.0 && e.z < 1.0 && Math.abs(e.x - G.x) < (G.zoomT > 0 ? 2.7 : 1.2) && (e.type !== 'gold')) { if (G.zoomT > 0) bust(e); else if (G.y < 1.35) hurt(e); } if (!e.dead && e.z > 6) drop(e); continue;
    }
    if (e.kind === 'block') { const m = e.mesh; if (!frozen) roll(e, dt); m.position.z = e.z; if (e.spin) { m.rotation.x += dt * 11; m.position.y = 0.62 + (e.lift || 0) + Math.abs(Math.sin(e.z * 0.35)) * 0.12; }
      if (frozen) continue; const dx = Math.abs(e.x - G.x); if (Math.abs(e.z) < e.half + 0.45) { if (dx < (G.zoomT > 0 ? 2.7 : G.lane !== e.lane ? 1.0 : 1.35) && !e.ok) { if (G.zoomT > 0) { smash(e); continue; } if (G.y < e.clear) { if (G.inv <= 0) hurt(e); e.ok = true; if (e.dead) continue; } else if (!e.leap) { e.leap = true; if (G.jumpH < 3) learn(e); charge(K.ZOOM_PER_LEAP); } } }
      if (!e.passed && e.z > e.half) { e.passed = true; if (e.near && !e.ok && !LOW(e) && G.zoomT <= 0) learn(e); if ((e.type === 'cab' || e.type === 'scooter') && !e.ok && G.fromLane === e.lane && G.lane !== e.lane && G.t - G.laneT < 0.42) { addCombo(); if (e.type === 'cab') mission('taxi'); const v = points(120); charge(K.ZOOM_PER_CLOSE); snd.close(); pop('+' + v, G.x, 2.8, 0, '#9fe8ff', 32, e.type === 'cab' && G.place !== 2 ? 'taxi' : 'star'); G.hitstop = 0.03; } }
      if (e.z > 5.8) drop(e); }
  }
  if (ents.length > 40 || !frozen) for (let i = ents.length - 1; i >= 0; i--) if (ents[i].dead) ents.splice(i, 1);
}
// Obstacles that move by themselves
function roll(e, dt) {
  if (e.type === 'scooter') {   // waits, honks, then races down its lane. It stays put if a taxi is in the way.
    if (e.st === 0 && e.z > -64) { const blocked = ents.some(o => !o.dead && o.type === 'cab' && o.lane === e.lane && o.z > e.z && o.z < 3); e.st = blocked ? 9 : 1; if (!blocked) { e.t = 0; snd.warn(); } }
    if (e.st === 1) { e.t += dt; e.vz = damp(e.vz || 0, 13, 5, dt); e.mesh.rotation.z = Math.sin(G.t * 21) * 0.05; if (!G.sim && Math.random() < 0.3) fxp.emit(e.x, 1.7, e.z - 0.5, rand(-0.4, 0.4), rand(1, 2), -2, rand(0.5, 1), 0.6, 0xfff0e0, 2); }
  } else if (e.type === 'bumper' && e.to !== e.from) {   // slides back and forth, then keeps to one lane for the last stretch
    const A = K.LANES[e.from], B = K.LANES[e.to]; if (e.z < -21) { e.ph = (e.ph + dt / 2.3) % 1; const u = clamp(Math.abs(e.ph * 2 - 1) * 1.7 - 0.35, 0, 1), k = u * u * (3 - 2 * u); e.goal = k < 0.5 ? e.to : e.from; e.x = B + (A - B) * k; }
    else e.x = damp(e.x, K.LANES[e.goal ?? e.from], 11, dt);
    const was = e.mesh.position.x; e.mesh.position.x = e.x; e.mesh.rotation.y = damp(e.mesh.rotation.y, clamp((e.x - was) / Math.max(dt, 1e-3) * 0.09, -0.6, 0.6), 9, dt); e.lane = Math.abs(e.x - A) < Math.abs(e.x - B) ? e.from : e.to; if (!G.sim && e.z > -60 && Math.random() < 0.2) fxp.emit(e.x, 0.2, e.z + 0.9, rand(-3, 3), rand(1, 4), rand(0, 3), rand(0.15, 0.3), 0.3, 0xffd257, 0, 2, 12);
  } else if (e.hop) {   // a curveball from the giant cat: hops into the second lit lane on its way
    const k = clamp((e.z + 17) / 9, 0, 1), q = k * k * (3 - 2 * k); e.x = K.LANES[e.from] + (K.LANES[e.to] - K.LANES[e.from]) * q; e.lift = Math.sin(k * Math.PI) * 1.5; if (k > 0.5) e.lane = e.to; e.mesh.position.x = e.x;
  }
}
function fire(dt) {
  if (G.y > 3.2) { beams.forEach(b => b.hide()); snd.beam(false); return; }
  const z = G.zoomT > 0, st = mult() - 1, dmg = (1 + 0.5 * (G.perks.power || 0)) * (1 + 0.04 * st) * (z ? 1.8 : 1), all = z || G.perks.twin, B = G.boss && !G.boss.ko && G.boss.t > 1 ? G.boss : null; const reach = clamp(G.speed * K.BEAM_TIME, K.BEAM_RANGE, K.BEAM_MAX); let any = false;
  [0, -1, 1].forEach((o, i) => { const bm = beams[i]; if (o && !all) return bm.hide(); const lx = o ? K.LANES[G.lane] + o * K.LANE_W : G.x; if (Math.abs(lx) > K.LANE_W * 1.3) return bm.hide(); let best = null; for (const e of ents) if (!e.dead && (e.kind === 'ghost' || (e.type === 'cab' && !z)) && e.z < -1.2 && e.z > -reach && Math.abs(e.x - lx) < 1.12 && (!best || e.z > best.z)) best = e; if (best && best.kind !== 'ghost') { const c = best; best = null; if (!G.sim) { /* taxi blocks the shot */ } if (B && c) { return bm.hide(); } }
    const boss = !best && B && (Math.abs(B.x - lx) < 1.75 || z); if (!best && !boss) return bm.hide(); any = true; const d = dt * dmg * (z && boss ? (o ? 0.25 : 1) * K.ZOOM_BOSS : o ? 0.6 : 1);
    if (boss) { bossHit(d); tgt.set(B.x + clamp(lx - B.x, -1, 1), 3.6, -24.6); } else { best.hp -= d; best.hit = Math.min(1, (best.hit || 0) + dt * 14); tgt.set(best.x, best.y + 0.6, best.z + 0.4); }
    if (!G.sim) { dog.muzzle.getWorldPosition(muz); if (o) muz.x += o * 0.3; bm.u.uW.value = (0.72 + 0.2 * (G.perks.power || 0)) * (1 + st * 0.13) * (z ? 1.35 : 1) * (o ? 0.75 : 1); bm.u.uC1.value.set(z ? 0xffd257 : HEAT[st + 1]); bm.set(muz, tgt, 1); if (Math.random() < 0.8) fxp.emit(tgt.x + rand(-0.3, 0.3), tgt.y + rand(-0.3, 0.3), tgt.z, rand(-5, 5), rand(0, 6), rand(1, 7), rand(0.2, 0.45), 0.3, Math.random() < 0.5 ? 0x7dffe0 : 0xffb060, 0, 3, 9); if (!o) { U.uFlash.value.set(0.35, 1, 0.85, 1.6); city.road.flashX.value = G.x; city.blast.position.set(tgt.x, 1.6, Math.max(tgt.z + 1.4, -20)); city.blast.intensity = 26; } }
    if (best && best.hp <= 0) bust(best); });
  if (!any) { U.uFlash.value.w *= Math.exp(-dt * 16); if (city) city.blast.intensity *= Math.exp(-dt * 16); } snd.beam(any);
}

// ---------- Camera, dog and glow ----------
const cam = { p: new T.Vector3(0, 1.5, 4), l: new T.Vector3(0, 1.2, 0), f: 40 }, cp = new T.Vector3(), cl = new T.Vector3(), M = new T.Matrix4(), Q = new T.Quaternion(), Eu = new T.Euler(), one = new T.Vector3(1, 1, 1); let moodF = 0;
// The giant cat's stroll: pick a spot, turn, walk there at the pace of its own steps, sometimes stop and stare
const MEOW_SC = 8.5, roam = { x: 6, z: 0, yaw: -1.2, w: 0, ph: 0, tx: -9, tz: 4, wait: 0, look: 0, foot: 0 };
// Where the dog has room on the menu, between the title and the dog's name, as parts of the screen height
let gapAt = '', gapIs = [0.45, 0.35];
function menuGap() { const key = innerWidth + 'x' + innerHeight + body.classList.contains('online'); if (key !== gapAt) { const a = document.querySelector('h1').getBoundingClientRect(), b = document.querySelector('.dogname').getBoundingClientRect(); if (b.top) { gapAt = key; const top = a.bottom / innerHeight, end = b.top / innerHeight; gapIs = [(top + end) / 2, Math.max(0.2, end - top)]; } } return gapIs; }
// Same idea for the results: the dog stands in the free space above the card
let cardAt = '', cardIs = [0.2, 0.4];
function cardGap() { const c = $('.card'), key = innerWidth + 'x' + innerHeight + 'x' + c.offsetHeight + save.dog; if (key !== cardAt && c.offsetHeight) { cardAt = key; const top = 0.03, end = Math.max(0.16, (innerHeight - c.offsetHeight - 58) / innerHeight); cardIs = [(top + end) / 2, end - top]; } return cardIs; }
function prowl(dt, menu) {
  const R = roam, dx = R.tx - R.x, dz = R.tz - R.z; let want = 0, go = 0;
  if (R.wait > 0) { R.wait -= dt; if (R.wait <= 0) { const side = R.x > 0 ? -1 : 1; R.tx = side * rand(7, menu ? 12 : 14); R.tz = rand(-5, 5); } }
  else if (dx * dx + dz * dz < 6) R.wait = rand(1.6, 3.2);
  else { want = Math.atan2(dx, dz); go = 1; }
  let a = want - R.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); const turn = clamp(a * 1.6, -0.75, 0.75); R.yaw += turn * dt; go = go ? clamp(1.25 - Math.abs(a), 0.35, 1) : clamp(Math.abs(turn) * 1.2 - 0.1, 0, 0.45);
  R.w = damp(R.w, go, 2.2, dt); const cad = 0.58; R.ph += dt * cad * clamp(R.w * 3, 0, 1); const v = 2 * meow.stride * R.w * cad / meow.duty * MEOW_SC * (R.wait > 0 ? 0 : 1); R.x += Math.sin(R.yaw) * v * dt; R.z += Math.cos(R.yaw) * v * dt;
  R.look = damp(R.look, clamp(-R.yaw, -1, 1) * 0.9, 1.5, dt);
}
// Contact shadows: width, length and darkness under each obstacle
const TOUCH = { cab: [2.7, 5.4, 0.8], van: [2.8, 5.6, 0.8], fence: [2.7, 1.1, 0.55], cone: [1.1, 1.1, 0.6], scooter: [1.3, 2.5, 0.65], bumper: [2.5, 3.1, 0.75], mallow: [2.3, 2.3, 0.65], wave: [0, 0, 0] };
function visuals(raw, dt, ds) {
  U.uScroll.value = G.dist; const P = E.portrait, playing = G.mode === 'play', menu = G.mode === 'menu', ended = G.mode === 'end', show = menu || G.mode === 'won' || (ended && G.wasWin);
  // dog
  const face = playing ? Math.PI : G.mode === 'dying' || (ended && !G.wasWin) ? Math.PI * 0.12 : 0; heroHolder.rotation.y = damp(heroHolder.rotation.y, face, playing ? 9 : 6, raw);
  heroHolder.position.set(menu || ended ? 0 : G.x, G.y, 0); if (ended) heroHolder.position.x = G.x; const blinkOff = playing && G.inv > 0 && G.inv < 10 && G.zoomT <= 0 && Math.sin(G.t * 38) > 0.35; heroHolder.visible = !blinkOff;
  heroHolder.scale.setScalar(damp(heroHolder.scale.x, playing && G.zoomT > 0 ? 1.95 : 1, 9, raw)); dog.power = G.zoomT > 0 ? 1 : menu ? 0.5 + 0.5 * Math.sin(G.t) : G.zoom / 100; dog.firing = beams[0].m.visible || G.zoomT > 0; dog.streak = damp(dog.streak || 0, playing ? (mult() - 1) / 7 : 0, 7, raw); dog.heat.set(HEAT[playing ? mult() : 1]);
  dog.animate(dt, G.t, { pose: playing ? (G.boss && G.boss.ko && G.speed < 5 ? 'idle' : 'run') : G.mode === 'dying' || (ended && !G.wasWin) ? 'lose' : G.mode === 'won' || (ended && G.wasWin) || G.cheer > 0 ? 'happy' : 'idle', speed: clamp(G.speed / 26, 0.75, 1.7), air: G.jump, lean: playing ? clamp(G.vx * 0.022, -0.35, 0.35) : 0, look: menu ? Math.sin(G.t * 0.6) * 0.2 : 0 }); G.cheer = Math.max(0, (G.cheer || 0) - raw);
  if (playing && G.y < 0.05 && Math.random() < 0.35) fxp.emit(G.x + rand(-0.35, 0.35), 0.12, 0.6, rand(-1, 1), rand(0.6, 2.2), rand(2, 5), rand(0.12, 0.28), 0.35, 0xbfd0ff, 0, 0.6, 9);
  // camera
  let f, k = 6; if (menu) { cp.set(Math.sin(G.t * 0.25) * 0.5 + 0.55, 1.45, P ? 7.4 : 6.6); cl.set(P ? 0 : 1.15, P ? 0.72 : 1.25, 0); f = P ? 40 : 30; k = 5; if (P) { const [mid, gap] = menuGap(), H = clamp(2.05 / gap, 5.2, 9); cl.y = 1.38 - (0.5 - mid) * H; f = Math.atan(H / 2 / 7.4) * 114.6; } } else if (show || G.mode === 'dying' || ended) { cp.set(G.x * 0.7 + (P ? 0 : ended ? 0.6 : 0), P && ended ? 1.9 : 1.5, P ? (ended ? 8.6 : 6.6) : 6.4); cl.set(G.x + (!P && ended ? (innerHeight <= 480 ? 2.25 : 1.5) : 0), P && ended ? -1.25 : 1.15, 0); f = P ? 50 : 36; k = 4.5; if (P && ended) { const [mid, gap] = cardGap(), H = clamp((G.wasWin ? 2.8 : 2.35) / gap, 4.6, 11); cp.set(G.x, 1.45, 7.4); cl.set(G.x, (G.wasWin ? 1.3 : 1.12) - (0.5 - mid) * H, 0); f = Math.atan(H / 2 / 7.4) * 114.6; } }
  else { cp.set(G.x * 0.55, P ? 6.7 : 6.1, P ? 8.9 : 8.8); cl.set(G.x * 0.65, P ? 1.5 : 1.7, -10); f = (P ? 61 : 52); if (G.boss) { cp.set(G.x * 0.5, P ? 7.3 : 6.9, P ? 9.2 : 9.4); cl.set(G.x * 0.6, P ? 1.7 : 2.0, -10); f += P ? 2 : 3; if (G.boss.ko) { cp.set(G.x * 0.3, 5.6, 7.6); cl.set(0, 2.7, -12); } } f += G.zoomT > 0 ? 12 : 0; if (G.zoomT > 0) { cp.y += 2.4; cp.z += 1.3; } if (G.jumpH > 3) { cp.y += G.y * 0.62; cl.y += G.y * 0.42; } k = G.run < 1 ? 6.5 : 11; }
  G.run += raw; cam.p.lerp(cp, 1 - Math.exp(-k * raw)); cam.l.lerp(cl, 1 - Math.exp(-k * raw)); cam.f = damp(cam.f, f, 5, raw); const c = E.camera; G.shake = damp(G.shake || 0, 0, 7, raw); const s = (G.shake || 0) * (CALM ? 0.05 : 0.22); c.position.set(cam.p.x + rand(-s, s), cam.p.y + rand(-s, s), cam.p.z); c.up.set(clamp(-G.vx * 0.0018, -0.05, 0.05) * (playing ? 1 : 0), 1, 0); c.lookAt(cam.l); c.fov = cam.f; c.updateProjectionMatrix();
  fxp.scale.value = E.h * E.dpr / (2 * Math.tan(cam.f * Math.PI / 360)); city.cull(G.dist, E.lean); city.sky.position.set(c.position.x, 0, c.position.z);
  // moods and world curve
  const D1 = K.DISTRICTS[0].length; moodF = damp(moodF, menu ? 0 : clamp((G.dist - D1 + 40) / 80, 0, 1) + clamp((G.dist - K.PARK_START + 40) / 80, 0, 1), 5, raw); city.setMood(moodF); U.uBend.value.x = playing ? Math.sin(G.dist * 0.0052) * 0.00075 : damp(U.uBend.value.x, 0, 3, raw); city.fill.position.x = (heroHolder.position.x || 0) + 2.2;
  if (G.zoomT > 0) city.key.color.lerp(new T.Color(0xffd9a0), 0.4);
  // Meowmallow stays out of sight in Midtown, rises over the horizon as Times Square begins, then comes closer until the fight
  if (!G.boss) { const n = clamp((G.dist - D1) / (K.BOSS_AT - D1), 0, 1), rise = clamp((G.dist - D1) / 60, 0, 1), up = menu ? 1 : Math.max(rise * rise * (3 - 2 * rise), G.lap ? 0 : 1 - G.run / 0.9), z = (menu ? -140 : -150 + n * 62) + roam.z; prowl(dt, menu); meow.root.visible = up > 0 && G.mode !== 'won' && !(ended && G.wasWin); meow.root.scale.setScalar(MEOW_SC); meow.root.position.set(-U.uBend.value.x * z * z * 0.5 + roam.x, z * z * U.uBend.value.y - (menu ? 17 : 11) - 36 * (1 - up), z); meow.root.rotation.set(0, roam.yaw, 0); meow.haze(menu ? 0.5 : 0.58 - n * 0.38); meow.u.uToast.value = 0; meow.animate(G.t, { walk: roam.w, ph: roam.ph, dir: roam.look }); }
  // Fireworks over the sea at the end of Coney Island
  if (G.place === 2 && playing && G.dist > K.PARK_START && Math.random() < dt * 1.3) fxp.burst(rand(-26, 26), rand(15, 24), rand(-75, -50), pick([0xff5ac8, 0xffd257, 0x4ad8ff, 0x7dffa0]), 30, 13, 0.9, 0, 5);
  showTrap(raw);
  // bones
  let n = 0; for (const e of ents) if (!e.dead && e.kind === 'bone' && n < 120) { Q.setFromEuler(Eu.set(0.25, G.t * 3.4 + e.z * 0.22, 0.5)); M.compose(v3.set(e.x, e.y + Math.sin(G.t * 4 + e.z) * 0.06, e.z), Q, one); boneMesh.setMatrixAt(n++, M); } boneMesh.count = n; boneMesh.instanceMatrix.needsUpdate = true;
  if (!playing) beams.forEach(b => b.hide()), U.uFlash.value.w *= 0.8, city.blast.intensity *= 0.8; arcs.forEach(a => { a.life -= raw; a.life > 0 ? (a.b.u.uK.value = a.life * 9) : a.b.hide(); });
  let li = 3; ents.forEach(e => { if (!e.dead && li < 6 && ((e.type === 'dasher' && e.st > 0) || (e.type === 'scooter' && e.st === 1 && e.z < -1))) dec.lane(li++, K.LANES[e.lane], 2, e.z, e.st === 1 ? Math.min(0.9, 0.5 + e.t * 0.6) : 0.7); }); for (; li < 6; li++) dec.lane(li, 0, 0, 1, 0);
  const feet = [[heroHolder.position.x, 0, (playing ? 1.7 : 2) * heroHolder.scale.x, 2.1 * heroHolder.scale.x, 0.62 * Math.max(0.15, 1 - G.y * 0.3)]]; for (const e of ents) if (!e.dead && e.z > -95 && e.z < 7) { const s = e.kind === 'block' ? TOUCH[e.type] || [1.9, 1.9, 0.6] : e.kind === 'ghost' ? [1.7, 1.3, 0.34] : null; if (s) feet.push([e.mesh.position.x, e.z, ...s]); } dec.touch(feet);
  // floating ecto motes
  if (Math.random() < 0.35) fxp.emit(rand(-12, 12), rand(0.3, 7), rand(-45, -6), rand(-0.4, 0.4), rand(0.2, 0.8), 0, rand(0.12, 0.3), rand(1.5, 3), Math.random() < 0.5 ? U.uGlowA.value.getHex() : U.uGlowB.value.getHex(), 0, 1.4);
  if (!G.sim && Math.random() < dt * 9) { const s = Math.random() < 0.5 ? -1 : 1; fxp.emit(s * rand(4.4, 6.2), 0.2, rand(-46, -9), -s * rand(0, 0.35), rand(0.9, 1.9), 0, rand(1.6, 3.4), rand(1.8, 3), 0x7c88a6, 2); }   // steam from the gutters
  fxp.update(dt, ds); dec.update(dt, ds); const F = E.fx; F.aberr = damp(F.aberr, G.zoomT > 0 ? 0.35 : 0, 5, raw); F.speed = damp(F.speed, CALM || !E.tier ? 0 : G.zoomT > 0 ? 1 : playing ? clamp((G.speed - 14) / 26, 0, 1) * 0.4 : 0, 6, raw);   // buildings streak with speed, the dog and the lanes stay sharp
  F.flash.multiplyScalar(Math.exp(-raw * 7)); F.sat = damp(F.sat, G.mode === 'dying' || (ended && !G.wasWin) ? 0.86 : 0.98, 4, raw); shown.wh !== G.hearts && 0; const w = $('#warnhit'); if (w.style.opacity > 0.01) w.style.opacity *= Math.exp(-raw * 4); else if (w.style.opacity !== '0') w.style.opacity = 0;
  G.shown = G.score - G.shown < 2 ? G.score : damp(G.shown, G.score, 14, raw); if (playing || G.mode === 'won') hud(); updPops(raw);
}

// ---------- Levels ----------
// Three places. The next one opens when the giant cat is beaten in the one before (owner, 2026-12-23).
// ?round=2 or ?round=3 opens them for testing, but not on the real site.
let lesson = new URLSearchParams(location.search).has('lesson');   // ?lesson shows the first lesson again on the next run, at any address
const TRY = location.hostname === 'play.lalacorgi.com' ? 0 : clamp(+new URLSearchParams(location.search).get('round') || 0, 0, K.LEVELS);
if (TRY) save.lvl = TRY;
const opened = () => Math.max(save.level, TRY), level = () => clamp(save.lvl, 1, opened());
let justOpened = 0;
const lastLevel = () => G.lap >= K.LEVELS - 1;   // beating the cat here ends the game (owner, 2026-12-31: the score must not keep going up)
function openNext() { save.won = true; const n = Math.min(K.LEVELS, placeOf(G.lap) + 2); if (n > save.level) { save.level = n; justOpened = n; } save.lvl = lastLevel() ? 1 : Math.min(n, opened()); store(); levelRows(); }
function levelRows() { $$('.levels').forEach(e => { e.innerHTML = Array.from({ length: K.LEVELS }, (_, i) => { const n = i + 1, ok = n <= opened(); return `<button data-lv="${n}" class="l${n}${ok ? '' : ' shut'}${n === level() ? ' on' : ''}${n === justOpened ? ' new' : ''}" aria-pressed="${n === level()}" aria-label="Level ${n}${ok ? '' : ', locked. Beat the giant cat in level ' + i + ' first'}">${svg(SHOWN[i][0][0][0])}<b>${n}</b>${ok ? '' : `<s>${svg('lock')}</s>`}</button>`; }).join(''); }); }
function pickLevel(n, b) {
  if (n > opened()) { b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); snd.init(); snd.swish(); toast('lock', `<b>${opened()}</b>${svg('cat')}<span>${word('win')}</span>`); return; }
  if (G.mode === 'end') { if (G.result.win && n === placeOf(G.lap) + 2) return nextLap(); save.lvl = n; store(); return startRun(); }   // on the results card a level starts right away
  save.lvl = n; justOpened = 0; store(); levelRows(); snd.init(); snd.bark(); G.cheer = 0.9; menuPlace();
}
// The menu shows the place that is picked
function menuPlace() { setPlace(level() - 1); city.setMood(moodF = 0); }

// ---------- Run flow ----------
let board, rivalS = -1;
const setMode = c => { ['menu', 'play', 'end', 'boss', 'locked', 'won', 'paused', 'rev', 'lapnext', 'done'].forEach(k => k !== 'play' && body.classList.remove(k)); body.classList.toggle('play', c === 'play'); c && body.classList.add(c); };
function startRun() { snd.init(); const again = lesson; if (again) { lesson = false; save.seen = false; } resetRun(); if (again) { setPlace(0); city.setMood(moodF = 0); } else if (level() > 1 && !G.sim) { G.lap = level() - 1; G.tut = -1; G.nextRow = 60; setPlace(placeOf(G.lap)); city.setMood(moodF = 0); } G.mode = 'play'; G.speed = 12; G.wasWin = false; setMode('play'); if (!G.sim) board.begin(); rivalS = -1; hint(''); coach(-1); snd.zoom = false; snd.level = 1; snd.bpm = 114; snd.start(); snd.calm(false); snd.muffle(false); snd.soon(() => snd.bark()); meow.root.visible = true; for (const k in shown) delete shown[k]; if (G.sim) return; dec.ring(0, 0.07, 0, 0xffe2a8, 7, 0.5); if (G.lap) roundSign(); }
// Second chance: spend bones to get back up, as often as the bones last. Each heart in a run costs more, and the row of prices shows it.
// Too few bones: say so for a moment if they have bought one before in this run, otherwise go straight to the results.
function offerRevive() {
  const n = G.revives, cost = K.reviveCost(n), have = save.bones + G.bones - G.banked, broke = have < cost; if (G.sim || (broke && !n) || G.dist + G.lap * K.BOSS_AT < 120) return false;
  G.mode = 'revive'; G.broke = broke; G.revT = broke ? 3 : K.REVIVE_TIME; body.classList.add('rev'); $('#second').classList.toggle('broke', broke);
  $('#rask').textContent = word(broke ? 'broke' : 'more'); $('#rbuy').innerHTML = `<span>${word('buy')}</span><b>${svg('bone')}${cost.toLocaleString()}</b>`; $('#rhave').innerHTML = svg('bone') + have.toLocaleString();
  $('#rstep').innerHTML = [n - 1, n, n + 1].filter(i => i >= 0).map(i => `<b class="${i < n ? 'was' : i > n ? 'next' : 'now'}">${svg(i < n ? 'check' : 'heart')}${K.reviveCost(i).toLocaleString()}</b>`).join('<i>\u203a</i>'); return true;
}
function revive() {
  if (G.mode !== 'revive' || G.broke || G.revT > K.REVIVE_TIME - 0.4) return;   // a Zoomies tap that comes late must not spend bones
  save.bones -= K.reviveCost(G.revives); G.revives++; store(); body.classList.remove('rev'); G.mode = 'play'; G.hearts = 1; G.inv = 2.6; G.zoom = 100; G.speed = 10; snd.start(); snd.gate(); snd.bark(2); ents.forEach(e => { if (!e.dead && (e.kind === 'block' || e.kind === 'ghost') && e.z > -34) { fxp.burst(e.x, 1, e.z, 0xffe2a8, 10, 7, 0.4); drop(e); } }); E.fx.flash.setRGB(0.9, 0.5, 0.6); dec.ring(G.x, 0.08, 0, 0xff5a86, 16, 0.7); banner(['heart', '#ff3d68']); hint(''); G.readyT = 0;
}
// The number of the round and where it is
function roundSign() { banner(G.lap + 1, SHOWN[G.place][0][0]); }
// Boss beaten: on to the next part of town, faster, and keep the score. After the last level the game is complete, and Play starts a new one from level 1.
function nextLap() {
  if (lastLevel()) return startRun();
  const keep = { score: G.score, shown: G.score, bones: G.bones, banked: G.banked, busts: G.busts, maxCombo: G.maxCombo, hearts: Math.min(5, G.hearts + 1), lap: G.lap + 1, revives: G.revives, clearedAll: true, crowned: true, zoom: 50 };
  resetRun(); Object.assign(G, keep, { mode: 'play', speed: 14, wasWin: false, nextRow: 60 }); setPlace(placeOf(G.lap)); setMode('play'); snd.zoom = false; snd.level = 1; snd.start(); snd.bark(4); for (const k in shown) delete shown[k]; E.fx.flash.setRGB(2, 1.8, 1.5); moodF = 0; if (!G.sim) { city.setMood(0); roundSign(); }
}
// Results card after losing: how close the saved bones are to buying a heart next time
function saveRow(win) { const c = K.reviveCost(0), b = save.bones; $('#save').hidden = win; $('#save span').textContent = word('save'); $('#save u').style.transform = `scaleX(${clamp(b / c, 0, 1)})`; $('#save b').innerHTML = svg('bone') + (b < c ? `${b}/${c}` : b.toLocaleString()); $('#save').classList.toggle('full', b >= c); }
function finish(win) {
  if (G.over) return; G.over = true; G.jump = G.y = 0; body.classList.remove('rev'); if (win) G.clearedAll = true; G.mode = 'end'; G.wasWin = win; snd.beam(false); const score = Math.round(G.score), stars = win || G.clearedAll ? 3 : G.dist < K.DISTRICTS[0].length ? 1 : 2, old = save.best; G.result = { win, score, stars, district: G.boss ? 3 : G.district, dist: G.dist };
  if (G.sim) return; save.best = Math.max(old, score); save.bones += G.bones - G.banked; G.banked = G.bones; if (!win) save.lvl = Math.min(placeOf(G.lap) + 1, opened()); store(); levelRows(); saveRow(win); setMode('end'); body.classList.add('locked'); setTimeout(() => body.classList.remove('locked'), 650);
  board.submit(score); save.missions = save.missions.filter(m => !m.done); fillMissions(); store(); const all = win && lastLevel(), on = win && !all; body.classList.toggle('lapnext', on); body.classList.toggle('done', all); $('#fin').innerHTML = all ? `<b>${svg('trophy')}${word('done')}</b><span>${word('final')}</span>` : ''; const np = placeOf(G.lap + 1); $('#again').innerHTML = on ? svg('next') + `<b>${G.lap + 2}</b>${svg(SHOWN[np][0][0][0])}` : svg('retry') + (opened() > 1 ? `<b>${level()}</b>` : ''); if (on) setTimeout(() => openPlace(city, np), 1300);   // build the next place while the stars land
  $$('#stars b').forEach((b, i) => { b.className = ''; if (i < stars) setTimeout(() => { b.className = 'on'; snd.bone(i * 2); }, 260 + i * 220); });
  const eb = $('#ebest'), nb = score > old; eb.className = nb ? 'nb' : ''; eb.innerHTML = nb ? svg('crown') : `${svg('crown')}<i><u style="transform:scaleX(${clamp(score / old, 0, 1)})"></u></i>${old.toLocaleString()}`;
  const t0 = performance.now(), sc = $('#escore'); (function roll() { const k = Math.min(1, (performance.now() - t0) / 800); sc.textContent = Math.round(score * (1 - Math.pow(1 - k, 3))).toLocaleString(); if (k < 1 && G.mode === 'end') requestAnimationFrame(roll); })();
  $('#eg').textContent = G.busts; $('#ec').textContent = G.maxCombo; $('#eb').textContent = '+' + G.bones;
  $('#tee').src = K.SHIRT_IMG; const won3 = stars === 3 || G.lap > 0; body.classList.toggle('won', won3); const off = word('off').replace('#', K.DISCOUNT_LABEL.replace(/[^0-9]/g, '')); $('#ctext').innerHTML = `<span>${word('tee')}</span><b>${off}${won3 ? '' : svg('lock')}</b>${won3 ? '' : `<i>${svg('cat')}${word('win')}</i>`}`; $('#copy').innerHTML = K.DISCOUNT_CODE + svg('copy');
}
// The tune plays on the menu too. Browsers keep a page silent until the first touch or key, so until then the sound button glows and any touch starts it.
function menuTune() { snd.zoom = false; snd.level = 1; snd.bpm = 108; snd.start(); snd.muffle(false); snd.calm(true); }
function toMenu() { snd.stop(); resetRun(); G.mode = 'menu'; G.paused = false; G.x = 0; menuPlace(); levelRows(); setMode('menu'); chips('#mis'); hint(''); coach(-1); menuTune(); }
function pause(on) { if (on && G.mode !== 'play' && G.mode !== 'won') return; if (on === G.paused) return; G.paused = on; body.classList.toggle('paused', on); if (on) chips('#pmis'); snd.muffle(on); if (on) snd.beam(false); else { snd.init(); if (G.mode === 'play') { G.count = 1.35; delete shown.ct; } } if (on) { G.count = 0; $('#count').textContent = ''; } }
// After a pause: 3, 2, 1, so nobody lands straight in front of a taxi
function countdown(s) { G.count = Math.max(0, G.count - s); set('ct', Math.ceil(G.count / 0.45), v => { const e = $('#count'); e.textContent = v || ''; if (v) { e.animate([{ transform: 'scale(1.7)', opacity: 0 }, { transform: 'none', opacity: 1, offset: 0.35 }, { transform: 'scale(.9)', opacity: 0.6 }], 440); snd.bone(6 - v * 2); } }); }
// Pick a dog: every row of portraits (menu and results) stays in step
function pickDog(id, tapped) {
  const d = K.DOGS.find(q => q.id === id); save.dog = id; store(); dog.wear(id); snd.voice = Math.round(12 * Math.log2(d.voice)); if (tapped) { snd.init(); snd.bark(); G.cheer = 0.9; dec.ring(G.x, 0.07, 0, 0x5effdc, 6, 0.5); }
  $$('.dogs button').forEach(b => { const on = b.dataset.dog === id; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); $$('.dogname').forEach(e => { e.textContent = d.name; }); if (board) board.mine();
}
const nextDog = n => pickDog(K.DOGS[(K.DOGS.findIndex(d => d.id === save.dog) + n + K.DOGS.length) % K.DOGS.length].id, true);
const dogRows = () => $$('.dogs').forEach(r => { r.innerHTML = K.DOGS.map(d => `<button data-dog="${d.id}" aria-label="${d.name}"><img alt="" src="img/${d.id}.jpg"></button>`).join(''); r.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { b.blur(); pickDog(b.dataset.dog, true); } }); });
const levelTaps = () => $$('.levels').forEach(r => r.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { b.blur(); pickLevel(+b.dataset.lv, b); } }));

// Share: a picture of your run for Stories, plus the link
async function shareCard() {
  const R = G.result, stars = R.stars, W = 1080, H = 1350, keep = { dpr: E.dpr, run: G.run }, text = `\u{1F43E}\u{1F47B} ${R.score.toLocaleString()} ${'\u2B50'.repeat(R.stars)} Ghostbarkers @${K.IG_HANDLE}`;
  let blob = null; try { E.dpr = 1; E.resize(W, H); const c = E.camera; c.position.set(G.x + 0.5, 1.5, 6.4); c.up.set(0, 1, 0); c.lookAt(G.x, 1.25, 0); c.fov = 36; heroHolder.scale.setScalar(1); c.updateProjectionMatrix(); const s = E.fx.sat; E.fx.sat = 1.0; heroHolder.visible = true; heroHolder.position.y = 0; heroHolder.rotation.y = 0; dog.animate(0.016, 0.2, { pose: 'happy' }); E.render(); E.fx.sat = s;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d'); x.drawImage(E.renderer.domElement, 0, 0, W, H); let g = x.createLinearGradient(0, 0, 0, 420); g.addColorStop(0, '#14103ae0'); g.addColorStop(1, '#14103a00'); x.fillStyle = g; x.fillRect(0, 0, W, 420); g = x.createLinearGradient(0, 900, 0, H); g.addColorStop(0, '#14103a00'); g.addColorStop(1, '#14103af0'); x.fillStyle = g; x.fillRect(0, 900, W, 450);
    x.textAlign = 'center'; const put = (s2, y, z, col, sh) => { x.font = `400 ${z}px "Lilita One"`; x.fillStyle = '#1b1440'; x.fillText(s2, W / 2, y + z * 0.1); if (sh) { x.fillStyle = sh; x.fillText(s2, W / 2, y + z * 0.05); } x.fillStyle = col; x.fillText(s2, W / 2, y); }; put('Ghostbarkers', 160, 128, '#fff4e0', '#ff8a2b'); put(R.score.toLocaleString(), 1170, 170, '#ffd257', '#b06a00'); x.font = '800 40px Nunito'; x.fillStyle = '#fff4e0'; x.fillText('@' + K.IG_HANDLE, W / 2, 1275); 
    const p = path('star'); for (let i = 0; i < 3; i++) { x.save(); x.translate(W / 2 + (i - 1) * 120 - 48, 925 - (i === 1 ? 16 : 0)); x.scale(4, 4); x.fillStyle = i < stars ? '#ffc93c' : '#ffffff40'; x.fill(p); x.restore(); } blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.92)); } catch (e) {} finally { E.dpr = keep.dpr; E.resize(); }
  const file = blob && new File([blob], 'ghostbarkers-score.jpg', { type: 'image/jpeg' }); G.lastCard = blob;
  try { if (navigator.share) { const d = { text, url: K.GAME_URL }; if (file && navigator.canShare && navigator.canShare({ ...d, files: [file] })) d.files = [file]; await navigator.share(d); return; } } catch (e) { if (e.name === 'AbortError') return; }
  copy(`${text} ${K.GAME_URL}`, 'copy', '\u2713');
}
async function copy(s, ic, msg) { try { await navigator.clipboard.writeText(s); } catch (e) { const t = document.createElement('textarea'); t.value = s; t.style.cssText = 'position:fixed;opacity:0'; body.append(t); t.select(); try { document.execCommand('copy'); } catch (q) {} t.remove(); } toast(ic, msg); }

// ---------- Controls ----------
function controls() {
  const st = $('#stage'); let id = null, sx, sy, used; st.addEventListener('pointerdown', e => { snd.init(); id = e.pointerId; sx = e.clientX; sy = e.clientY; used = false; if (G.mode === 'menu') { snd.bark(); G.cheer = 0.8; } e.preventDefault(); });
  addEventListener('pointermove', e => { if (e.pointerId !== id) return; const dx = e.clientX - sx, dy = e.clientY - sy, a = Math.abs(dx), b = Math.abs(dy); if (Math.max(a, b) < (used ? 80 : 26)) return; if (a > b) { move(dx > 0 ? 1 : -1); } else if (!used) { dy < 0 ? jump() : duck(); } used = true; sx = e.clientX; sy = e.clientY; if (b > a) id = null; });
  addEventListener('pointerup', e => { if (e.pointerId === id && !used) tap(); if (e.pointerId === id) id = null; }); addEventListener('pointercancel', () => { id = null; });
  addEventListener('keydown', e => { if (!G.ready || e.repeat || e.target.tagName === 'INPUT') return; const k = e.code; if (board.open) { if (k === 'Escape') board.show(false); return; } if (k === 'Escape' || k === 'KeyP') return pause(!G.paused); if (G.mode === 'play' && !G.paused) { if (k === 'ArrowLeft' || k === 'KeyA') move(-1); else if (k === 'ArrowRight' || k === 'KeyD') move(1); else if (k === 'ArrowUp' || k === 'KeyW') jump(); else if (k === 'ArrowDown' || k === 'KeyS') duck(); else if (k === 'Space' || k === 'Enter') tap(); else return; e.preventDefault(); } else if ((k === 'Space' || k === 'Enter') && !(document.activeElement && /BUTTON|A/.test(document.activeElement.tagName))) { e.preventDefault(); if (G.paused) pause(false); else if (G.mode === 'menu' || (G.mode === 'end' && !body.classList.contains('locked'))) $(G.mode === 'menu' ? '#play' : '#again').click(); else if (G.mode === 'revive') revive(); } else if (G.mode === 'menu' && k === 'ArrowLeft') nextDog(-1); else if (G.mode === 'menu' && k === 'ArrowRight') nextDog(1); });
  const on = (q, f) => $(q).addEventListener('click', e => { e.currentTarget.blur(); f(e); }); on('#play', startRun); on('#again', () => (G.result && G.result.win ? nextLap() : startRun())); on('#revive', revive); on('#rno', () => { if (G.revT < (G.broke ? 3 : K.REVIVE_TIME) - 1.2) finish(false); }); on('#redo', startRun); on('#home', toMenu); on('.world', () => board.show(true)); ['#rank', '#rup', '#rdown'].forEach(q => on(q, () => { board.tab = 'week'; board.show(true); })); on('#wclose', () => board.show(false)); on('#quit', toMenu); on('#resume', () => pause(false)); on('#pausebtn', () => pause(true)); on('#share', shareCard); on('#copy', () => copy(K.DISCOUNT_CODE, 'copy', K.DISCOUNT_CODE));
  let cold = false;   // the page was still silent when this touch began: it wakes the music, and does not switch it off
  addEventListener('pointerdown', () => { cold = !snd.awake; }, true); ['pointerdown', 'pointerup', 'click', 'keydown'].forEach(t => addEventListener(t, () => { if (!snd.awake) snd.init(); }, true));
  const quiet = () => body.classList.toggle('quiet', !snd.awake); snd.onwake = quiet; quiet();
  const lab = () => $$('.mute').forEach(b => { b.innerHTML = svg(save.muted ? 'off' : 'on'); b.setAttribute('aria-label', save.muted ? 'Sound off' : 'Sound on'); b.classList.toggle('hears', !save.muted); }); $$('.mute').forEach(b => b.addEventListener('click', () => { snd.init(); if (cold && !save.muted) { cold = false; return b.blur(); } save.muted = !save.muted; snd.mute(save.muted); store(); lab(); b.blur(); })); lab();
  $$('.ig').forEach(a => { a.href = K.IG_URL; }); $$('.shop').forEach(a => { a.href = K.SHOP_URL + '?utm_source=ghostbarkers_game&utm_medium=game&utm_campaign=ghostbarkers'; });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(true); snd.hide(); } else if (!G.paused) snd.init(); }); addEventListener('pagehide', () => { pause(true); snd.hide(); }); addEventListener('contextmenu', e => { if (e.target.tagName !== 'INPUT') e.preventDefault(); });
}

// Moves the loading bar on and lets the page draw. The timer is there because a page in a background tab draws nothing.
const step = p => { window.loadStep && window.loadStep(p); return new Promise(r => { const t = setTimeout(r, 80); requestAnimationFrame(() => setTimeout(() => { clearTimeout(t); r(); }, 0)); }); };
async function boot() {
  await Promise.all([document.fonts.load('400 40px "Lilita One"'), document.fonts.load('800 20px Nunito')]).catch(() => {}); await step(0.52);
  E = G.E = new Engine($('#stage')); E.buildEnv(); await step(0.56); city = G.city = buildCity(E.scene, E); await step(0.66); dog = G.dog = buildDog(); heroHolder = new T.Group(); heroHolder.add(dog.root); E.scene.add(heroHolder); await step(0.7); meow = G.meow = buildMeow(); E.scene.add(meow.root); trap = buildTrap(); E.scene.add(trap.root); funnel = new Funnel(E.scene);
  fxp = new Particles(E.scene); dec = new Decals(E.scene); E.noMirror.push(dec.contact()); beams = [0, 1, 2].map(() => new Beam(E.scene)); arcs = [0, 1, 2, 3].map(() => { const b = new Beam(E.scene, 0.9); b.u.uThin.value = 1; b.u.uC1.value.set(0x8ab8ff); b.u.uC2.value.set(0xffffff); return { b, life: 0 }; });
  boneMesh = new T.InstancedMesh(props.bone(), TOY, 120); boneMesh.count = 0; boneMesh.frustumCulled = false; boneMesh.castShadow = true; E.scene.add(boneMesh); E.noMirror.push(...dec.lanes, ...dec.rings.map(r => r.m));
  if (save.gfx && Date.now() - save.gfx.t < 2592e5) E.setLevel(save.gfx.l); E.onSettle = l => { save.gfx = { l, t: Date.now() }; store(); }; G.engine = E;   // start where this device ended up last time, for three days
  document.documentElement.lang = LANG; document.documentElement.classList.toggle('kb', KEYS); document.documentElement.classList.toggle('rtl', RTL); $('#zoom p').textContent = word('tap');
  $$('[data-i]').forEach(e => { e.innerHTML = svg(e.dataset.i) + e.innerHTML; }); fillMissions(); store(); chips('#mis'); resetRun(); board = G.board = new Board(save, store); board.wake(); dogRows(); levelRows(); levelTaps(); pickDog(save.dog); controls(); Object.assign(G, { dog, pickDog, update, startRun, move, doJump: jump, tap, finish, toMenu, save, snd, takePerk, put: addProp, startBoss, launch, nextLap, revive, mission, pop, banner, shareCard, addGhost, placeRow, addProp, setPlace, city, K });
  await step(0.75);
  // Build every shader up front so nothing stutters mid-run
  const dress = () => { const warm = [...Object.keys(GHOSTS).map(k => makeGhost(k)), ...['cab', 'cone', 'fence', 'mallow', 'heart', 'pad'].map(makeProp), makeTag('#fff', () => {})]; warm.forEach((m, i) => { m.position.set((i % 5) - 2, 1, -8); E.scene.add(m); }); trap.root.visible = true; trap.animate(0, { open: 1 }); funnel.set(0, 1, -8, 0.5); beams[0].set(v3.set(0, 1, 0), v3b.set(0, 1, -5)); arcs[0].b.set(v3, v3b); dec.ring(0, 0, 0, 0xffffff); dec.lane(0, 0, 0, -4, 0.1); boneMesh.count = 1; return warm; }, undress = warm => { warm.forEach(m => { E.scene.remove(m); m.userData.pool && m.userData.pool.push(m); }); dec.lane(0, 0, 0, 1, 0); dec.rings.forEach(r => { r.t = 1; }); arcs[0].b.hide(); beams[0].hide(); trap.root.visible = false; funnel.set(0, 0, 0, 0); }, warmUp = () => { const warm = dress(); E.render(); undress(warm); };
  const q = new URLSearchParams(location.search).get('q'); if (q !== null) { E.fixed = true; E.top = 6; E.setLevel(q === 'lite' ? 1 : [3, 5, 6][clamp(+q || 0, 0, 2)]); }   // ?q=0, 1 or 2 fixes the picture quality, ?q=lite shows what the oldest devices get
  update(0.016); { const warm = dress(); await E.compile(); undress(warm); } await step(0.88); warmUp(); await step(0.94); if (!E.fixed) { const t = E.tier; E.calibrate(); if (E.tier !== t) warmUp(); } snd.init(!document.hidden); menuTune();
  const onTier = E.onTier; E.onTier = t => { onTier(t); if (G.mode === 'menu') setTimeout(() => { if (G.mode === 'menu') { warmUp(); E.render(); } }, 0); };
  if (level() > 1) { menuPlace(); update(0.016); E.render(); }
  await step(1); $('#load').classList.add('off'); setTimeout(() => $('#load').remove(), 600); G.ready = true;
  // ?fps in the address shows frames per second, the slowest frame of each second, and the picture quality in use
  let fps = null; if (new URLSearchParams(location.search).has('fps')) { const e = document.createElement('div'); e.id = 'fps'; document.body.append(e); let t = 0, n = 0, w = 0; fps = ms => { t += ms; n++; w = Math.max(w, ms); if (t >= 1000) { e.textContent = `${Math.round(n * 1000 / t)} fps \u00b7 ${Math.round(w)} ms \u00b7 level ${E.level} \u00b7 ${E.dpr.toFixed(2)}x`; t = n = w = 0; } }; }
  let last = performance.now(); const loop = now => { requestAnimationFrame(loop); if (G.manual) { last = now; return; } const ms = Math.max(0, now - last); last = now; if (G.paused) return; if (G.count > 0) { countdown(ms / 1000); E.render(); return; } if (fps) fps(ms); update(Math.min(ms / 1000, 0.05)); E.render(); if (G.mode === 'play' || G.mode === 'menu') E.adapt(ms); }; requestAnimationFrame(loop);
}
boot().catch(e => window.startFailed(e));   // see index.html
