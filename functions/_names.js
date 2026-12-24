// Checks a name that a player typed for the scoreboard. Any alphabet is welcome.
// Not allowed: links, symbols, phone numbers, invisible characters, rude words, posing as the studio.
import { WORDS } from './_words.js';

export const NAME_MAX = 12;
const SPACELESS = /[\u0E00-\u0E7F\u3040-\u30FF\u3400-\u9FFF\uAC00-\uD7AF]/;   // Thai, Japanese, Chinese, Korean: words are not split by spaces
const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b' };
// Cyrillic and Greek letters that look like Latin ones
const LOOKS = { а: 'a', в: 'b', с: 'c', е: 'e', ё: 'e', н: 'h', і: 'i', к: 'k', м: 'm', о: 'o', р: 'p', т: 't', у: 'y', х: 'x', ѕ: 's', ј: 'j', α: 'a', β: 'b', ε: 'e', ι: 'i', κ: 'k', ν: 'v', ο: 'o', ρ: 'p', τ: 't', υ: 'u', χ: 'x' };
const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').toLowerCase();
// Ordinary first names that mean something rude in another language, and a few rude words missing from the list
const NAMES_TOO = ['anita', 'mona', 'pippa', 'randi', 'regina', 'johnny', 'peter', 'pelle'], MISSING = ['сука', 'суки', 'шлюха', 'nazi', 'nazis', 'pedo', 'porn', 'kkk'];
const words = WORDS.split(' '), WHOLE = new Set([...words.filter(w => !NAMES_TOO.includes(w)), ...MISSING]), INSIDE = words.filter(w => SPACELESS.test(w) && [...w].length > 1);
// Strong enough to be refused anywhere inside a name
const STEMS = ['fuck', 'shit', 'cunt', 'nigger', 'nigga', 'faggot', 'rapist', 'hitler', 'siegheil', 'penis', 'vagina', 'pussy', 'bitch', 'whore', 'slut', 'dildo', 'asshole', 'arschloch', 'blowjob', 'pornhub', 'pornstar', 'kurwa', 'putain', 'mierda', 'pendejo', 'хуй', 'хуё', 'хуе', 'пизд', 'ебат', 'ебал', 'ебан', 'блять', 'бляд'];
const POSING = /lalacorgi|corgistudio|official|moderator|^(admin|mod|support|staff|system)$/;
const FINE = /(?<=[a-z])shita|shita(?=[a-z])|scunthorpe/g;   // Matsushita, Shitara and friends

function rude(name) {
  const low = plain(name); if (NAMES_TOO.includes(low)) return false; const latin = [...low].map(c => LOOKS[c] || c).join(''), leet = t => (/\p{L}/u.test(t) ? t.replace(/\d/g, d => LEET[d] || d) : t);
  for (const t of new Set([low, latin, leet(low), leet(latin)])) {
    const parts = t.split(/[ .'\-_\u00B7\u30FB\u2019]+/).filter(Boolean), whole = parts.join('');
    for (const v of new Set([whole, whole.replace(/\d+$/, ''), whole.replace(/(.)\1+/gu, '$1')])) { const q = v.replace(FINE, ''); if (WHOLE.has(v) || STEMS.some(w => q.includes(w)) || INSIDE.some(w => q.includes(w)) || POSING.test(q)) return true; }
    if (parts.some(p => WHOLE.has(p) || WHOLE.has(p.replace(/\d+$/, '')))) return true;
  }
  return false;
}

// Returns the tidied name, '' for no name, or null when it can't be used
export function cleanName(raw) {
  if (raw === undefined || raw === null || raw === '') return ''; if (typeof raw !== 'string' || raw.length > 80) return null;
  const s = raw.normalize('NFKC').replace(/\s+/g, ' ').trim(); if (!s) return '';
  if (!/^[\p{L}\p{M}\p{N} .'\-_\u00B7\u30FB\u2019]+$/u.test(s) || !/[\p{L}\p{N}]/u.test(s) || /[\u115F\u1160\u3164\uFFA0\u034F]/.test(s)) return null;
  if ([...s.replace(/\p{M}/gu, '')].length > NAME_MAX || /\p{M}{4}/u.test(s) || /^\p{M}/u.test(s)) return null;
  if ((s.match(/\p{N}/gu) || []).length > 4 || /\p{L}\.\p{L}{2}/u.test(s)) return null;
  return rude(s) ? null : s;
}
