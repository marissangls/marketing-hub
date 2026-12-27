import { errorMessage, newId, saveRecord, withoutId } from '../core/database.js';
import { closeDialog, dialogHeader, showDialog } from '../core/dialog.js';
import { $, escapeHtml, isEdited, textAreaHtml } from '../core/dom.js';
import { state } from '../core/state.js';
import { toast } from '../core/toast.js';
import { activeProducts, productTag } from '../products/model.js';

export function drawMessages() {
  $('mp').innerHTML = activeProducts()
    .map(
      p =>
        `<div class="item"><div>${productTag(p.id)}<div class="mut">${escapeHtml((p.msg || '').split('\n').filter(Boolean)[1] || p.msg)}</div></div><button class="b" data-a="prod" data-id="${escapeHtml(p.id)}">Edit</button></div>`,
    )
    .join('');
  $('mt').innerHTML =
    state.templates
      .map(
        t =>
          `<div class="item"><div><b>${escapeHtml(t.name)}</b><div class="mut">${escapeHtml((t.msg || '').split('\n').filter(Boolean)[1] || t.msg)}</div></div><button class="b" data-a="tpl" data-id="${escapeHtml(t.id)}">Edit</button></div>`,
      )
      .join('') || '<p class="mut">No templates yet.</p>';
}

export function openTemplate(id) {
  const t = state.templates.find(x => x.id === id) || { name: '', msg: 'Hi [name]!\n\n' };
  state.dialog = { k: 'tpl', id };
  showDialog(
    dialogHeader(id ? 'Edit template' : 'New template') +
      `<form id="tf" class="d" style="padding:0"><label class="f">Name<input id="t-n" required maxlength="80" value="${escapeHtml(t.name)}"></label>${textAreaHtml('t-m', 'English', t.msg, 8, ' required')}${textAreaHtml('t-i', 'Bahasa Indonesia', t.msg_id, 8)}<div class="row sp"><button class="b p">Save template</button>${id ? '<button class="b x" type="button" data-a="delrec">Delete</button>' : ''}</div></form>`,
  );
}

export async function submitTemplate(e) {
  e.preventDefault();
  const o = state.templates.find(x => x.id === state.dialog.id);
  try {
    await saveRecord(
      'templates/' + (state.dialog.id || newId()),
      o
        ? {
            ...withoutId(o),
            ...(isEdited('t-n') ? { name: $('t-n').value.trim() } : {}),
            ...(isEdited('t-m') ? { msg: $('t-m').value } : {}),
            ...(isEdited('t-i') ? { msg_id: $('t-i').value } : {}),
          }
        : { name: $('t-n').value.trim(), msg: $('t-m').value, msg_id: $('t-i').value, order: 99 },
    );
    closeDialog();
    toast('Template saved');
  } catch (x) {
    toast(errorMessage(x));
  }
}
