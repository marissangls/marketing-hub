import { showMoreButton } from '../components/ui.js';
import { $, escapeHtml } from '../core/dom.js';
import { formatNumber } from '../core/format.js';
import { state } from '../core/state.js';
import { dealsOf, isFollowUpDue, isInTerm, signedUpOn } from '../leads/model.js';
import { LEAD_HEADER, leadRow } from '../leads/row.js';
import { productColor } from '../products/model.js';

export function drawProductTiles() {
  const all = [...state.leads.values()].filter(l => isInTerm(l, $('fy').value));
  const t = (id, n, c, a) =>
    `<button class="tile" data-a="tile" data-id="${escapeHtml(id)}" aria-pressed="${state.productFilter === id}" style="--c:${c}">${id ? '<i></i>' : ''}${escapeHtml(n)} <span>${formatNumber(a.length)}</span></button>`;
  const sc = $('tiles').scrollLeft;
  $('tiles').innerHTML =
    t('', 'All leads', 'var(--brand)', all) +
    state.products
      .filter(p => (p.active !== false && !p.general) || all.some(l => l.deals?.[p.id]))
      .map(p =>
        t(
          p.id,
          p.name,
          productColor(p),
          all.filter(l => l.deals?.[p.id]),
        ),
      )
      .join('');
  $('tiles').scrollLeft = sc;
}

export function filteredLeads() {
  const q = $('q').value.trim().toLowerCase();
  const qd = q.replace(/\D/g, '').replace(/^0/, '');
  const s = $('fs').value;
  const p = $('fp').value;
  const y = $('fy').value;
  const o = $('so').value;
  return [...state.leads.values()]
    .filter(l => {
      if (!isInTerm(l, y) || (state.productFilter && !l.deals?.[state.productFilter])) return false;
      const ds = state.productFilter ? [l.deals[state.productFilter]] : dealsOf(l).map(e => e[1]);
      if (s === 'due') {
        if (!isFollowUpDue(l) || l.dnc) return false;
      } else if (s === 'dnc') {
        if (!l.dnc) return false;
      } else if (s && !ds.some(d => d.s === s)) return false;
      if (p && !ds.some(d => d.by === p)) return false;
      return (
        !q ||
        [l.name, l.campus, l.major, l.email, l.src, l.batch].join(' ').toLowerCase().includes(q) ||
        (qd.length > 2 && /^[\d\s+()-]+$/.test(q) && l.phone.includes(qd))
      );
    })
    .sort((a, b) =>
      o === 'name'
        ? a.name.localeCompare(b.name)
        : o === 'due'
          ? (a.next || '9999').localeCompare(b.next || '9999')
          : signedUpOn(b).localeCompare(signedUpOn(a)) || a.name.localeCompare(b.name),
    );
}

export function drawLeadList() {
  if (!state.leadsReady && !state.leads.size) return;
  const a = filteredLeads();
  $('clr').hidden = !(state.productFilter || ['q', 'fs', 'fp', 'fy'].some(i => $(i).value));
  $('cnt').textContent = state.leads.size
    ? `${formatNumber(a.length)} of ${formatNumber(state.leads.size)} leads`
    : '';
  $('list').innerHTML = !state.leads.size
    ? `<div class="empty"><h2>No leads yet</h2><p>Import your Excel workbook, or copy the name and number columns from Google Sheets and paste them here.</p><div class="row"><button class="b p" data-a="xls">Import Excel</button><button class="b" data-a="import">Paste from Sheets</button><button class="b" data-a="add">Add one lead</button></div></div>`
    : !a.length
      ? `<div class="empty"><h3>Nothing matches</h3><p>Try a different search or filter.</p><button class="b" data-a="reset">Clear filters</button></div>`
      : LEAD_HEADER +
        a
          .slice(0, state.leadLimit)
          .map(l => leadRow(l))
          .join('') +
        showMoreButton(a.length, state.leadLimit, 'more');
}
