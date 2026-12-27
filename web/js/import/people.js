import { STATUS_RANK } from '../core/constants.js';
import { newId, saveRecord, withoutId } from '../core/database.js';
import { isValidPhone, niceName, normalizePhone, safeLink } from '../core/format.js';
import { state } from '../core/state.js';
import { STATUS_WORDS, excelDate, parseDate, parseStatus } from './values.js';
import { addHistory, blankLead, findDuplicate } from '../leads/model.js';
import { generalProduct } from '../products/model.js';

export function splitCells(t) {
  const first = t.split('\n')[0];
  const sep = first.includes('\t') ? '\t' : first.split(';').length > first.split(',').length ? ';' : ',';
  const out = [];
  let r = [];
  let c = '';
  let q = false;
  for (let i = 0; i < t.length; i++) {
    const h = t[i];
    if (q) {
      if (h === '"') {
        if (t[i + 1] === '"') {
          c += '"';
          i++;
        } else q = false;
      } else c += h;
    } else if (h === '"' && !c) q = true;
    else if (h === sep) {
      r.push(c.trim());
      c = '';
    } else if (h === '\n') {
      r.push(c.trim());
      out.push(r);
      r = [];
      c = '';
    } else if (h !== '\r') c += h;
  }
  r.push(c.trim());
  out.push(r);
  return out.filter(x => x.some(Boolean));
}

// table with a header row (name + phone columns): used for pasted tables and Excel tabs
export const HEADER_PATTERNS = [
  ['name', /(participant|ep|full) ?name|^name$|^nama/i],
  ['phone', /phone|whatsapp|^wa$|nomor/i],
  ['link', /expa/i],
  ['reg', /su date|timestamp|sign.?up date|^date$/i],
  ['campus2', /not on the list/i],
  ['campus', /university|current education\?|^campus|universitas/i],
  ['major', /major|jurusan/i],
  ['batch', /batch|education level/i],
  ['email', /e-?mail ad|^e-?mail$/i],
  ['src', /source|did you know|sumber/i],
  ['applied', /applied date/i],
  ['st', /current status|^status/i],
  ['concern2', /others? concern/i],
  ['concern', /concern/i],
  ['interest', /^interest/i],
  ['nurture', /nurtur/i],
  ['optin', /receive further/i],
];

export function findHeader(rows) {
  for (let i = 0; i < Math.min(14, rows.length); i++) {
    const m = {};
    (rows[i] || []).forEach((c, j) => {
      c = String(c ?? '').trim();
      if (!c) return;
      for (const [k, re] of HEADER_PATTERNS) {
        if (re.test(c)) {
          if (m[k] === undefined) m[k] = j;
          break;
        }
      }
    });
    if (m.name !== undefined && (m.phone !== undefined || m.link !== undefined)) return [i, m];
  }
  return null;
}

export function readPeople(rows, ps) {
  const h = findHeader(rows);
  if (!h) return [];
  const [i, m] = h;
  const out = [];
  for (const r of rows.slice(i + 1)) {
    const g = k => {
      const v = m[k] === undefined ? '' : r[m[k]];
      return v == null ? '' : String(v).trim() === '-' ? '' : v;
    };
    const s = k => String(g(k)).trim().slice(0, 200);
    const name = s('name');
    if (!name || !/\p{L}/u.test(name)) continue;
    const pv = g('phone');
    const ph = normalizePhone(typeof pv === 'number' ? String(Math.round(pv)) : pv);
    const o = {
      name,
      phone: isValidPhone(ph) ? ph : '',
      link: safeLink(s('link')),
      reg: excelDate(g('reg')),
      major: s('major'),
      src: s('src'),
      ps: [...ps],
    };
    let c = s('campus');
    if (/^others?\b/i.test(c)) c = s('campus2') || '';
    o.campus = /^binus univ|^bina nusantara univ|^universitas bina nusantara$/i.test(c)
      ? 'BINUS University'
      : c;
    const b = s('batch');
    o.batch = (b.match(/\((\d{4})\)/) || b.match(/^(\d{4})/) || [, /others/i.test(b) ? '' : b])[1];
    const e = s('email').toLowerCase();
    o.email = /^[^\s@]+@[^\s@]+\.\S+$/.test(e) && !/^p_[0-9a-f]{20}/.test(e) ? e : '';
    o.concern = parseStatus(s('concern'));
    o.concern2 = parseStatus(s('concern2'));
    o.interest = s('interest');
    const n = s('nurture');
    o.nurture = /not now/i.test(n) ? 'Later' : /^yes/i.test(n) ? 'Yes' : /^no/i.test(n) ? 'No' : '';
    o.dnc = /^(no|tidak)/i.test(s('optin'));
    o.st0 = excelDate(g('applied')) ? 'gabung' : STATUS_WORDS[s('st').toLowerCase()] || 'baru';
    out.push(o);
  }
  return out;
}

