import { errorMessage, saveRecord, withoutId } from '../core/database.js';
import { daysFromNow } from '../core/dates.js';
import { closeDialog, dialogHeader, showDialog } from '../core/dialog.js';
import { $, escapeHtml, optionsHtml } from '../core/dom.js';
import { formatPhone, isUnusualPhone } from '../core/format.js';
import { state } from '../core/state.js';
import { toast } from '../core/toast.js';
import { addHistory, dealsOf, memberOptions } from './model.js';
import { activeProducts, generalProduct, getProduct, sellableProducts } from '../products/model.js';

export const messageText = (o, k) => (state.messageLanguage === 'id' && o[k + '_id']) || o[k] || '';

export function buildMessage(l, p, t, by) {
  const s = dealsOf(l)
    .map(e => getProduct(e[0]))
    .filter(x => !x.general && x.id !== p.id)[0];
  const tp = state.templates.find(x => x.id === t);
  const r = tp
    ? messageText(tp, 'msg')
    : t === 'offer'
      ? messageText(p, 'xmsg') || messageText(p, 'msg')
      : messageText(p, 'msg');
  const m = {
    name: l.name,
    sender: by || '[sender]',
    product: p.general ? (state.messageLanguage === 'id' ? 'program AIESEC' : 'our programs') : p.name,
    from: s?.name || (state.messageLanguage === 'id' ? 'program AIESEC' : 'an AIESEC program'),
  };
  return (r || 'Hi [name]! This is [sender] from AIESEC in BINUS.').replace(
    /\[(name|sender|product|from)\]/g,
    (_, k) => m[k],
  );
}

export const suggestTemplate = (l, k) => {
  const d = l.deals?.[k];
  return !d
    ? dealsOf(l).some(e => !getProduct(e[0]).general)
      ? 'offer'
      : 'first'
    : d.s === 'baru'
      ? 'first'
      : d.s === 'noresp' && state.templates.some(t => t.id === 'last')
        ? 'last'
        : state.templates.some(t => t.id === 'followup')
          ? 'followup'
          : 'first';
};

export function openChat(id, pid) {
  const l = state.leads.get(id);
  if (!l || l.dnc || !l.phone) return;
  const ds = dealsOf(l);
  const k =
    pid ||
    (state.productFilter && l.deals?.[state.productFilter] ? state.productFilter : '') ||
    ds.find(e => e[1].s === 'baru')?.[0] ||
    ds.find(e => e[1].s !== 'tidak')?.[0] ||
    ds[0]?.[0] ||
    activeProducts()[0]?.id;
  state.dialog = { k: 'chat', id, edited: false };
  const list = [...new Set([...ds.map(e => e[0]), ...sellableProducts().map(p => p.id), k].filter(Boolean))];
  showDialog(
    dialogHeader('Chat with ' + l.name) +
      `<p class="mut">${escapeHtml(formatPhone(l.phone))}${l.concern && l.concern !== 'No concern' ? ', concern: ' + escapeHtml(l.concern) : ''}</p>${isUnusualPhone(l.phone) ? '<p class="warn">This number looks unusual. Check it before you send.</p>' : ''}<div class="two"><label class="f">Product<select id="c-p">${optionsHtml(
        list.map(i => [i, getProduct(i).name + (l.deals?.[i] ? '' : ' (new offer)')]),
        k,
      )}</select></label><label class="f">Contacted by<select id="c-b">${optionsHtml([['', 'Choose a name'], ...memberOptions(state.myName)], state.myName)}</select></label><label class="f">Template<select id="c-t">${optionsHtml([['first', 'First message'], ['offer', 'Offer another product'], ...state.templates.map(t => [t.id, t.name])], suggestTemplate(l, k))}</select></label><label class="f">Message language<select id="c-l">${optionsHtml(
        [
          ['en', 'English'],
          ['id', 'Bahasa Indonesia'],
        ],
        state.messageLanguage,
      )}</select></label></div><label class="f">Message<textarea id="c-m" rows="11"></textarea></label><label class="f">Remind me to follow up<select id="c-f">${optionsHtml(
        [
          ['0', 'No reminder'],
          ['3', 'In 3 days'],
          ['7', 'In 7 days'],
        ],
        '3',
      )}</select></label><div class="row"><a class="b wa" id="c-go" target="_blank" rel="noopener">Open WhatsApp</a><button class="b" data-a="copy">Copy message</button><span class="mut" id="c-h"></span></div><div class="row" id="c-2" hidden><b>Did you send it?</b><button class="b p" data-a="sent">Yes, mark as contacted</button><button class="b" data-a="close">Not yet</button></div>`,
  );
  fillMessage();
}

export function fillMessage() {
  const l = state.leads.get(state.dialog?.id);
  if (!l) return;
  if (!state.dialog.edited) {
    $('c-m').value = buildMessage(l, getProduct($('c-p').value), $('c-t').value, $('c-b').value);
  }
  updateChatLink();
}

export function updateChatLink() {
  const l = state.leads.get(state.dialog?.id);
  const a = $('c-go');
  if (!l || !a) return;
  const ok = $('c-b').value && $('c-m').value.trim();
  if (ok) {
    a.href = `https://wa.me/${l.phone}?text=${encodeURIComponent($('c-m').value)}`;
    a.removeAttribute('aria-disabled');
  } else {
    a.removeAttribute('href');
    a.setAttribute('aria-disabled', 'true');
  }
  $('c-h').textContent = ok ? '' : 'Choose who is contacting first.';
}

export async function markAsContacted() {
  const l = state.leads.get(state.dialog?.id);
  if (!l) return;
  const k = $('c-p').value;
  const by = $('c-b').value;
  const f = +$('c-f').value;
  const o = l.deals?.[k];
  const g = generalProduct();
  const at = new Date().toISOString();
  const b = withoutId(l);
  const prev = withoutId(l);
  if (!by) return updateChatLink();
  b.deals = {
    ...b.deals,
    [k]: { ...o, s: !o || ['baru', 'tidak', 'noresp'].includes(o.s) ? 'dihubungi' : o.s, by, at },
  };
  if (g && k !== g.id && !o && b.deals[g.id]?.s === 'baru') delete b.deals[g.id];
  b.next = f ? daysFromNow(f) : '';
  b.hist = addHistory(
    l,
    'WhatsApp: ' + getProduct(k).name + ', ' + ($('c-t').selectedOptions[0]?.text || ''),
    by,
  );
  try {
    await saveRecord('leads/' + l.id, b);
    closeDialog();
    toast('Marked as contacted', () =>
      saveRecord('leads/' + l.id, prev, 'set', b).catch(e => toast(errorMessage(e))),
    );
  } catch (e) {
    toast(errorMessage(e));
  }
}
