import { tableHtml } from '../components/ui.js';
import { MONTHS } from '../core/constants.js';
import { errorMessage, saveRecord } from '../core/database.js';
import { termName } from '../core/dates.js';
import { closeDialog, dialogHeader, showDialog } from '../core/dialog.js';
import { $, isEdited } from '../core/dom.js';
import { formatNumber, percent } from '../core/format.js';
import { managesProduct } from '../core/permissions.js';
import { state } from '../core/state.js';
import { toast } from '../core/toast.js';
import { getProduct } from '../products/model.js';

export const weeksOf = (t, p) => state.targets.get(t + '-' + p)?.w || {};

export const sumWeeks = (w, i, m) =>
  Object.entries(w).reduce((a, [k, v]) => a + (m === undefined || k.split('-')[0] == m ? +v[i] || 0 : 0), 0);

export function drawTargets() {
  const p = $('tp').value;
  if (!p) return;
  const ed = state.level > 1 && managesProduct(p);
  const w = weeksOf(state.term, p);
  const row = (n, m) => {
    const t = sumWeeks(w, 0, m);
    const a = sumWeeks(w, 1, m);
    const c = sumWeeks(w, 2, m);
    return [n, formatNumber(t), formatNumber(a), percent(a, t), formatNumber(c), percent(c, a)];
  };
  $('tgt').innerHTML = tableHtml(
    [['Month'], ['Target', 1], ['Sign-ups', 1], ['Achieved', 1], ['Converted', 1], ['Conversion', 1]],
    [
      row(`<b>Term ${termName(state.term)}</b>`),
      ...MONTHS.map((m, i) =>
        row(ed ? `<button class="lk" data-a="month" data-m="${i + 1}">${m}</button>` : m, i + 1),
      ),
    ],
  );
}

export function openMonth(m) {
  const p = $('tp').value;
  if (!managesProduct(p)) return;
  const w = weeksOf(state.term, p);
  state.dialog = { k: 'month', m, p, term: state.term };
  showDialog(
    dialogHeader(`${getProduct(p).name}, ${MONTHS[m - 1]}`) +
      `<form id="gf" class="d" style="padding:0">${[1, 2, 3, 4]
        .map(i => {
          const v = w[m + '-' + i] || [0, 0, 0];
          return `<div><b>Week ${i}</b><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px">${['Target', 'Sign-ups', 'Converted'].map((t, j) => `<label class="f">${t}<input id="g-${i}-${j}" type="number" min="0" inputmode="numeric" value="${+v[j] || 0}"></label>`).join('')}</div></div>`;
        })
        .join('')}<button class="b p">Save</button></form>`,
  );
}

export async function submitMonth(e) {
  e.preventDefault();
  const { m, p, term: t } = state.dialog;
  const o = state.targets.get(t + '-' + p);
  const w = { ...(o?.w || {}) };
  for (const i of [1, 2, 3, 4]) {
    w[m + '-' + i] = [0, 1, 2].map(j =>
      isEdited(`g-${i}-${j}`)
        ? Math.max(0, Math.round(+$(`g-${i}-${j}`).value || 0))
        : +w[m + '-' + i]?.[j] || 0,
    );
  }
  try {
    await saveRecord('targets/' + t + '-' + p, { term: t, p, w });
    closeDialog();
    toast('Numbers saved');
  } catch (x) {
    toast(errorMessage(x));
  }
}
