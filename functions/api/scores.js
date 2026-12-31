// Live worldwide scoreboard for Ghostbarkers (Cloudflare Pages Function).
// Needs one D1 database bound to the Pages project with the variable name DB.
// Tables are created on first use. Without the binding it answers 503 and the game hides the board.
//
// GET  /api/scores?board=week|all&id=<player>            top 50, plus this player's place
// POST /api/scores {id}                                  start a run, returns a signed ticket
// POST /api/scores {id, ticket, score, name, dog, nick}  hand in a score
// POST /api/scores {id, name, dog, nick}                 change the emoji or the typed name
//
// Stored per player: a hash of a random browser id, country, three emoji, dog, best score and,
// if the player typed one, a public name (checked in ../_names.js). No IP addresses.
import { cleanName } from '../_names.js';

const NAMES = 40;               // size of the emoji list in ghostbarkers/js/board.js
const DOGS = ['corgi', 'pom', 'frenchie', 'dachs'];
const MAX_PER_SECOND = 6000, HEAD_START = 6000, MAX_SCORE = 20000000, TICKET_LIFE = 6 * 3600e3;
const RULES = 3;   // same number as RULES in ghostbarkers/js/config.js: scores from pages still running older rules are refused
const TOP = 50, MIN_PLAYERS = 5, RANK_CAP = 1000, CACHE_MS = 6000;

let ready = null, key = null;
const cache = new Map(), hits = new Map(), enc = new TextEncoder();
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
const okId = id => typeof id === 'string' && /^[0-9a-f]{32}$/.test(id);
const okName = n => Array.isArray(n) && n.length === 3 && n.every(i => Number.isInteger(i) && i >= 0 && i < NAMES);
const playerKey = async id => hex(await crypto.subtle.digest('SHA-256', enc.encode('gb2:' + id))).slice(0, 32);
const sign = async text => hex(await crypto.subtle.sign('HMAC', key, enc.encode(text)));

// Scores from preview or local addresses go on their own boards, so testing never touches the real one
const boards = (host, now = new Date()) => {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())); d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7);
  const pre = host === 'play.lalacorgi.com' ? '' : 'test-';
  return { all: pre + 'all', week: pre + d.toISOString().slice(0, 10) };
};

