import { pad } from '../core/dates.js';
import { state } from '../core/state.js';

export const MONTH_NUMBERS = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  mei: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  agu: 8,
  agt: 8,
  sep: 9,
  oct: 10,
  okt: 10,
  nov: 11,
  dec: 12,
  des: 12,
};

export function parseDate(s) {
  let m = s.match(/^(\d{1,2})\s+([a-z]{3})[a-z]*,?\s+(\d{4})$/i);
  if (m && MONTH_NUMBERS[m[2].toLowerCase()]) {
    return m[3] + '-' + pad(MONTH_NUMBERS[m[2].toLowerCase()]) + '-' + pad(m[1]);
  }
  m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (m && +m[2] < 13) return m[3] + '-' + pad(m[2]) + '-' + pad(m[1]);
  return /^\d{4}-\d\d-\d\d$/.test(s) ? s : '';
}

export const excelDate = v => {
  if (typeof v === 'number' && v > 30000 && v < 80000) {
    return new Date(Math.round((Math.floor(v) - 25569) * 864e5)).toISOString().slice(0, 10);
  }
  return parseDate(String(v ?? '').trim());
};

export const parseStatus = s => {
  s = String(s ?? '').trim();
  if (!s || s === '-') return '';
  s = s.replace('&', 'and').toLowerCase();
  return s[0].toUpperCase() + s.slice(1);
};

export const STATUS_WORDS = {
  'not response': 'noresp',
  contacted: 'dihubungi',
  induction: 'tertarik',
  canceled: 'tidak',
  cancelled: 'tidak',
  accepted: 'tertarik',
  approved: 'gabung',
  rejected: 'tidak',
  applied: 'gabung',
};

export const parseProduct = s => {
  s = String(s ?? '')
    .toLowerCase()
    .replace(/^o(?=g)/, '')
    .trim();
  const m = [
    [/^(gv|global volunteer)$/, 'gv'],
    [/^(gta|global talent)$/, 'gta'],
    [/^(afl|aiesec future leaders)$/, 'afl'],
    [/^(lv|local volunteer)$/, 'lv'],
    [/^(ja|join aiesec|aiesec membership|ytxja)$/, 'ja'],
    [/^(ic|impact circle)$/, 'ic'],
    [/^global village$/, 'gvil'],
    [/lead the change|local initiative/, 'ltc'],
  ].find(x => x[0].test(s));
  return m && state.products.some(p => p.id === m[1])
    ? m[1]
    : state.products.find(p => p.name.toLowerCase() === s)?.id || '';
};

export const hashText = s => {
  let a = 5381;
  let b = 52711;
  for (const c of s) {
    const n = c.codePointAt(0);
    a = ((a * 33) ^ n) >>> 0;
    b = (b * 31 + n) >>> 0;
  }
  return a.toString(36) + b.toString(36);
};

export const toNumber = v => (typeof v === 'number' ? Math.round(v * 100) / 100 : 0);

export const cleanText = s =>
  String(s ?? '')
    .replace(/\s*\n+\s*/g, ' / ')
    .trim()
    .slice(0, 300);
