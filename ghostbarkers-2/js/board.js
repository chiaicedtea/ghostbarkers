// Live worldwide scoreboard. Players are a flag, an outfit portrait and three emoji, so there is
// nothing to type or translate. If the server part is not set up, everything here stays hidden.
import { svg } from './icons.js';
const EMOJI = [...'\u{1F43E}\u{1F47B}\u{1F43B}\u{1F98A}\u{1F43C}\u{1F42F}\u{1F981}\u{1F438}\u{1F427}\u{1F989}\u{1F984}\u{1F419}\u{1F42C}\u{1F98B}\u{1F41D}\u{1F422}\u{1F996}\u{1F355}\u{1F369}\u{1F366}\u{1F353}\u{1F34B}\u{1F349}\u{1F951}\u{1F32E}\u{1F363}\u{1F36A}\u{1F9C0}\u{1F680}\u{1F695}\u{1F3B8}\u{1F3A7}\u{1F3C0}\u{1F6F9}\u{1F308}\u{1F31F}\u{1F319}\u{1F525}\u{1F48E}\u{1F388}'];
const API = '/api/scores', $ = q => document.querySelector(q), rnd = () => Array.from({ length: 3 }, () => Math.floor(Math.random() * EMOJI.length));
const flag = c => (c ? String.fromCodePoint(...[...c].map(l => 0x1F1E6 + l.charCodeAt(0) - 65)) : '\u{1F30D}'), names = n => n.map(i => EMOJI[i] || '').join('');

export class Board {
  constructor(save, store, thumbs) {
    Object.assign(this, { save, store, thumbs, on: false, tab: 'week', rivals: [], ticket: null, open: false });
    if (!/^[0-9a-f]{32}$/.test(save.pid || '')) save.pid = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
    if (!Array.isArray(save.name) || save.name.length !== 3) save.name = rnd(); store();
    $('#tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { this.tab = b.dataset.tab; this.load(true); } });
    $('#reroll').addEventListener('click', () => { save.name = rnd(); store(); this.mine(); clearTimeout(this.nt); this.nt = setTimeout(() => this.ask({ name: save.name, outfit: save.outfit }).then(() => this.load()), 900); });
  }
  async ask(body) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), 7000);
    try { const r = await fetch(body ? API : `${API}?board=${this.tab}&id=${this.save.pid}`, { signal: c.signal, ...(body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: this.save.pid, ...body }) } : {}) }); return r.ok ? await r.json() : null; } catch (e) { return null; } finally { clearTimeout(t); }
  }
  // Checks whether the scoreboard exists at all, then shows its buttons
  async wake() { const d = await this.ask(); this.on = !!(d && d.top); document.body.classList.toggle('online', this.on); if (this.on) this.rivals = d.top.filter(r => !r.me); }
  async begin() { this.ticket = null; if (!this.on) return; const run = this.run = {}; const d = await this.ask({}); if (this.run === run && d) this.ticket = d.ticket; }
  // Next player above this score, for the chase marker during a run
  rival(score) { let best = null; for (const r of this.rivals) if (r.s > score && (!best || r.s < best.s)) best = r; return best; }
  chip(r) { return `<b>${flag(r.c)}</b>${names(r.n)}<i>${r.s.toLocaleString()}</i>`; }
  async submit(score) {
    const e = $('#rank'); e.innerHTML = ''; e.className = ''; if (!this.on || !this.ticket || score < 1) return; e.className = 'wait'; e.innerHTML = svg('globe');
    const d = await this.ask({ ticket: this.ticket, score: Math.round(score), name: this.save.name, outfit: this.save.outfit }); if (!d || !d.week) { e.innerHTML = svg('globe') + svg('trophy'); e.className = 'on'; return; }
    e.innerHTML = `${svg('globe')}<b>#${d.week.rank.toLocaleString()}${d.week.more ? '+' : ''}</b>${svg('fwd')}`; e.className = 'on'; this.tab = 'week'; const f = await this.ask(); if (f) this.rivals = f.top.filter(r => !r.me);
  }
  mine(me = this.me) { this.me = me; $('#mine').innerHTML = `<b>${me ? '#' + me.rank.toLocaleString() + (me.more ? '+' : '') : '\u2013'}</b><img alt="" src="${this.thumbs[this.save.outfit] || ''}"><span>${names(this.save.name)}</span><i>${me ? me.score.toLocaleString() : ''}</i>`; }
  async load(fresh) {
    document.querySelectorAll('#tabs button').forEach(b => { b.classList.toggle('on', b.dataset.tab === this.tab); b.setAttribute('aria-pressed', b.dataset.tab === this.tab); });
    const list = $('#list'), tab = this.tab; if (fresh) { list.innerHTML = '<li class="paw"></li>'; list.scrollTop = 0; this.old = null; } const d = await this.ask(); if (tab !== this.tab) return; if (!d) { if (fresh) list.innerHTML = `<li class="none">${svg('retry')}</li>`; return; }
    const old = this.old || {}; this.old = {}; list.innerHTML = d.top.map((r, i) => { const k = r.c + r.n + r.o, moved = fresh === undefined && old[k] !== r.s; this.old[k] = r.s; return `<li class="${r.me ? 'me ' : ''}${moved ? 'new ' : ''}m${i + 1}"><b>${i + 1}</b><em>${flag(r.c)}</em><img alt="" src="${this.thumbs[r.o] || ''}"><span>${names(r.n)}</span><i>${r.s.toLocaleString()}</i></li>`; }).join('') || `<li class="none">${svg('trophy')}</li>`; this.mine(d.me);
  }
  show(v) { this.open = v; document.body.classList.toggle('board', v); clearInterval(this.timer); if (v) { this.load(true); this.timer = setInterval(() => { if (!document.hidden) this.load(); }, 10000); } }
}
