import { callFunction } from '../api/supabase.js';
import { reloadTable } from '../api/tables.js';
import { lineChart, tableHtml } from '../components/ui.js';
import { MONTHS } from '../core/constants.js';
import { errorMessage, saveRecord, withoutId } from '../core/database.js';
import { termName } from '../core/dates.js';
import { closeDialog, dialogHeader, showDialog } from '../core/dialog.js';
import { $, escapeHtml, isEdited } from '../core/dom.js';
import { formatNumber } from '../core/format.js';
import { state } from '../core/state.js';
import { toast } from '../core/toast.js';

export function drawSocial() {
  const d = state.socialByTerm.get(state.term);
  const m = d?.m || {};
  const g = (i, k) => +m[i + 1]?.[k] || 0;
  const has = MONTHS.map((_, i) => i).filter(i => g(i, 'reach') || g(i, 'fol'));
  const last = has.at(-1) ?? -1;
  const A = k => MONTHS.map((_, i) => g(i, k));
  const ed = state.level > 1;
  const ff = has.filter(i => g(i, 'fol'));
  const gain = ff.length > 1 ? g(ff.at(-1), 'fol') - g(ff[0], 'fol') : 0;
  const ers = has.filter(i => g(i, 'er'));
  const bars = (t, a, c) =>
    a?.length
      ? `<div style="--c:${c}"><h3>${t}</h3>${a.map(([k, v]) => `<div class="ln"><div><span>${escapeHtml(k)}</span><b>${v ? Math.round(v * 1000) / 10 + '%' : ''}</b></div>${v ? `<i style="width:${v * 100}%"></i>` : ''}</div>`).join('')}</div>`
      : '';
  const tb = tableHtml(
    [['Month'], ['Reach', 1], ['Followers', 1], ['Average weekly engagement', 1], ['Posts', 1]],
    MONTHS.map((k, i) => [
      ed ? `<button class="lk" data-a="smonth" data-m="${i + 1}">${k}</button>` : k,
      formatNumber(g(i, 'reach')),
      g(i, 'fol') ? formatNumber(g(i, 'fol')) : '-',
      g(i, 'er') ? (g(i, 'er') * 100).toFixed(1) + '%' : '-',
      formatNumber(g(i, 'posts')),
    ]),
  );
  $('soc').innerHTML =
    instagramCard() +
    (last < 0
      ? `<div class="pn empty"><h2>No Instagram numbers for term ${termName(state.term)}</h2><p>Import the LC Social Media Performance Tracker, or open a month below and type the numbers.</p><div class="row"><button class="b p" data-a="xls">Import Excel</button></div></div><div class="pn">${tb}</div>`
      : `<div class="kp"><div><b data-n="${A('reach').reduce((x, y) => x + y, 0)}">${formatNumber(A('reach').reduce((x, y) => x + y, 0))}</b>Reach, all months added up</div><div><b data-n="${ff.length ? g(ff.at(-1), 'fol') : 0}">${ff.length ? formatNumber(g(ff.at(-1), 'fol')) : '-'}</b>Followers</div><div><b>${gain > 0 ? '+' : ''}${formatNumber(gain)}</b>Since ${ff.length ? MONTHS[ff[0]] : 'the start'}</div><div><b>${ers.length ? ((ers.reduce((x, i) => x + g(i, 'er'), 0) / ers.length) * 100).toFixed(1) + '%' : '-'}</b>Average weekly engagement</div></div>
 <div class="half" style="grid-template-columns:repeat(auto-fit,minmax(min(380px,100%),1fr))"><div class="pn"><h2>Reach per month</h2>${lineChart(A('reach'), null, last, [], 'Reach')}</div><div class="pn"><h2>Followers at month end</h2>${lineChart(A('fol'), null, last, [], 'Followers')}</div></div>
 ${
   d.city || d.gender || d.age
     ? `<div class="pn"><h2>Audience</h2><div class="ins" style="margin-top:14px">${bars('Age', d.age, '#0cb9c1')}${bars('Gender', d.gender, '#7552cc')}${bars(
         'Top cities',
         (d.city || []).map(c => [c, 0]),
         '#037ef3',
       )}</div></div>`
     : ''
 }
 ${
   d.goals?.length
     ? `<div class="pn"><h2>Goals</h2>${tableHtml(
         [['Goal'], ['Measured by'], ['Monthly goal', 1]],
         d.goals.map(x => x.slice(0, 3).map(escapeHtml)),
       )}</div>`
     : ''
 }<div class="pn"><h2>Monthly numbers</h2>${tb}</div>`);
}

