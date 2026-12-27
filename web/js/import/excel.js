import { scheduleDraw } from '../app-shell.js';
import { ACTIVITY_STATUSES, MONTHS } from '../core/constants.js';
import { errorMessage, saveRecord } from '../core/database.js';
import { termOf } from '../core/dates.js';
import { closeDialog, dialogHeader, showDialog } from '../core/dialog.js';
import { $, escapeHtml, optionsHtml } from '../core/dom.js';
import { formatNumber, wait } from '../core/format.js';
import { state } from '../core/state.js';
import { toast } from '../core/toast.js';
import { findHeader, knownLeads, readPeople, upsertLead } from './people.js';
import { cleanText, excelDate, hashText, parseProduct, toNumber } from './values.js';
import { getProduct, sellableProducts } from '../products/model.js';

export function readSocial(R) {
  const o = { m: {} };
  const MF = [
    'february',
    'march',
    'april',
    'may',
    'june',
    'july',
    'august',
    'september',
    'october',
    'november',
    'december',
    'january',
  ];
  const pf = v => (typeof v === 'number' ? v : 0);
  let m = 0;
  for (let i = 0; i < R.length; i++) {
    const r = R[i] || [];
    const l = String(r[1] ?? '')
      .trim()
      .toLowerCase();
    const q = String(r[6] ?? '').trim();
    const k = MONTHS.findIndex(x => x === q);
    if (i < 21 && k >= 0 && pf(r[8])) (o.m[k + 1] ??= {}).reach = r[8];
    if (i > 19 && l) {
      const x = MF.indexOf(l);
      if (x >= 0) m = x + 1;
      else if (r[1] !== 'Metrics Performance' && typeof r[1] === 'number') m = 12;
    }
    if (!m) continue;
    const h = String(r[2] ?? '').trim();
    const w = [4, 5, 6, 7].map(j => pf(r[j]));
    const d = () => (o.m[m] ??= {});
    if (h === 'Follower') {
      const z = w.filter(Boolean).at(-1);
      if (z) d().fol = z;
    } else if (/^engagement rate/i.test(h)) {
      const z = w.filter(Boolean);
      if (z.length) d().er = Math.round((z.reduce((a, b) => a + b, 0) / z.length) * 1e4) / 1e4;
    } else if (h === 'Content Count' || (!h && r[3] === 'Reels')) {
      const z = w.reduce((a, b) => a + b, 0);
      if (z) d().posts = (d().posts || 0) + z;
    }
  }
  for (let i = 0; i < 20; i++) {
    const r = R[i] || [];
    if ([1, 2, 3].includes(r[3]) && typeof r[4] === 'string') (o.city ??= []).push(cleanText(r[4]));
    if (/^(fe)?male$/i.test(r[3] || '') && pf(r[4])) (o.gender ??= []).push([r[3], r[4]]);
    if (/^(\d\d-\d\d|>\d\d)$/.test(r[3] || '') && pf(r[4])) (o.age ??= []).push([r[3], r[4]]);
    if (/^#\d$/.test(r[18] || '') && r[19]) {
      (o.goals ??= []).push([
        cleanText(r[19]),
        cleanText(r[20]),
        typeof r[21] === 'number' && r[21] < 1 ? Math.round(r[21] * 1000) / 10 + '%' : cleanText(r[21]),
      ]);
    }
  }
  return Object.keys(o.m).length ? o : null;
}

export let workbook = null;

export const loadExcelLibrary = () =>
  window.XLSX
    ? Promise.resolve()
    : new Promise((r, j) => {
        const s = document.createElement('script');
        s.src = 'vendor/xlsx.full.min.js';
        s.onload = r;
        s.onerror = j;
        document.head.append(s);
      });

