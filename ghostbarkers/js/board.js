// Live worldwide scoreboard. Players are a flag, a dog portrait and three emoji, or a name they type
// themselves in any alphabet (optional, checked by the server). If the server part is not set up, everything here stays hidden.
import { svg } from './icons.js';
import { word } from './words.js';
const EMOJI = [...'\u{1F43E}\u{1F47B}\u{1F43B}\u{1F98A}\u{1F43C}\u{1F42F}\u{1F981}\u{1F438}\u{1F427}\u{1F989}\u{1F984}\u{1F419}\u{1F42C}\u{1F98B}\u{1F41D}\u{1F422}\u{1F996}\u{1F355}\u{1F369}\u{1F366}\u{1F353}\u{1F34B}\u{1F349}\u{1F951}\u{1F32E}\u{1F363}\u{1F36A}\u{1F9C0}\u{1F680}\u{1F695}\u{1F3B8}\u{1F3A7}\u{1F3C0}\u{1F6F9}\u{1F308}\u{1F31F}\u{1F319}\u{1F525}\u{1F48E}\u{1F388}'];
const API = '/api/scores', $ = q => document.querySelector(q), rnd = () => Array.from({ length: 3 }, () => Math.floor(Math.random() * EMOJI.length));
const flag = c => (c ? String.fromCodePoint(...[...c].map(l => 0x1F1E6 + l.charCodeAt(0) - 65)) : '\u{1F30D}'), names = n => n.map(i => EMOJI[i] || '').join('');
const safe = t => t.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), who = r => (r.k ? `<bdi>${safe(r.k)}</bdi>` : names(r.n));

export class Board {
  constructor(save, store) {
    Object.assign(this, { save, store, on: false, tab: 'week', rivals: [], ticket: null, open: false });
    if (!/^[0-9a-f]{32}$/.test(save.pid || '')) save.pid = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
    if (!Array.isArray(save.name) || save.name.length !== 3) save.name = rnd(); if (typeof save.nick !== 'string') save.nick = ''; store();
    $('#tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { this.tab = b.dataset.tab; this.load(true); } });
    $('#reroll').addEventListener('click', () => { save.name = rnd(); save.nick = ''; store(); this.mine(); clearTimeout(this.nt); this.nt = setTimeout(() => this.rename(''), 900); });
    document.querySelectorAll('.nick').forEach(f => { const i = f.querySelector('input'); f.addEventListener('submit', e => { e.preventDefault(); i.blur(); }); i.addEventListener('focus', () => { f.classList.remove('no', 'ok'); i.select(); });
      i.addEventListener('blur', async () => { const v = i.value.trim(); if (v === save.nick) return; clearTimeout(this.nt); f.classList.add('busy'); const r = await this.rename(v); f.classList.remove('busy'); void f.offsetWidth; f.classList.add(r ? 'ok' : 'no'); if (!r) i.value = v; setTimeout(() => { f.classList.remove('no', 'ok'); this.mine(); }, 1500); }); });
  }
  async ask(body) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), 7000);
    try { const r = await fetch(body ? API : `${API}?board=${this.tab}&id=${this.save.pid}`, { signal: c.signal, ...(body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: this.save.pid, ...body }) } : {}) }); return r.ok || r.status === 422 ? await r.json() : null; } catch (e) { return null; } finally { clearTimeout(t); }
  }
  // Saves a typed name. The server tidies it, or refuses it (rude words, links, symbols).
  async rename(nick) { const s = this.save, d = await this.ask({ name: s.name, dog: s.dog, nick }); if (!d || !d.ok) return false; s.nick = d.nick; this.store(); this.mine(); if (this.open) this.load(); return true; }
  // Checks whether the scoreboard exists at all, then shows its buttons
  async wake() { const d = await this.ask(); this.on = !!(d && d.top); document.body.classList.toggle('online', this.on); this.mine(); if (this.on) this.rivals = d.top.filter(r => !r.me); }
  async begin() { this.ticket = null; if (!this.on) return; const run = this.run = {}; const d = await this.ask({}); if (this.run === run && d) this.ticket = d.ticket; }
  // Next player above this score, for the chase marker during a run
  rival(score) { let best = null; for (const r of this.rivals) if (r.s > score && (!best || r.s < best.s)) best = r; return best; }
  chip(r) { return `<b>${flag(r.c)}</b>${who(r)}<i>${r.s.toLocaleString()}</i>`; }
  async submit(score) {
    const e = $('#rank'), bt = $('#beat'); e.innerHTML = ''; e.className = bt.className = ''; if (!this.on || !this.ticket || score < 1) return; e.className = 'wait'; e.innerHTML = svg('globe');
    const d = await this.ask({ ticket: this.ticket, score: Math.round(score), name: this.save.name, dog: this.save.dog, nick: this.save.nick }); if (!d || !d.week) { e.innerHTML = svg('globe') + svg('trophy'); e.className = 'on'; return; }
    if (d.beat >= 5) { bt.innerHTML = safe(word('beat')).replace('%', `<b>${d.beat}%</b>`); bt.className = 'on'; }   // share of players this run beats, kept quiet when it is not good news
    e.innerHTML = `${svg('globe')}<b>#${d.week.rank.toLocaleString()}${d.week.more ? '+' : ''}</b>${svg('fwd')}`; e.className = 'on'; this.tab = 'week'; const f = await this.ask(); if (f) this.rivals = f.top.filter(r => !r.me);
  }
  mine(me = this.me) { this.me = me; $('#mine').innerHTML = `<b>${me ? '#' + me.rank.toLocaleString() + (me.more ? '+' : '') : '\u2013'}</b><img alt="" src="img/${this.save.dog}.jpg">`; $('#myscore').textContent = me ? me.score.toLocaleString() : ''; document.querySelectorAll('.nick input').forEach(i => { i.placeholder = names(this.save.name); if (i !== document.activeElement && !i.form.classList.contains('busy') && !i.form.classList.contains('no')) i.value = this.save.nick; }); }
  async load(fresh) {
    document.querySelectorAll('#tabs button').forEach(b => { b.classList.toggle('on', b.dataset.tab === this.tab); b.setAttribute('aria-pressed', b.dataset.tab === this.tab); });
    const list = $('#list'), tab = this.tab; if (fresh) { list.innerHTML = '<li class="paw"></li>'; list.scrollTop = 0; this.old = null; } const d = await this.ask(); if (tab !== this.tab) return; if (!d) { if (fresh) list.innerHTML = `<li class="none">${svg('retry')}</li>`; return; }
    const old = this.old || {}; this.old = {}; list.innerHTML = d.top.map((r, i) => { const k = r.c + r.n + r.d + (r.k || ''), moved = fresh === undefined && old[k] !== r.s; this.old[k] = r.s; return `<li class="${r.me ? 'me ' : ''}${moved ? 'new ' : ''}m${i + 1}"><b>${i + 1}</b><em>${flag(r.c)}</em><img alt="" src="img/${r.d}.jpg"><span>${who(r)}</span><i>${r.s.toLocaleString()}</i></li>`; }).join('') || `<li class="none">${svg('trophy')}</li>`; this.mine(d.me);
  }
  show(v) { this.open = v; document.body.classList.toggle('board', v); clearInterval(this.timer); if (v) { this.load(true); this.timer = setInterval(() => { if (!document.hidden) this.load(); }, 10000); } }
}
