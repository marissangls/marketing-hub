import { showMoreButton } from '../components/ui.js';
import { STATUS_RANK } from '../core/constants.js';
import { $ } from '../core/dom.js';
import { formatNumber } from '../core/format.js';
import { state } from '../core/state.js';
import { dealsOf } from '../leads/model.js';
import { LEAD_HEADER, leadRow } from '../leads/row.js';
import { getProduct } from '../products/model.js';

export function drawCrossSell() {
  const t = $('xt').value;
  const f = $('xf').value;
  const s = $('xs').value;
  if (!t) {
    $('xlist').innerHTML = '<p>Add a product in Setup first.</p>';
    return;
  }
  const best = l => Math.max(0, ...dealsOf(l).map(e => (e[1].s === 'tidak' ? 0 : STATUS_RANK[e[1].s] || 0)));
  const a = [...state.leads.values()]
    .filter(
      l =>
        !l.dnc &&
        l.phone &&
        l.nurture !== 'No' &&
        !l.deals?.[t] &&
        (f ? l.deals?.[f] && (!s || l.deals[f].s === s) : !s || dealsOf(l).some(e => e[1].s === s)),
    )
    .sort(
      (a, b) =>
        (b.nurture === 'Yes') - (a.nurture === 'Yes') || best(b) - best(a) || a.name.localeCompare(b.name),
    );
  $('xcnt').textContent = `${formatNumber(a.length)} leads can be offered ${getProduct(t).name}`;
  $('xlist').innerHTML = a.length
    ? LEAD_HEADER +
      a
        .slice(0, state.crossSellLimit)
        .map(l => leadRow(l, t))
        .join('') +
      showMoreButton(a.length, state.crossSellLimit, 'xmore')
    : '<div class="empty"><h3>No one fits yet</h3><p>Pick another product or source.</p></div>';
}
