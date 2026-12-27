import { tableHtml } from '../components/ui.js';
import { formatDate } from '../core/dates.js';
import { $, escapeHtml } from '../core/dom.js';
import { formatNumber, percent } from '../core/format.js';
import { state } from '../core/state.js';
import { productTag } from '../products/model.js';

export const isPhysicalActivity = c => !/^(Digital Marketing|MMR)$/.test(c.type);

export function drawActivities() {
  const f = $('ap').value;
  const s = $('as').value;
  const a = [...state.activities.values()]
    .filter(
      c =>
        isPhysicalActivity(c) &&
        c.term === state.term &&
        (!f || (c.p || c.tag) === f) &&
        (!s || c.status === s),
    )
    .sort((x, y) => (y.date || '').localeCompare(x.date || '') || x.title.localeCompare(y.title));
  const sm = k => a.reduce((t, c) => t + (+c[k] || 0), 0);
  $('ak').innerHTML = a.length
    ? `<div class="kp"><div><b>${formatNumber(a.length)}</b>Activities</div><div><b>${formatNumber(a.filter(c => c.status === 'Finished').length)}</b>Finished</div><div><b>${formatNumber(sm('a2'))}</b>Sign-ups</div><div><b>${sm('t2') ? percent(sm('a2'), sm('t2')) : '-'}</b>Of the sign-up target</div></div>`
    : '';
  $('actv').innerHTML = a.length
    ? tableHtml(
        [['Activity'], ['Product'], ['Type'], ['Date and place'], ['Status'], ['Days', 1], ['Sign-ups', 1]],
        a.map(c => [
          `<button class="lk" data-a="rec" data-c="activities" data-id="${escapeHtml(c.id)}">${escapeHtml(c.title)}</button>`,
          c.p ? productTag(c.p) : escapeHtml(c.tag || 'Other'),
          escapeHtml(c.type),
          [formatDate(c.date), escapeHtml(c.place)].filter(Boolean).join('<br>') || '-',
          escapeHtml(c.status),
          c.t1 || c.a1 ? `${formatNumber(c.a1)}/${formatNumber(c.t1)}` : '-',
          c.t2 || c.a2 ? `${formatNumber(c.a2)}/${formatNumber(c.t2)}` : '-',
        ]),
      )
    : `<div class="empty"><h3>No physical activity yet</h3><p>Add a booth or class visit, or import the workbook with your strategy sheets.</p></div>`;
}
