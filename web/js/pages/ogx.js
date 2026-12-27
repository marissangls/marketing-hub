// oGX: follow every exchange participant from sign-up until the experience is completed.
import { avatar, showMoreButton, tableHtml } from '../components/ui.js';
import { EXCHANGE_STAGES } from '../core/constants.js';
import { formatDate } from '../core/dates.js';
import { closeDialog, dialogHeader, showDialog } from '../core/dialog.js';
import { $, escapeHtml, isEdited, optionsHtml, textAreaHtml } from '../core/dom.js';
import { formatNumber, formatPhone, percent, safeLink } from '../core/format.js';
import { managesProduct } from '../core/permissions.js';
import { state } from '../core/state.js';
import { addHistory, dealsOf, isInTerm, memberOptions, updateLead } from '../leads/model.js';
import { drawExpaStatus } from './expa.js';
import { drawUndecided, exchangeProducts, isUndecided } from './ogx-undecided.js';
import { getProduct, productTag } from '../products/model.js';

const STAGE_KEYS = Object.keys(EXCHANGE_STAGES);
const DROPPED = 'dropped';

/** Leads imported before this page existed have no stage yet, so it follows their status. */
export function stageOf(deal) {
  if (deal.s === 'tidak') return DROPPED;
  if (deal.stage) return deal.stage;
  return deal.s === 'gabung' ? 'applied' : 'signup';
}

/** One row per person per exchange product, because someone can be in both GV and GTa. */
function findParticipants() {
  const product = state.exchangeView;
  const manager = $('gm').value;
  const term = $('gy').value;
  const query = $('gq').value.trim().toLowerCase();
  const rows = [];
  for (const lead of state.leads.values()) {
    if (!isInTerm(lead, term)) continue;
    for (const [productId, deal] of dealsOf(lead)) {
      if (getProduct(productId).kind !== 'exchange' || (product && product !== productId)) continue;
      if (manager === '-' ? deal.manager : manager && deal.manager !== manager) continue;
      const text = [lead.name, lead.campus, deal.opportunity, deal.country, lead.phone]
        .join(' ')
        .toLowerCase();
      if (query && !text.includes(query)) continue;
      rows.push({ lead, productId, deal, stage: stageOf(deal) });
    }
  }
  return rows;
}

function drawFunnel(rows) {
  const here = stage => rows.filter(row => row.stage === stage).length;
  const active = rows.filter(row => row.stage !== DROPPED);
  let previous = 0;
  const steps = STAGE_KEYS.map((stage, index) => {
    const reached = active.filter(row => STAGE_KEYS.indexOf(row.stage) >= index).length;
    const before = index && EXCHANGE_STAGES[STAGE_KEYS[index - 1]].toLowerCase();
    const share = !index
      ? 'Everyone'
      : previous
        ? `${percent(reached, previous)} of ${before}`
        : 'No one yet';
    previous = reached;
    return `<button type="button" data-a="gstage" data-stage="${stage}" aria-pressed="${state.exchangeStage === stage}"><span>${EXCHANGE_STAGES[stage]}</span><b>${formatNumber(reached)}</b><small>${share}</small><small>${formatNumber(here(stage))} here now</small></button>`;
  });
  steps.push(
    `<button type="button" data-a="gstage" data-stage="${DROPPED}" aria-pressed="${state.exchangeStage === DROPPED}"><span>Dropped</span><b>${formatNumber(here(DROPPED))}</b><small>Canceled or withdrew</small></button>`,
  );
  $('gfun').innerHTML = steps.join('');
}

const stageOptions = stage => optionsHtml([...Object.entries(EXCHANGE_STAGES), [DROPPED, 'Dropped']], stage);

function participantRow({ lead, productId, deal, stage }) {
  const id = escapeHtml(lead.id);
  const product = escapeHtml(productId);
  const canEdit = managesProduct(productId);
  const place = [deal.opportunity, deal.country].filter(Boolean).map(escapeHtml).join('<br>');
  return [
    `<div class="who">${avatar(lead.name)}<div><button class="lk" data-a="open" data-id="${id}">${escapeHtml(lead.name)}</button><div class="mut">${escapeHtml(formatPhone(lead.phone))}</div></div></div>`,
    productTag(productId),
    canEdit
      ? `<select data-stage-lead="${id}" data-p="${product}" aria-label="Stage of ${escapeHtml(lead.name)}">${stageOptions(stage)}</select>`
      : EXCHANGE_STAGES[stage] || 'Dropped',
    (place || '-') + (deal.start ? `<div class="mut">Starts ${formatDate(deal.start)}</div>` : ''),
    escapeHtml(deal.manager || '-'),
    canEdit ? `<button class="b" data-a="participant" data-id="${id}" data-p="${product}">Edit</button>` : '',
  ];
}

