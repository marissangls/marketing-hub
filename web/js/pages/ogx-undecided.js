// oGX: people with an EXPA account who have not picked GV or GTa yet. Chat with them and record their answer.
import { avatar, showMoreButton, tableHtml } from '../components/ui.js';
import { errorMessage, saveRecord, withoutId } from '../core/database.js';
import { formatDate } from '../core/dates.js';
import { $, escapeHtml, optionsHtml } from '../core/dom.js';
import { formatNumber, formatPhone, safeLink } from '../core/format.js';
import { managesProduct } from '../core/permissions.js';
import { state } from '../core/state.js';
import { toast } from '../core/toast.js';
import { addHistory, dealsOf, isInTerm, signedUpOn } from '../leads/model.js';
import { generalProduct, getProduct, sellableProducts } from '../products/model.js';

const STEPS = {
  chat: ['To chat', 'Ask which program they like'],
  waiting: ['Contacted', 'Waiting for their answer'],
  noresp: ['No response', 'Try once more'],
  nophone: ['No phone number', 'Find them in EXPA'],
  closed: ['Not interested', 'Or asked not to be contacted'],
};

export const exchangeProducts = () => sellableProducts().filter(product => product.kind === 'exchange');

export function isUndecided(lead) {
  const deals = dealsOf(lead);
  return deals.every(([productId]) => getProduct(productId).general);
}

const generalDeal = lead => lead.deals?.[generalProduct()?.id] || { s: 'baru' };

function stepOf(lead) {
  const status = generalDeal(lead).s;
  if (lead.dnc || status === 'tidak') return 'closed';
  if (!lead.phone) return 'nophone';
  if (status === 'baru') return 'chat';
  return status === 'noresp' ? 'noresp' : 'waiting';
}

function undecidedRow({ lead, step }) {
  const id = escapeHtml(lead.id);
  const deal = generalDeal(lead);
  const link = safeLink(lead.link);
  const canEdit = exchangeProducts().some(product => managesProduct(product.id));
  const choices = [
    ['', 'Choose their answer'],
    ...exchangeProducts().map(product => [product.id, product.name]),
    ['noresp', 'No response'],
    ['tidak', 'Not interested'],
  ];
  return [
    `<div class="who">${avatar(lead.name)}<div><button class="lk" data-a="open" data-id="${id}">${escapeHtml(lead.name)}</button><div class="mut">${escapeHtml(formatPhone(lead.phone))}</div></div></div>`,
    `${formatDate(signedUpOn(lead))}<div class="mut">${escapeHtml(lead.src)}</div>`,
    STEPS[step][0] +
      (deal.at ? `<div class="mut">${escapeHtml(deal.by || 'Someone')}, ${formatDate(deal.at)}</div>` : ''),
    canEdit
      ? `<select data-preference="${id}" aria-label="Answer of ${escapeHtml(lead.name)}">${optionsHtml(choices, '')}</select>`
      : '-',
    step === 'nophone' && link
      ? `<a class="b" href="${escapeHtml(link)}" target="_blank" rel="noopener">EXPA</a>`
      : lead.phone && !lead.dnc
        ? `<button class="b wa" data-a="chat" data-id="${id}" data-p="${escapeHtml(generalProduct()?.id)}">Chat</button>`
        : '',
  ];
}

export function drawUndecided() {
  const term = $('gy').value;
  const query = $('gq').value.trim().toLowerCase();
  const rows = [...state.leads.values()]
    .filter(lead => isUndecided(lead) && isInTerm(lead, term))
    .filter(lead => [lead.name, lead.campus, lead.src, lead.phone].join(' ').toLowerCase().includes(query))
    .map(lead => ({ lead, step: stepOf(lead) }));

  $('gfun').innerHTML = Object.entries(STEPS)
    .map(
      ([step, [title, hint]]) =>
        `<button type="button" data-a="gstep" data-step="${step}" aria-pressed="${state.undecidedStep === step}"><span>${title}</span><b>${formatNumber(rows.filter(row => row.step === step).length)}</b><small>${hint}</small></button>`,
    )
    .join('');

  const order = Object.keys(STEPS);
  const shown = rows
    .filter(row => (state.undecidedStep ? row.step === state.undecidedStep : row.step !== 'closed'))
    .sort(
      (a, b) =>
        order.indexOf(a.step) - order.indexOf(b.step) ||
        signedUpOn(b.lead).localeCompare(signedUpOn(a.lead)) ||
        a.lead.name.localeCompare(b.lead.name),
    );
  $('gcnt').textContent = `${formatNumber(shown.length)} people without a preference, newest sign-ups first`;
  $('glist').innerHTML = shown.length
    ? tableHtml(
        [['Name'], ['Signed up'], ['Status'], ['Their answer'], ['']],
        shown.slice(0, state.exchangeLimit).map(undecidedRow),
      ) + showMoreButton(shown.length, state.exchangeLimit, 'gmore')
    : '<div class="empty"><h3>No one here</h3><p>Everyone in this list has been followed up.</p></div>';
}

/** Records what they said: a program moves them to its list, the rest only changes the status. */
export async function recordAnswer(leadId, answer) {
  const lead = state.leads.get(leadId);
  const general = generalProduct();
  if (!lead || !general || !answer) return;
  const before = withoutId(lead);
  const after = withoutId(lead);
  const deal = generalDeal(lead);
  const contact = { by: deal.by || state.myName, at: deal.at || new Date().toISOString() };
  const isProgram = !['noresp', 'tidak'].includes(answer);
  if (isProgram) {
    delete after.deals[general.id];
    after.deals[answer] = { ...deal, ...contact, s: 'dihubungi' };
  } else after.deals[general.id] = { ...deal, ...contact, s: answer };
  const label = isProgram
    ? `chose ${getProduct(answer).name}`
    : answer === 'noresp'
      ? 'did not respond'
      : 'is not interested';
  after.hist = addHistory(lead, `No program chosen: ${label}`);
  const failed = error => toast(errorMessage(error));
  try {
    await saveRecord('leads/' + leadId, after);
    toast(`${lead.name} ${label}`, () => saveRecord('leads/' + leadId, before, 'set', after).catch(failed));
  } catch (error) {
    failed(error);
  }
}