export function readTargets(tv, cr) {
  const O = {};
  for (const [rows, two] of [
    [tv, 1],
    [cr, 0],
  ]) {
    if (!rows) continue;
    (rows[4] || []).forEach((v, c) => {
      const p = parseProduct(v);
      if (!p) return;
      let m = 0;
      for (const r of rows.slice(9)) {
        const l = String(r?.[c] ?? '').trim();
        const i = MONTHS.findIndex(x => x.toUpperCase() === l);
        if (i >= 0) m = i + 1;
        else if (m && /^W[1-4]$/.test(l)) {
          const x = ((O[p] ??= {})[m + '-' + l[1]] ??= [0, 0, 0]);
          if (two) {
            x[0] = toNumber(r[c + 1]);
            x[1] = toNumber(r[c + 2]);
          } else x[2] = toNumber(r[c + 2]);
        }
      }
    });
  }
  for (const p in O) for (const k in O[p]) if (!O[p][k].some(Boolean)) delete O[p][k];
  return O;
}

export function readWorkbook(wb, f) {
  const S = n => {
    const w = wb.Sheets[n];
    if (!w?.['!ref']) return null;
    const g = XLSX.utils.decode_range(w['!ref']);
    g.s = { r: 0, c: 0 };
    return XLSX.utils.sheet_to_json(w, { header: 1, raw: true, defval: null, blankrows: true, range: g });
  };
  const by = re => wb.SheetNames.find(n => re.test(n));
  const out = { people: [], targets: {}, content: [], acts: [], skip: [] };
  for (const n of wb.SheetNames) {
    const m = n.match(/^6\.\d\s+(\w+)/);
    if (m && parseProduct(m[1])) {
      const a = readPeople(S(n), [parseProduct(m[1])]);
      if (a.length) out.people.push({ n: getProduct(parseProduct(m[1])).name, a });
    }
  }
  const tv = by(/^2\.1/);
  const cr = by(/^2\.2/);
  if (tv) out.targets = readTargets(S(tv), cr ? S(cr) : null);
  const cn = by(/content/i);
  let ld = '';
  if (cn) {
    for (const r of S(cn).slice(6)) {
      const t = cleanText(r?.[5]);
      const d = excelDate(r?.[1]) || ld;
      ld = d;
      if (!t || !d) continue;
      const p = parseProduct(r[2]);
      out.content.push({
        title: t,
        date: d,
        p,
        tag: p ? '' : cleanText(r[2]),
        channel: cleanText(r[3]),
        note: cleanText(r[6]),
        views: toNumber(r[7]),
        likes: toNumber(r[8]),
        comments: toNumber(r[9]),
        shares: toNumber(r[10]),
      });
    }
  }
  if (cn) {
    for (const r of S(cn).slice(0, 8)) {
      for (let j = 0; j < (r || []).length; j++) {
        if (/total followers/i.test(r[j] || '')) {
          out.fol = r
            .slice(j + 1)
            .map(Number)
            .find(v => v > 0);
        }
      }
    }
  }
  for (const n of wb.SheetNames.filter(n => /^5\.\d/.test(n))) {
    let p = '';
    let tg = '';
    let i = 0;
    for (const r of S(n)) {
      if (/^product/i.test(r?.[1] || '')) {
        tg = cleanText(r[2]);
        p = parseProduct(tg.replace(/^LTC:.*/, 'Lead the Change'));
        i = 0;
        continue;
      }
      if (
        /^ogte$/i.test(tg) ||
        !r?.[1] ||
        !r[2] ||
        !r[3] ||
        /^strategy/i.test(r[1]) ||
        !ACTIVITY_STATUSES.some(s => s.toLowerCase() === String(r[2]).toLowerCase())
      ) {
        continue;
      }
      i++;
      const st = ACTIVITY_STATUSES.find(s => s.toLowerCase() === String(r[2]).toLowerCase());
      if (
        /^mmr$/i.test(String(r[1]).trim()) ||
        !/physical/i.test(r[3] + ' ' + r[1]) ||
        /digital/i.test(r[3])
      ) {
        continue;
      }
      out.acts.push({
        title: cleanText(r[1]),
        p,
        tag: p ? '' : tg,
        type: /class/i.test(r[1])
          ? 'Class visit'
          : /gu?eril/i.test(r[1])
            ? 'Guerilla'
            : /booth/i.test(r[1])
              ? 'Booth'
              : 'Other',
        status: st,
        date: '',
        place: /summer/i.test(n) ? 'Summer campaign' : /winter/i.test(n) ? 'Winter campaign' : '',
        t1: toNumber(r[4]),
        a1: toNumber(r[5]),
        res: cleanText(r[6]),
        t2: toNumber(r[7]),
        a2: toNumber(r[8]),
        note: cleanText(r[10]),
        k: n + tg + i,
      });
    }
  }
  const sn = by(/^aiesec in binus$/i);
  if (sn) {
    out.social = readSocial(S(sn));
    out.skip = workbookPeople.filter(n => n !== sn);
  }
  if (!sn && !out.people.length && !tv) {
    const bn = wb.SheetNames.find(n => /^binus$/i.test(n.trim()));
    const ns = bn ? [bn] : wb.SheetNames;
    for (const n of ns) {
      const R = S(n);
      if (!R) continue;
      const h = findHeader(R || []);
      if (!h) continue;
      const t = f + ' ' + (R[h[0]] || []).join(' ');
      const g = /future leaders|\bafl/i.test(t)
        ? 'afl'
        : /local volunteer|\blv\b/i.test(t)
          ? 'lv'
          : /membership|join aiesec|\bja\b/i.test(t)
            ? 'ja'
            : '';
      out.people.push({ n, a: readPeople(R, []), ask: g || sellableProducts()[0]?.id });
    }
    if (bn) out.skip = workbookPeople.filter(n => n !== bn);
  }
  return out;
}

