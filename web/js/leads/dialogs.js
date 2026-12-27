import { CONCERNS, STATUS } from '../core/constants.js';
import { errorMessage, newId, saveRecord } from '../core/database.js';
import { formatDate } from '../core/dates.js';
import { closeDialog, dialogHeader, showDialog } from '../core/dialog.js';
import { $, escapeHtml, isEdited, optionsHtml, readDialogFields, writeField } from '../core/dom.js';
import { formatPhone, isValidPhone, niceName, normalizePhone, safeLink } from '../core/format.js';
import { state } from '../core/state.js';
import { toast } from '../core/toast.js';
import {
  addDeals,
  addHistory,
  blankLead,
  dealsOf,
  findDuplicate,
  makeDeals,
  memberOptions,
  signedUpOn,
  updateLead,
} from './model.js';
import { getProduct, sellableProducts, statusLabel } from '../products/model.js';

export const statusOptions = (p, v) =>
  optionsHtml(
    Object.keys(STATUS).map(k => [k, statusLabel(p, k)]),
    v,
  );

export const productCheckboxes = (name, sel) =>
  `<div class="ck">${sellableProducts()
    .map(
      p =>
        `<label><input type="checkbox" id="${name}-${escapeHtml(p.id)}" name="${name}" value="${escapeHtml(p.id)}"${sel.includes(p.id) ? ' checked' : ''}>${escapeHtml(p.name)}</label>`,
    )
    .join('')}</div>`;

export const checkedValues = n =>
  [...document.querySelectorAll(`input[name="${n}"]:checked`)].map(e => e.value);

export const concernOptions = v =>
  optionsHtml(
    [['', 'Not asked'], ...(v && !CONCERNS.includes(v) ? [[v, v]] : []), ...CONCERNS.map(c => [c, c])],
    v,
  );

export function openAddLead() {
  state.dialog = { k: 'add' };
  showDialog(
    dialogHeader('Add lead') +
      `<form id="af" class="d" style="padding:0"><div class="two"><label class="f">Name<input id="a-n" required maxlength="120" autocomplete="off"></label><label class="f">WhatsApp number<input id="a-p" required inputmode="tel" autocomplete="off" placeholder="0812... or +62 812..."></label></div><p id="a-w" class="warn" hidden></p><div><b style="font-size:14px">Interested in (leave empty if undecided)</b>${productCheckboxes('a-d', state.productFilter && !getProduct(state.productFilter).general ? [state.productFilter] : [])}</div><div class="two"><label class="f">Status<select id="a-s">${optionsHtml(Object.entries(STATUS), 'baru')}</select></label><label class="f">Contacted by<select id="a-b">${optionsHtml([['', 'Nobody yet'], ...memberOptions()], '')}</select></label><label class="f">University (optional)<input id="a-c" maxlength="120"></label><label class="f">Major (optional)<input id="a-m" maxlength="120"></label><label class="f">Batch (optional)<input id="a-t" maxlength="40"></label><label class="f">Source (optional)<input id="a-r" maxlength="120" placeholder="Booth, Instagram, friend"></label></div><label class="f">Notes (optional)<textarea id="a-o" rows="2" maxlength="2000"></textarea></label><div class="row"><button class="b p" name="go" value="1">Save</button><button class="b" name="go" value="2">Save and add another</button></div></form>`,
  );
  $('a-n').focus();
}

export async function submitNewLead(e) {
  e.preventDefault();
  if (state.busy) return;
  if (!state.leadsReady) return toast('Still loading, please wait a moment.');
  const again = e.submitter?.value === '2';
  const d = normalizePhone($('a-p').value);
  const w = $('a-w');
  w.hidden = true;
  if (!isValidPhone(d)) {
    w.textContent = 'That number looks incomplete.';
    w.hidden = false;
    return;
  }
  const by = $('a-b').value;
  const nd = makeDeals(checkedValues('a-d'), $('a-s').value, by);
  const old = findDuplicate(d);
  state.busy = true;
  try {
    if (old) {
      const y = await addDeals(old, nd);
      if (!y) {
        w.textContent = `This number is already saved as ${old.name}.`;
        w.hidden = false;
        return;
      }
      toast(`${old.name} was already here, so the product was added to that lead.`);
    } else {
      const at = new Date().toISOString();
      await saveRecord('leads/' + newId(), {
        ...blankLead(),
        name: niceName($('a-n').value.trim()),
        phone: d,
        campus: $('a-c').value.trim(),
        major: $('a-m').value.trim(),
        batch: $('a-t').value.trim(),
        src: $('a-r').value.trim(),
        note: $('a-o').value.trim(),
        deals: nd,
        at,
        addedBy: state.myName,
        hist: [{ t: 'Lead added', by: state.myName, at }],
      });
      toast('Lead saved');
    }
    if (again) openAddLead();
    else closeDialog();
  } catch (x) {
    toast(errorMessage(x));
  } finally {
    state.busy = false;
  }
}

export const leadFacts = l => {
  const a = [
    ['University', l.campus],
    ['Major', l.major],
    ['Batch', l.batch],
    ['Email', l.email],
    ['Source', l.src],
    ['Interest', l.interest],
    ['Biggest concern', l.concern],
    ['Other concern', l.concern2],
    ['Nurture', l.nurture],
    ['Next follow-up', formatDate(l.next)],
    ['Signed up', formatDate(signedUpOn(l))],
    ['Notes', l.note],
  ].filter(x => x[1]);
  return `<div class="fx">${a.map(([k, v]) => `<div><span>${k}</span>${escapeHtml(v)}</div>`).join('')}</div>`;
};

