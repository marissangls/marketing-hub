import { PRODUCT_KINDS } from '../core/constants.js';
import { errorMessage, saveRecord, withoutId } from '../core/database.js';
import { closeDialog, dialogHeader, showDialog } from '../core/dialog.js';
import { $, escapeHtml, isEdited, optionsHtml, textAreaHtml } from '../core/dom.js';
import { managesProduct } from '../core/permissions.js';
import { state } from '../core/state.js';
import { toast } from '../core/toast.js';
import { getProduct, productColor } from './model.js';

export function openProductDialog(id) {
  if (id && !managesProduct(id)) return toast('This product belongs to another function.');
  const p = id
    ? getProduct(id)
    : {
        name: '',
        color: '#037ef3',
        desc: '',
        kind: 'event',
        msg: 'Hi [name]! 👋\n\nThis is [sender] from AIESEC in BINUS. ',
        active: true,
      };
  state.dialog = { k: 'prod', id };
  showDialog(
    dialogHeader(id ? 'Edit ' + p.name : 'New product') +
      `<form id="pf" class="d" style="padding:0"><div class="row" style="align-items:end"><label class="f" style="flex:1">Name<input id="p-n" required maxlength="60" value="${escapeHtml(p.name)}"></label><label class="f">Color<input id="p-c" type="color" value="${productColor(p)}"></label></div><label class="f">Short description<input id="p-d" maxlength="200" value="${escapeHtml(p.desc)}"></label>${p.general ? '' : `<label class="f">Kind of product<select id="p-k">${optionsHtml(Object.entries(PRODUCT_KINDS), p.kind || 'event')}</select></label>`}${textAreaHtml('p-m', 'First message, English', p.msg, 8, ' required')}${textAreaHtml('p-mi', 'First message, Bahasa Indonesia', p.msg_id, 8)}${p.general ? '' : textAreaHtml('p-x', 'Offer to leads of other products, English', p.xmsg) + textAreaHtml('p-xi', 'Offer, Bahasa Indonesia', p.xmsg_id)}<p class="mut">Filled in automatically: [name], [sender], [product], and [from] for the product they already know.</p>${p.general ? '' : `<label class="row"><input type="checkbox" id="p-a"${p.active !== false ? ' checked' : ''}>Still running (untick to archive)</label>`}<button class="b p">Save product</button></form>`,
  );
}

export async function submitProduct(e) {
  e.preventDefault();
  const id = state.dialog.id || 'p' + Date.now().toString(36);
  const o = state.dialog.id
    ? getProduct(id)
    : { order: Math.max(0, ...state.products.map(p => p.order || 0)) + 1 };
  const v = i => $('p-' + i)?.value || '';
  const n = {
    name: ['n', v('n').trim()],
    color: ['c', v('c')],
    desc: ['d', v('d').trim()],
    kind: ['k', v('k') || o.kind || ''],
    msg: ['m', v('m')],
    msg_id: ['mi', v('mi')],
    xmsg: ['x', v('x')],
    xmsg_id: ['xi', v('xi')],
    active: ['a', $('p-a') ? $('p-a').checked : true],
  };
  const b = state.dialog.id ? withoutId(o) : { order: o.order, general: false };
  for (const k in n) if (!state.dialog.id || isEdited('p-' + n[k][0])) b[k] = n[k][1];
  try {
    await saveRecord('products/' + id, b);
    closeDialog();
    toast('Product saved');
  } catch (x) {
    toast(errorMessage(x));
  }
}