export const instagramCard = () => {
  const s = state.instagramStatus;
  return `<div class="pn"><div class="row sp"><div class="who"><span class="igi"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="5"/><circle cx="12" cy="12" r="3.600"/></svg></span><div><b>${s?.connected ? '@aiesecbinus is connected' : 'Instagram is not connected'}</b><div class="${s && !s.ok ? 'warn' : 'mut'}">${s?.connected ? (s.ok ? (s.at ? 'Updated ' + new Date(s.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + '. Updates every morning.' : 'Ready for the first update.') : '') + ' ' + escapeHtml(s.msg) : 'Connect it once and posts and monthly numbers fill in by themselves.'}</div></div></div><div class="row">${s?.connected ? '<button class="b p" data-a="igsync">Update now</button>' : ''}<button class="b" data-a="igopen">${s?.connected ? 'Replace token' : 'Connect Instagram'}</button></div></div></div>`;
};

export function openInstagramDialog() {
  state.dialog = { k: 'ig' };
  showDialog(
    dialogHeader('Connect Instagram') +
      `<ol style="margin:0;padding-left:20px;display:grid;gap:6px"><li>In your Meta app, open <b>Instagram API, Generate access tokens</b>.</li><li>Click <b>Generate token</b> next to aiesecbinus and sign in.</li><li>Copy the token and paste it here.</li></ol><p class="mut">The token goes straight to the server. Nobody can read it back, including you. Do not send it in chat.</p><form id="igf" class="d" style="padding:0"><label class="f">Access token<input id="ig-t" type="password" autocomplete="off" spellcheck="false" required></label><p id="ig-m" class="warn" role="alert"></p><button class="b p">Connect</button></form>`,
  );
}

export async function submitInstagramToken(e) {
  e.preventDefault();
  const b = $('igf').querySelector('button');
  const i = $('ig-t');
  b.disabled = true;
  b.textContent = 'Checking';
  $('ig-m').textContent = '';
  try {
    await callFunction('instagram', { action: 'connect', token: i.value.trim() });
    i.value = '';
    closeDialog();
    await reloadTable('config');
    toast('Instagram is connected. Loading this term, up to 2 minutes.');
    syncInstagram(true);
  } catch (x) {
    i.value = '';
    b.disabled = false;
    b.textContent = 'Connect';
    $('ig-m').textContent = x.message;
  }
}

export async function syncInstagram(full) {
  try {
    const r = await callFunction('instagram', { action: 'sync', full });
    await Promise.all([reloadTable('content'), reloadTable('config')]);
    toast(`${r.posts} posts updated from Instagram`);
  } catch (x) {
    toast(x.message);
    reloadTable('config');
  }
}

export function openSocialMonth(m) {
  const v = state.socialByTerm.get(state.term)?.m?.[m] || {};
  state.dialog = { k: 'smonth', m, term: state.term };
  showDialog(
    dialogHeader('Instagram, ' + MONTHS[m - 1]) +
      `<form id="sf" class="d" style="padding:0"><div class="two">${[
        ['reach', 'Reach'],
        ['fol', 'Followers at month end'],
        ['posts', 'Posts'],
      ]
        .map(
          ([k, t]) =>
            `<label class="f">${t}<input id="z-${k}" type="number" min="0" value="${+v[k] || 0}"></label>`,
        )
        .join(
          '',
        )}<label class="f">Average weekly engagement, %<input id="z-er" type="number" min="0" step="0.1" value="${Math.round((+v.er || 0) * 1000) / 10}"></label></div><button class="b p">Save</button></form>`,
  );
}

export async function submitSocialMonth(e) {
  e.preventDefault();
  const { m, term: t } = state.dialog;
  const o = state.socialByTerm.get(t) ? withoutId(state.socialByTerm.get(t)) : { term: t, m: {} };
  const n = k => Math.max(0, +$('z-' + k).value || 0);
  const x = { ...o.m?.[m] };
  for (const k of ['reach', 'fol', 'posts', 'er']) {
    if (isEdited('z-' + k)) x[k] = k === 'er' ? n(k) / 100 : n(k);
  }
  o.m = { ...o.m, [m]: x };
  try {
    await saveRecord('config/social-' + t, o);
    closeDialog();
    toast('Numbers saved');
  } catch (x) {
    toast(errorMessage(x));
  }
}