function drawViews() {
  const leads = [...state.leads.values()].filter(lead => isInTerm(lead, $('gy').value));
  const products = exchangeProducts();
  const views = [
    ['', 'Picked a program', leads.filter(lead => products.some(product => lead.deals[product.id]))],
    ...products.map(product => [product.id, product.name, leads.filter(lead => lead.deals[product.id])]),
    ['none', 'No preference yet', leads.filter(isUndecided)],
  ];
  $('gviews').innerHTML = views
    .map(
      ([id, name, people]) =>
        `<button type="button" data-a="gview" data-view="${escapeHtml(id)}" aria-pressed="${state.exchangeView === id}">${escapeHtml(name)} <span>${formatNumber(people.length)}</span></button>`,
    )
    .join('');
}

export function drawExchange() {
  drawExpaStatus();
  drawViews();
  const isUndecidedView = state.exchangeView === 'none';
  $('gm').hidden = isUndecidedView;
  if (isUndecidedView) return drawUndecided();
  const rows = findParticipants();
  drawFunnel(rows);
  const furthestFirst = (a, b) =>
    STAGE_KEYS.indexOf(b.stage) - STAGE_KEYS.indexOf(a.stage) || a.lead.name.localeCompare(b.lead.name);
  const shown = rows
    .filter(row => (state.exchangeStage ? row.stage === state.exchangeStage : row.stage !== DROPPED))
    .sort(furthestFirst);
  $('gcnt').textContent = `${formatNumber(shown.length)} participants`;
  $('glist').innerHTML = shown.length
    ? tableHtml(
        [['Participant'], ['Product'], ['Stage'], ['Opportunity'], ['EP manager'], ['']],
        shown.slice(0, state.exchangeLimit).map(participantRow),
      ) + showMoreButton(shown.length, state.exchangeLimit, 'gmore')
    : '<div class="empty"><h3>No one here</h3><p>Choose another stage or clear the filters.</p></div>';
}

/** Applying or going further also counts as a conversion for Marketing, so both sides stay in step. */
function statusForStage(stage, current) {
  if (stage === DROPPED) return 'tidak';
  if (stage !== 'signup') return 'gabung';
  return ['gabung', 'tidak'].includes(current) ? 'dihubungi' : current;
}

function stagePatch(deal, stage) {
  return {
    s: statusForStage(stage, deal.s),
    ...(stage === DROPPED ? {} : { stage }),
    by: deal.by || state.myName,
    at: deal.at || new Date().toISOString(),
  };
}

const stageName = stage => EXCHANGE_STAGES[stage] || 'Dropped';

export async function changeStage(leadId, productId, stage) {
  const lead = state.leads.get(leadId);
  const deal = lead?.deals?.[productId];
  if (!deal) return;
  await updateLead(
    lead,
    {
      deals: { [productId]: stagePatch(deal, stage) },
      hist: addHistory(lead, `${getProduct(productId).name}: ${stageName(stage)}`),
    },
    `${lead.name} moved to ${stageName(stage)}`,
  );
}

export function openParticipant(leadId, productId) {
  const lead = state.leads.get(leadId);
  const deal = lead?.deals?.[productId];
  if (!deal) return;
  state.dialog = { k: 'participant', id: leadId, p: productId };
  const input = (id, label, value, extra = '') =>
    `<label class="f">${label}<input id="${id}" maxlength="200" value="${escapeHtml(value)}"${extra}></label>`;
  const link = safeLink(lead.link);
  showDialog(
    `${dialogHeader(lead.name)}<div class="row">${productTag(productId)}<span class="mut">${escapeHtml(formatPhone(lead.phone))}</span>${link ? `<a href="${escapeHtml(link)}" target="_blank" rel="noopener" style="color:var(--link)">Open in EXPA</a>` : ''}</div>
    <form id="gform" class="d" style="padding:0"><div class="two">
      <label class="f">Stage<select id="e-stage">${stageOptions(stageOf(deal))}</select></label>
      <label class="f">EP manager<select id="e-manager">${optionsHtml([['', 'Not assigned'], ...memberOptions(deal.manager)], deal.manager || '')}</select></label>
      ${input('e-opportunity', 'Opportunity', deal.opportunity)}
      ${input('e-country', 'Country', deal.country)}
      ${input('e-start', 'Starts', deal.start, ' type="date"')}
      ${input('e-end', 'Ends', deal.end, ' type="date"')}
    </div>${textAreaHtml('e-exnote', 'Notes for oGX', deal.exnote, 3)}<button class="b p">Save</button></form>`,
  );
}

export async function submitParticipant(event) {
  event.preventDefault();
  const { id, p: productId } = state.dialog;
  const lead = state.leads.get(id);
  const deal = lead?.deals?.[productId];
  if (!deal) return;
  const patch = {};
  for (const field of ['manager', 'opportunity', 'country', 'start', 'end', 'exnote']) {
    if (isEdited('e-' + field)) patch[field] = $('e-' + field).value.trim();
  }
  const stage = $('e-stage').value;
  if (isEdited('e-stage')) Object.assign(patch, stagePatch(deal, stage));
  if (!Object.keys(patch).length) return closeDialog();
  const note = isEdited('e-stage') ? stageName(stage) : 'exchange details updated';
  const saved = await updateLead(
    lead,
    {
      deals: { [productId]: patch },
      hist: addHistory(lead, `${getProduct(productId).name}: ${note}`),
    },
    'Changes saved',
  );
  if (saved) closeDialog();
}