export function openLead(id) {
  const l = state.leads.get(id);
  if (!l) return;
  state.dialog = { k: 'open', id };
  const have = dealsOf(l).map(e => e[0]);
  const rest = sellableProducts().filter(p => !have.includes(p.id));
  const I = (i, t, v, x = '') =>
    `<label class="f">${t}<input id="o-${i}" maxlength="200" value="${escapeHtml(v)}"${x}></label>`;
  showDialog(
    dialogHeader(l.name) +
      `<div class="row">${l.dnc ? '<b class="warn">Asked not to be contacted</b>' : l.phone ? `<button class="b wa" data-a="chat" data-id="${escapeHtml(id)}">Chat on WhatsApp</button>` : ''}<span>${escapeHtml(formatPhone(l.phone))}</span>${safeLink(l.link) ? `<a href="${escapeHtml(l.link)}" target="_blank" rel="noopener" style="color:var(--link)">Open in EXPA</a>` : ''}</div>
 <div>${dealsOf(l)
   .map(
     ([k, d]) =>
       `<div class="deal"><div><b>${escapeHtml(getProduct(k).name)}</b><div class="mut">${d.at ? escapeHtml(d.by || 'Someone') + ', ' + formatDate(d.at) : 'No contact logged'}</div></div><select id="s-${escapeHtml(k)}" data-deal="${escapeHtml(k)}" aria-label="Status ${escapeHtml(getProduct(k).name)}">${statusOptions(k, d.s)}</select><button class="b x" data-a="undeal" data-p="${escapeHtml(k)}">Remove</button></div>`,
   )
   .join('')}</div>
 ${rest.length ? `<label class="f">Add a product<select id="o-add" data-addp="1">${optionsHtml([['', 'Choose a product'], ...rest.map(p => [p.id, p.name])], '')}</select></label>` : ''}
 ${leadFacts(l)}<details id="od"><summary>Edit details</summary><form id="of" class="d"><div class="two">${I('n', 'Name', l.name, ' required')}${I('p', 'WhatsApp number', l.phone ? '+' + l.phone : '', ' inputmode="tel"')}${I('e', 'Email', l.email)}${I('c', 'University', l.campus)}${I('m', 'Major', l.major)}${I('t', 'Batch', l.batch)}${I('r', 'Source', l.src)}${I('i', 'Interest', l.interest)}<label class="f">Biggest concern<select id="o-q">${concernOptions(l.concern)}</select></label><label class="f">Other concern<select id="o-w">${concernOptions(l.concern2)}</select></label><label class="f">Possible to be nurtured?<select id="o-u">${optionsHtml(
   [
     ['', 'Not set'],
     ['Yes', 'Yes'],
     ['Later', 'Yes, but not now'],
     ['No', 'No'],
   ],
   l.nurture,
 )}</select></label><label class="f">Next follow-up<input id="o-x" type="date" value="${escapeHtml(l.next)}"></label></div><label class="f">Notes<textarea id="o-o" rows="3" maxlength="2000">${escapeHtml(l.note)}</textarea></label><label class="row"><input type="checkbox" id="o-d"${l.dnc ? ' checked' : ''}>This person asked not to be contacted again</label><div class="row sp"><button class="b p">Save changes</button><button class="b x" type="button" data-a="del">Delete lead</button></div></form></details>
 <div><h3>History</h3><ul class="hist">${(l.hist || []).map(h => `<li>${escapeHtml(h.t)}<br><span class="mut">${escapeHtml(h.by || 'Someone')}, ${formatDate(h.at)}</span></li>`).join('')}</ul></div>`,
  );
}

export async function submitLeadEdit(e) {
  e.preventDefault();
  const l = state.leads.get(state.dialog?.id);
  if (!l) return;
  const d = normalizePhone($('o-p').value);
  if (d ? !isValidPhone(d) : l.phone) return toast('That number looks incomplete.');
  const o = d && findDuplicate(d, l.id);
  if (o) return toast('That number already belongs to ' + o.name + '.');
  const v = i => $('o-' + i).value.trim();
  const n = {
    name: ['n', v('n')],
    phone: ['p', d],
    email: ['e', v('e')],
    campus: ['c', v('c')],
    major: ['m', v('m')],
    batch: ['t', v('t')],
    src: ['r', v('r')],
    interest: ['i', v('i')],
    concern: ['q', v('q')],
    concern2: ['w', v('w')],
    nurture: ['u', v('u')],
    next: ['x', v('x')],
    note: ['o', v('o')],
    dnc: ['d', $('o-d').checked],
  };
  const c = {};
  for (const k in n) if (isEdited('o-' + n[k][0])) c[k] = n[k][1];
  if (!Object.keys(c).length) return closeDialog();
  if (await updateLead(l, { ...c, hist: addHistory(l, 'Details updated') }, 'Changes saved')) closeDialog();
}

export async function changeStatus(k, s) {
  const l = state.leads.get(state.dialog?.id);
  if (!l) return;
  const d = l.deals[k];
  const first = d.s === 'baru' && s !== 'baru' && !d.at;
  await updateLead(
    l,
    {
      deals: {
        [k]: { ...d, s, by: d.by || state.myName, at: first ? new Date().toISOString() : d.at || '' },
      },
      hist: addHistory(l, `${getProduct(k).name}: ${statusLabel(k, s)}`),
    },
    'Status changed to ' + statusLabel(k, s),
  );
  if (state.dialog?.id === l.id) refreshLeadDialog();
}

export function refreshLeadDialog() {
  if (state.dialog?.k !== 'open' || !$('of')) return;
  const v = readDialogFields();
  const op = $('od').open;
  for (const k in v) if (!isEdited(k)) delete v[k];
  openLead(state.dialog.id);
  $('od').open = op;
  for (const k in v) if (k.startsWith('o-') && k !== 'o-add' && $(k)) writeField($(k), v[k]);
}