export let workbookPeople = [];

export function openExcelImport() {
  state.dialog = { k: 'xls' };
  workbook = null;
  showDialog(
    dialogHeader('Import Excel') +
      `<p>Choose the Marketing Coordination Tools workbook, the LC Social Media Performance Tracker, or a registration sheet for AFL, LV or JA. From a national file, only the BINUS tab is read.</p><input id="x-f" type="file" accept=".xlsx,.xls,.csv" aria-label="Excel file"><p id="x-m" class="mut" aria-live="polite"></p><div id="x-v" class="d" style="padding:0"></div>`,
  );
}

export async function readExcelFile(f) {
  const say = t => {
    if ($('x-m')) $('x-m').textContent = t;
  };
  if (!f) return;
  $('x-v').innerHTML = '';
  say('Reading the file. Large workbooks can take up to a minute.');
  try {
    await wait(60);
    await loadExcelLibrary();
    const buf = await f.arrayBuffer();
    const all = XLSX.read(buf, { bookSheets: true }).SheetNames;
    workbookPeople = all;
    const mk = all.some(n => /^(2\.1|6\.\d)/.test(n));
    const bn = all.find(n => /^(aiesec in )?binus$/i.test(n.trim()));
    const want = mk
      ? all.filter(n => /^(2\.[12]|5\.\d|6\.\d)/.test(n) || /content/i.test(n))
      : bn
        ? [bn]
        : all;
    await wait(30);
    const wb = XLSX.read(buf, { sheets: want, cellHTML: false, cellFormula: false, cellText: false });
    wb.SheetNames = want;
    workbook = readWorkbook(wb, f.name);
  } catch (e) {
    console.error(e);
    say('This file could not be read. Save it as .xlsx and try again.');
    return;
  }
  if (!$('x-v')) return;
  const o = workbook;
  const np = o.people.reduce((s, x) => s + x.a.length, 0);
  const nt = Object.keys(o.targets).length;
  if (!np && !nt && !o.content.length && !o.acts.length && !o.social) {
    say(
      'No leads or marketing tables were found. A leads tab needs a header row with a name and a phone column.',
    );
    return;
  }
  say('');
  const live = [...state.content.values()].some(c => c.ig);
  const ck = (i, t) =>
    `<label class="row" style="min-height:44px"><input type="checkbox" id="${i}"${i === 'x-c' && live ? '' : ' checked'}><span>${t}</span></label>`;
  const off = o.content.filter(c => termOf(c.date) !== state.term).length;
  $('x-v').innerHTML = `<div>${o.people
    .map(
      (g, i) =>
        ck('x-p' + i, `<b>${formatNumber(g.a.length)} leads</b> from ${escapeHtml(g.n)}`) +
        (g.ask
          ? `<label class="f" style="margin-bottom:8px">Product for ${escapeHtml(g.n)}<select id="x-a${i}">${optionsHtml(
              sellableProducts().map(p => [p.id, p.name]),
              g.ask,
            )}</select></label>`
          : ''),
    )
    .join(
      '',
    )}${nt ? ck('x-t', `<b>Weekly numbers</b> for ${nt} products`) : ''}${o.content.length ? ck('x-c', `<b>${o.content.length} posts</b> from the content log${live ? ' (off, because posts already come from Instagram)' : ''}`) : ''}${o.social ? ck('x-o', `<b>Instagram numbers</b> for ${Object.keys(o.social.m).length} months, plus audience and goals`) : ''}${o.acts.length ? ck('x-s', `<b>${o.acts.length} physical activities</b>`) : ''}</div>${
    nt || o.content.length || o.acts.length || o.social
      ? `<label class="f">Save numbers, content and activities under<select id="x-y">${optionsHtml(
          [...$('term').options].map(q => [q.value, q.text]),
          state.term,
        )}</select></label>`
      : ''
  }${off ? ck('x-d', `${off} posts have a year outside this term. Keep the day and month, and move the year to fit the term.`) : ''}${o.skip.length ? `<p class="mut">${o.skip.length} other tabs, including other local committees, were not read.</p>` : ''}<p class="mut">Importing the same file again updates what is here and does not create duplicates. Weekly numbers are replaced by the ones in the file.</p><button class="b p" data-a="doxls" id="x-go">Start import</button>`;
}

