import { state } from './state.js';

export const greeting = () => {
  const h = new Date().getHours();
  return `Good ${h < 11 ? 'morning' : h < 18 ? 'afternoon' : 'evening'}${state.myName ? ', ' + state.myName.split(' ')[0] : ''}`;
};

export const formatNumber = n => Number(n || 0).toLocaleString('en-US');

export const percent = (a, b) => (b ? Math.round((a / b) * 100) + '%' : '-');

// phone: take what follows the last "+", drop leading zeros, default to +62
export function normalizePhone(raw) {
  raw = String(raw ?? '').trim();
  const pl = raw.lastIndexOf('+');
  const first = raw.match(/^\+\s*(\d{1,3})\s/);
  let d = (pl >= 0 ? raw.slice(pl) : raw).replace(/\D/g, '');
  if (!d) return '';
  if (pl < 0) {
    if (d.startsWith('00')) d = d.slice(2);
    else if (d[0] === '0') d = '62' + d.slice(1);
    else if (d[0] === '8' && d.length <= 12) d = '62' + d;
  }
  if (pl > 0 && first && !d.startsWith(first[1])) d = first[1] + d;
  return d.replace(/^620+/, '62');
}

export const isValidPhone = d => /^\d{9,15}$/.test(d);

export const isUnusualPhone = d =>
  !!d && d.startsWith('62') && (d.length < 12 || d.length > 14 || d[2] !== '8');

export const formatPhone = d =>
  !d
    ? 'No number'
    : d.startsWith('62')
      ? '+62 ' + d.slice(2).replace(/(\d{3})(\d{3,4})(\d+)/, '$1-$2-$3')
      : '+' + d;

export const niceName = n =>
  n && (n === n.toLowerCase() || n === n.toUpperCase())
    ? n.toLowerCase().replace(/(^|\s)\S/g, c => c.toUpperCase())
    : n;

export const clone = o => JSON.parse(JSON.stringify(o));

export const wait = ms => new Promise(r => setTimeout(r, ms));

export const safeLink = u => (/^https:\/\/\S+$/.test(u || '') ? u : '');
