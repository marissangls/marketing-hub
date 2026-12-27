import { ACTIVITY_STATUSES, ACTIVITY_TYPES } from '../core/constants.js';
import { errorMessage, newId, saveRecord, withoutId } from '../core/database.js';
import { termOf, today } from '../core/dates.js';
import { closeDialog, dialogHeader, showDialog } from '../core/dialog.js';
import { $, escapeHtml, isEdited, optionsHtml } from '../core/dom.js';
import { state } from '../core/state.js';
import { toast } from '../core/toast.js';

export const RECORD_FIELDS = {
  content: [
    ['title', 'Title', 'text', 1],
    ['p', 'Product', 'prod'],
    ['date', 'Date', 'date', 1],
    ['channel', 'Channel', 'text'],
    ['views', 'Views', 'number'],
    ['likes', 'Likes', 'number'],
    ['comments', 'Comments', 'number'],
    ['shares', 'Shares', 'number'],
    ['note', 'What could be better?', 'area'],
  ],
  activities: [
    ['title', 'Activity', 'text', 1],
    ['p', 'Product', 'prod'],
    ['type', 'Type', ACTIVITY_TYPES],
    ['status', 'Status', ACTIVITY_STATUSES],
    ['date', 'Date', 'date'],
    ['place', 'Place', 'text'],
    ['t1', 'Days planned', 'number'],
    ['a1', 'Days done', 'number'],
    ['t2', 'Sign-up target', 'number'],
    ['a2', 'Sign-ups', 'number'],
    ['note', 'Feedback', 'area'],
  ],
};

export function openRecord(c, id) {
  const o = id
    ? (c === 'content' ? state.content : state.activities).get(id)
    : { date: today(), status: 'Not Started', type: ACTIVITY_TYPES[0], channel: 'Instagram Feeds' };
  if (!o) return;
  state.dialog = { k: 'rec', c, id };
  const fld = ([k, t, y, r]) => {
    const v = o[k] ?? '';
    const i = 'r-' + k;
    return y === 'area'
      ? `<label class="f">${t}<textarea id="${i}" rows="3" maxlength="2000">${escapeHtml(v)}</textarea></label>`
      : `<label class="f">${t}${
          y === 'prod'
            ? `<select id="${i}">${optionsHtml([['', 'Other'], ...state.products.filter(p => !p.general).map(p => [p.id, p.name])], v)}</select>`
            : Array.isArray(y)
              ? `<select id="${i}">${optionsHtml(
                  y.map(x => [x, x || 'Not set']),
                  v,
                )}</select>`
              : `<input id="${i}" type="${y}"${y === 'number' ? ' min="0"' : ' maxlength="300"'}${r ? ' required' : ''} value="${escapeHtml(v)}">`
        }</label>`;
  };
  const f = RECORD_FIELDS[c];
  showDialog(
    dialogHeader(
      id
        ? c === 'content'
          ? 'Edit content'
          : 'Edit activity'
        : c === 'content'
          ? 'New content'
          : 'New physical activity',
    ) +
      `<form id="rf" class="d" style="padding:0">${fld(f[0])}<div class="two">${f.slice(1, -1).map(fld).join('')}</div>${fld(f.at(-1))}<div class="row sp"><button class="b p">Save</button>${id ? '<button class="b x" type="button" data-a="delrec">Delete</button>' : ''}</div></form>`,
  );
}

export async function submitRecord(e) {
  e.preventDefault();
  const { c, id } = state.dialog;
  const o = id
    ? withoutId((c === 'content' ? state.content : state.activities).get(id))
    : { term: state.term };
  for (const [k, , y] of RECORD_FIELDS[c]) {
    if (id && !isEdited('r-' + k)) continue;
    const v = $('r-' + k).value.trim();
    o[k] = y === 'number' ? (v === '' ? 0 : Math.max(0, +v || 0)) : v;
  }
  if (o.p) o.tag = '';
  if (c === 'content' && !id && o.date) o.term = termOf(o.date);
  try {
    await saveRecord(c + '/' + (id || newId()), o);
    closeDialog();
    toast('Saved');
  } catch (x) {
    toast(errorMessage(x));
  }
}