export async function runExcelImport() {
  if (state.busy || !workbook) return;
  if (!state.leadsReady || !state.productsReady) return toast('Still loading, please wait a moment.');
  const on = i => $(i)?.checked;
  const ty = $('x-y')?.value || state.term;
  const sh = on('x-d');
  const jobs = [];
  const o = workbook;
  let n = 0;
  let a = 0;
  let m = 0;
  knownLeads.clear();
  o.people.forEach((g, i) => {
    if (on('x-p' + i)) {
      const ps = g.ask ? [$('x-a' + i).value] : null;
      for (const x of g.a) {
        if (x.phone || x.link || x.email) {
          jobs.push(async () => {
            const r = await upsertLead(ps ? { ...x, ps } : x, 'Imported from Excel');
            if (r === 'new') a++;
            else if (r === 'merged') m++;
            return r !== 'same';
          });
        }
      }
    }
  });
  if (on('x-t')) {
    for (const p in o.targets) {
      jobs.push(() => saveRecord('targets/' + ty + '-' + p, { term: ty, p, w: o.targets[p] }));
    }
  }
  if (on('x-o')) jobs.push(() => saveRecord('config/social-' + ty, { term: ty, ...o.social }));
  if (on('x-c')) {
    for (const c of o.content) {
      const d = sh ? +ty + (+c.date.slice(5, 7) < 2 ? 1 : 0) + c.date.slice(4) : c.date;
      jobs.push(() =>
        saveRecord('content/c' + hashText(ty + c.title + c.date), {
          ...c,
          date: d,
          term: sh ? ty : termOf(d),
        }),
      );
    }
    if (o.fol) jobs.push(() => saveRecord('config/main', { followers: o.fol }));
  }
  if (on('x-s')) {
    for (const { k, ...x } of o.acts) {
      jobs.push(() => saveRecord('activities/a' + hashText(ty + k), { ...x, term: ty }));
    }
  }
  state.busy = true;
  $('x-go').disabled = true;
  try {
    for (const j of jobs) {
      const w = await j();
      n++;
      if ($('x-go')) $('x-go').textContent = `Saving ${n} of ${jobs.length}`;
      if (w !== false) await wait(110);
    }
    state.term = ty;
    closeDialog();
    toast(`Import finished. ${a} new leads, ${m} updated.`);
    scheduleDraw();
  } catch (e) {
    toast(`Stopped at ${n} of ${jobs.length}. Run the import again to continue. ` + errorMessage(e));
    if ($('x-go')) {
      $('x-go').disabled = false;
      $('x-go').textContent = 'Start import';
    }
  } finally {
    state.busy = false;
  }
}
