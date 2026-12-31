// Live worldwide scoreboard. A player is a flag and the dog they picked, until they type
// a name of their own in any alphabet (optional, checked by the server). If the server part is not set up, everything here stays hidden.
import { svg } from './icons.js';
import { word } from './words.js';
import { DOGS, RULES } from './config.js';
const API = '/api/scores', $ = q => document.querySelector(q), rnd = () => Array.from({ length: 3 }, () => Math.floor(Math.random() * 40));
const flag = c => (c ? String.fromCodePoint(...[...c].map(l => 0x1F1E6 + l.charCodeAt(0) - 65)) : '\u{1F30D}'), breed = id => (DOGS.find(d => d.id === id) || DOGS[0]).name;
const safe = t => t.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), who = r => (r.k ? `<bdi>${safe(r.k)}</bdi>` : breed(r.d));

const short = n => n.toLocaleString('en', { notation: 'compact', maximumSignificantDigits: 3 }), place = me => (me ? '#' + me.rank.toLocaleString() + (me.more ? '+' : '') : '\u2013');

export class Board {
  constructor(save, store) {
    Object.assign(this, { save, store, on: false, tab: 'week', rivals: [], best: [], week: null, ticket: null, open: false });
    if (!/^[0-9a-f]{32}$/.test(save.pid || '')) save.pid = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
    if (!Array.isArray(save.name) || save.name.length !== 3) save.name = rnd(); if (typeof save.nick !== 'string') save.nick = ''; store();
    $('#tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { this.tab = b.dataset.tab; this.load(true); } });
    document.querySelectorAll('.nick').forEach(f => { const i = f.querySelector('input'); f.addEventListener('submit', e => { e.preventDefault(); i.blur(); }); i.addEventListener('focus', () => { f.classList.remove('no', 'ok'); i.select(); });
      i.addEventListener('blur', async () => { const v = i.value.trim(); if (v === save.nick) return; f.classList.add('busy'); const r = await this.rename(v); f.classList.remove('busy'); void f.offsetWidth; f.classList.add(r ? 'ok' : 'no'); if (!r) i.value = v; setTimeout(() => { f.classList.remove('no', 'ok'); this.mine(); }, 1500); }); });
  }
  async ask(body) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), 7000);
    try { const r = await fetch(body ? API : `${API}?board=${this.tab}&id=${this.save.pid}`, { signal: c.signal, ...(body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: this.save.pid, ...body }) } : {}) }); return r.ok || r.status === 422 ? await r.json() : null; } catch (e) { return null; } finally { clearTimeout(t); }
  }
  // Saves a typed name. The server tidies it, or refuses it (rude words, links, symbols).
  async rename(nick) { const s = this.save, d = await this.ask({ name: s.name, dog: s.dog, nick }); if (!d || !d.ok) return false; s.nick = d.nick; this.store(); this.best.forEach(r => { if (r.me) Object.assign(r, { k: s.nick || undefined, d: s.dog }); }); this.podium(); this.mine(); if (this.open) this.load(); return true; }
  // Checks whether the scoreboard exists at all, then shows its buttons
  async wake() { const d = await this.ask(); this.on = !!(d && d.top); document.body.classList.toggle('online', this.on); this.mine(); if (this.on) this.fresh(d); }
  // This week's players, kept for the chase marker, the menu and the results card
  fresh(d) { this.best = d.top; this.rivals = d.top.filter(r => !r.me); this.week = d.me; this.podium(); }
  // The menu's way into the scoreboard: this week's top three and the player's own place. Empty steps are places nobody has taken yet.
  podium() {
    $('#podium').innerHTML = `<span class="cup">${svg('trophy')}</span>` + [0, 1, 2].map(i => { const r = this.best[i]; return `<span class="m${i + 1}${r ? r.me ? ' me' : '' : ' free'}"><em>${r ? `<img alt="" src="img/${r.d}.jpg"><u>${flag(r.c)}</u>` : '?'}<b>${i + 1}</b></em><i>${r ? short(r.s) : '\u2013'}</i></span>`; }).join('') + (this.week && this.week.rank > 3 ? `<span class="you">${place(this.week)}</span>` : `<span class="to">${svg('fwd')}</span>`);
  }
  // The results card: the player's place, with the next player above and below. Shown at once from what is known, the number follows from the server.
  ladder(me, sure) {
    const row = (r, n) => (r ? `<b>${n.toLocaleString()}</b><em>${flag(r.c)}</em><img alt="" src="img/${r.d}.jpg"><span>${who(r)}</span><i>${r.s.toLocaleString()}</i>` : ''), l = this.rivals, up = Math.min(me.rank - 1, l.length);
    $('#rup').innerHTML = up ? row(l[up - 1], up) : ''; $('#rdown').innerHTML = row(l[me.rank - 1], me.rank + 1); $('#rank').innerHTML = `<b>${sure ? place(me) : '\u2026'}</b>`; $('#rscore').textContent = me.score.toLocaleString();
    const e = $('#ladder'); e.className = ''; void e.offsetWidth; e.className = sure ? 'on sure' : 'on'; e.classList.toggle('first', me.rank === 1);
  }

  async begin() { this.ticket = null; if (!this.on) return; const run = this.run = {}; const d = await this.ask({}); if (this.run === run && d) this.ticket = d.ticket; }
  // Next player above this score, for the chase marker during a run
  rival(score) { let best = null; for (const r of this.rivals) if (r.s > score && (!best || r.s < best.s)) best = r; return best; }
  chip(r) { return `<b>${flag(r.c)}</b>${who(r)}<i>${r.s.toLocaleString()}</i>`; }
  async submit(score) {
    const bt = $('#beat'); $('#ladder').className = bt.className = ''; if (!this.on || !this.ticket || score < 1) return; score = Math.round(score); const s = Math.max(score, this.week ? this.week.score : 0); this.ladder({ rank: 1 + this.rivals.filter(r => r.s > s).length, score: s });
    const d = await this.ask({ ticket: this.ticket, rules: RULES, score, name: this.save.name, dog: this.save.dog, nick: this.save.nick }); if (!d || !d.week) { $('#rank').innerHTML = svg('trophy'); return; }
    if (d.beat >= 5) { bt.innerHTML = safe(word('beat')).replace('%', `<b>${d.beat}%</b>`); bt.className = 'on'; }   // share of players this run beats, kept quiet when it is not good news
this.tab = 'week'; const f = await this.ask(); if (f) this.fresh(f); this.ladder(d.week, true); this.mine(d.week);
  }
  mine(me = this.me) { this.me = me; $('#mine').innerHTML = `<b>${place(me)}</b><img alt="" src="img/${this.save.dog}.jpg">`; $('#myscore').textContent = me ? me.score.toLocaleString() : ''; document.querySelectorAll('.nick input').forEach(i => { i.placeholder = breed(this.save.dog); i.form.querySelector('img').src = `img/${this.save.dog}.jpg`; i.form.querySelector('u').textContent = word('name'); i.form.classList.toggle('own', !!this.save.nick); if (i !== document.activeElement && !i.form.classList.contains('busy') && !i.form.classList.contains('no')) i.value = this.save.nick; }); }
  async load(fresh) {
    document.querySelectorAll('#tabs button').forEach(b => { b.classList.toggle('on', b.dataset.tab === this.tab); b.setAttribute('aria-pressed', b.dataset.tab === this.tab); });
    const list = $('#list'), tab = this.tab; if (fresh) { list.innerHTML = '<li class="paw"></li>'; list.scrollTop = 0; this.old = null; } const d = await this.ask(); if (tab !== this.tab) return; if (!d) { if (fresh) list.innerHTML = `<li class="none">${svg('retry')}</li>`; return; }
    if (tab === 'week') this.fresh(d); const old = this.old || {}; this.old = {}; list.innerHTML = d.top.map((r, i) => { const k = r.c + r.n + r.d + (r.k || ''), moved = fresh === undefined && old[k] !== r.s; this.old[k] = r.s; return `<li class="${r.me ? 'me ' : ''}${moved ? 'new ' : ''}m${i + 1}"><b>${i + 1}</b><em>${flag(r.c)}</em><img alt="" src="img/${r.d}.jpg"><span>${who(r)}</span><i>${r.s.toLocaleString()}</i></li>`; }).join('') || `<li class="none">${svg('trophy')}</li>`; this.mine(d.me); const m = fresh && list.querySelector('.me'); if (m) list.scrollTop = m.offsetTop - list.offsetTop - list.clientHeight / 2;
  }
  show(v) { this.open = v; document.body.classList.toggle('board', v); clearInterval(this.timer); if (v) { this.load(true); this.timer = setInterval(() => { if (!document.hidden) this.load(); }, 10000); } }
}