async function setup(DB) {
  await DB.batch([
    DB.prepare('CREATE TABLE IF NOT EXISTS scores (board TEXT NOT NULL, player TEXT NOT NULL, score INTEGER NOT NULL, country TEXT NOT NULL, name TEXT NOT NULL, dog TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (board, player))'),
    DB.prepare('CREATE INDEX IF NOT EXISTS by_score ON scores (board, score DESC)'),
    DB.prepare('CREATE TABLE IF NOT EXISTS spread (board TEXT NOT NULL, band INTEGER NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (board, band))'),
    DB.prepare('CREATE TABLE IF NOT EXISTS settings (k TEXT PRIMARY KEY, v TEXT NOT NULL)'),
    DB.prepare("INSERT OR IGNORE INTO settings (k, v) VALUES ('secret', ?)").bind(hex(crypto.getRandomValues(new Uint8Array(32)))),
  ]);
  await DB.prepare("ALTER TABLE scores ADD COLUMN nick TEXT NOT NULL DEFAULT ''").run().catch(e => { if (!/duplicate column/i.test(String(e))) throw e; });   // boards made before typed names
  const row = await DB.prepare("SELECT v FROM settings WHERE k = 'secret'").first();
  key = await crypto.subtle.importKey('raw', enc.encode(row.v), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
}

// Light speed limit, kept only in memory and never written down
function tooFast(request) {
  const ip = request.headers.get('cf-connecting-ip') || '', now = Date.now(); if (hits.size > 5000) hits.clear();
  const h = hits.get(ip); if (!h || now - h.t > 60000) { hits.set(ip, { t: now, n: 1 }); return false; } return ++h.n > 90;
}

// Anonymous play counts per day and board: runs started and runs finished. No player id, no IP. Never allowed to break the game.
let plays = null;
async function count(DB, board, col) {
  try {
    plays ||= DB.prepare('CREATE TABLE IF NOT EXISTS plays (day TEXT NOT NULL, board TEXT NOT NULL, starts INTEGER NOT NULL DEFAULT 0, finishes INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, board))').run().catch(e => { plays = null; throw e; });
    await plays;
    await DB.prepare(`INSERT INTO plays (day, board, ${col}) VALUES (?, ?, 1) ON CONFLICT (day, board) DO UPDATE SET ${col} = ${col} + 1`).bind(new Date().toISOString().slice(0, 10), board).run();
  } catch (e) { console.error('count', e); }
}

async function place(DB, board, player) {
  const mine = await DB.prepare('SELECT score FROM scores WHERE board = ? AND player = ?').bind(board, player).first(); if (!mine) return null;
  const above = await DB.prepare('SELECT COUNT(*) AS n FROM (SELECT 1 FROM scores WHERE board = ? AND score > ? LIMIT ?)').bind(board, mine.score, RANK_CAP).first();
  return { rank: above.n + 1, more: above.n >= RANK_CAP, score: mine.score };
}

// How many players have a best score in each band. Keeps "you beat 72% of players" cheap: about 200 small rows at most, however many people play.
const band = s => Math.floor(8 * Math.log2(s + 1));
async function beaten(DB, board, score, own) {
  const { results } = await DB.prepare('SELECT band, n FROM spread WHERE board = ?').bind(board).all(), b = band(score); let all = 0, below = 0;
  for (const r of results) { const n = r.n - (own !== null && r.band === band(own) ? 1 : 0); if (n <= 0) continue; all += n; below += r.band < b ? n : r.band === b ? n / 2 : 0; }
  return all < MIN_PLAYERS ? null : Math.floor(100 * below / all);
}

async function top(DB, board) {
  const c = cache.get(board); if (c && Date.now() - c.t < CACHE_MS) return c.rows;
  const { results } = await DB.prepare('SELECT player, score, country, name, dog, nick FROM scores WHERE board = ? ORDER BY score DESC, at LIMIT ?').bind(board, TOP).all();
  if (cache.size > 8) cache.clear(); cache.set(board, { t: Date.now(), rows: results }); return results;
}

export async function onRequest({ request, env }) {
  const DB = env.DB, url = new URL(request.url); if (!DB) return json({ error: 'off' }, 503);
  if (tooFast(request)) return json({ error: 'slow down' }, 429);
  try {
    ready ||= setup(DB).catch(e => { ready = null; throw e; }); await ready;
    const B = boards(url.hostname);
    if (request.method === 'GET') {
      const board = url.searchParams.get('board') === 'all' ? B.all : B.week, id = url.searchParams.get('id'), player = okId(id) ? await playerKey(id) : '';
      const [rows, me] = await Promise.all([top(DB, board), player ? place(DB, board, player) : null]);
      return json({ top: rows.map(r => ({ s: r.score, c: r.country, n: r.name.split(',').map(Number), d: r.dog, k: r.nick || undefined, me: r.player === player || undefined })), me });
    }
    if (request.method !== 'POST') return json({ error: 'method' }, 405);
    const q = await request.json().catch(() => null); if (!q || !okId(q.id)) return json({ error: 'bad' }, 400);
    const player = await playerKey(q.id), now = Date.now();
    if (q.name === undefined) { const t = `${now}.${hex(crypto.getRandomValues(new Uint8Array(6)))}`; await count(DB, B.all, 'starts'); return json({ ticket: `${t}.${await sign(t + '.' + player)}` }); }
    if (!okName(q.name) || !DOGS.includes(q.dog)) return json({ error: 'bad' }, 400);
    const name = q.name.join(','), nick = cleanName(q.nick);
    if (q.score === undefined) {
      if (nick === null) return json({ error: 'name' }, 422);
      await DB.prepare('UPDATE scores SET name = ?, dog = ?, nick = ? WHERE player = ? AND board IN (?, ?)').bind(name, q.dog, nick, player, B.all, B.week).run(); cache.clear(); return json({ ok: true, nick });
    }

    if (q.rules !== RULES) return json({ error: 'old' }, 409);
    const [t, n, mac] = String(q.ticket).split('.'), age = now - Number(t);
    if (!mac || mac !== await sign(`${t}.${n}.${player}`) || !(age > 0 && age < TICKET_LIFE)) return json({ error: 'ticket' }, 403);
    await count(DB, B.all, 'finishes');
    if (!Number.isInteger(q.score) || q.score < 1 || q.score > MAX_SCORE || q.score > HEAD_START + age / 1000 * MAX_PER_SECOND) return json({ error: 'score' }, 422);
    const cc = (request.cf && request.cf.country) || request.headers.get('cf-ipcountry') || '', country = /^[A-Z]{2}$/.test(cc) && cc !== 'XX' ? cc : '';
    const put = DB.prepare('INSERT INTO scores (board, player, score, country, name, dog, at, nick) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8) ON CONFLICT (board, player) DO UPDATE SET score = ?3, country = ?4, name = ?5, dog = ?6, at = ?7, nick = ?8 WHERE ?3 > score');
    const was = await DB.prepare('SELECT score FROM scores WHERE board = ? AND player = ?').bind(B.all, player).first(), own = was ? was.score : null, moves = [];
    if (own === null || q.score > own) { moves.push(DB.prepare('INSERT INTO spread (board, band, n) VALUES (?, ?, 1) ON CONFLICT (board, band) DO UPDATE SET n = n + 1').bind(B.all, band(q.score))); if (own !== null) moves.push(DB.prepare('UPDATE spread SET n = MAX(n - 1, 0) WHERE board = ? AND band = ?').bind(B.all, band(own))); }
    await DB.batch([...[B.all, B.week].map(b => put.bind(b, player, q.score, country, name, q.dog, now, nick || '')), ...moves]); cache.clear();
    const [week, all, beat] = await Promise.all([place(DB, B.week, player), place(DB, B.all, player), beaten(DB, B.all, q.score, Math.max(q.score, own || 0))]); return json({ week, all, beat });
  } catch (e) { console.error(e); return json({ error: 'busy' }, 503); }
}