export function classifyPeople(a) {
  const seen = new Set();
  for (const o of a) {
    const k = o.phone || o.link || o.email;
    o.st = !k || !o.name ? 'skip' : seen.has(k) ? 'dobel' : findDuplicate(o.phone, null, o) ? 'ada' : 'baru';
    seen.add(k);
  }
  return a;
}

export function parsePaste(t) {
  const rs = splitCells(t);
  if (findHeader(rs)) return classifyPeople(readPeople(rs, []));
  return classifyPeople(
    rs.map(r => {
      const o = { name: '', phone: '', reg: '', email: '', ps: [] };
      for (const c of r) {
        if (!c || /^(true|false)$/i.test(c)) continue;
        const dt = parseDate(c);
        if (dt) {
          o.reg = o.reg || dt;
          continue;
        }
        if (/^\S+@\S+\.\S+$/.test(c)) {
          o.email = o.email || c.toLowerCase();
          continue;
        }
        if (/^[+\d\s().'-]+$/.test(c)) {
          const d = normalizePhone(c);
          if (!o.phone && isValidPhone(d)) o.phone = d;
          continue;
        }
        const pr = state.products.find(p => !p.general && p.name.toLowerCase() === c.toLowerCase());
        if (pr) {
          o.ps.push(pr.id);
          continue;
        }
        if (!o.name && /\p{L}/u.test(c) && !/^chat \d/i.test(c) && c.length <= 120) o.name = c;
      }
      if (!o.phone) o.name = '';
      return o;
    }),
  );
}

// one person: create, or merge without overwriting what the team typed
export const knownLeads = new Map();

export async function upsertLead(o, note) {
  const f = {};
  for (const k of [
    'campus',
    'major',
    'batch',
    'src',
    'email',
    'link',
    'reg',
    'concern',
    'concern2',
    'interest',
    'nurture',
  ]) {
    if (o[k]) f[k] = o[k];
  }
  const s = o.st0 || 'baru';
  const g = generalProduct();
  const hit = findDuplicate(o.phone, null, o);
  const k0 = o.phone || o.link || o.email;
  const old = hit ? knownLeads.get(hit.id) || hit : knownLeads.get(k0);
  const at = new Date().toISOString();
  if (old) {
    const b = withoutId(old);
    let ch = false;
    for (const k in f) {
      if (!b[k]) {
        b[k] = f[k];
        ch = true;
      }
    }
    if (o.phone && !b.phone) {
      b.phone = o.phone;
      ch = true;
    }
    if (o.dnc && !b.dnc) {
      b.dnc = true;
      ch = true;
    }
    for (const p of o.ps) {
      const d = b.deals[p];
      if (!d) {
        b.deals[p] = { s, by: '', at: '' };
        ch = true;
      } else if ((STATUS_RANK[s] || 0) > (STATUS_RANK[d.s] || 0)) {
        d.s = s;
        ch = true;
      }
    }
    if (o.ps.length && g && b.deals[g.id]) {
      delete b.deals[g.id];
      ch = true;
    }
    if (!ch) return 'same';
    b.hist = addHistory(old, note);
    await saveRecord('leads/' + old.id, b);
    knownLeads.set(old.id, { ...b, id: old.id });
    knownLeads.set(k0, { ...b, id: old.id });
    return 'merged';
  }
  const id = newId();
  const dl = Object.fromEntries((o.ps.length ? o.ps : g ? [g.id] : []).map(p => [p, { s, by: '', at: '' }]));
  const b = {
    ...blankLead(),
    ...f,
    name: niceName(o.name),
    phone: o.phone || '',
    dnc: !!o.dnc,
    deals: dl,
    at,
    addedBy: state.myName,
    hist: [{ t: note, by: state.myName, at }],
  };
  await saveRecord('leads/' + id, b);
  for (const k of [o.phone, o.link, o.email]) if (k) knownLeads.set(k, { ...b, id });
  return 'new';
}
