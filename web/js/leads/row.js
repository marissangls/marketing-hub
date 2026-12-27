import { avatar } from '../components/ui.js';
import { formatDate } from '../core/dates.js';
import { escapeHtml } from '../core/dom.js';
import { formatPhone, isUnusualPhone } from '../core/format.js';
import { dealsOf, isFollowUpDue } from './model.js';
import { getProduct, productTag, statusLabel } from '../products/model.js';

export const leadTags = l =>
  dealsOf(l)
    .map(([k, d]) => productTag(k, getProduct(k).name + ': ' + statusLabel(k, d.s)))
    .join('');

export const LEAD_HEADER =
  '<div class="lead h"><span>Lead</span><span>Products and status</span><span>Last contact</span><span></span></div>';

export function leadRow(l, x) {
  const ds = dealsOf(l)
    .map(e => e[1])
    .filter(d => d.at)
    .sort((a, b) => (a.at < b.at ? 1 : -1))[0];
  const inf = [l.campus, l.major, l.batch].filter(Boolean).join(', ');
  return `<div class="lead"><div class="who">${avatar(l.name)}<div><button class="n" data-a="open" data-id="${escapeHtml(l.id)}">${escapeHtml(l.name)}</button><div class="mut">${escapeHtml(formatPhone(l.phone))}</div>${inf ? `<div class="mut">${escapeHtml(inf)}</div>` : ''}${isUnusualPhone(l.phone) ? '<div class="warn">Unusual number, please check</div>' : ''}</div></div><div>${leadTags(l)}${l.concern && l.concern !== 'No concern' ? `<div class="mut">Concern: ${escapeHtml(l.concern)}</div>` : ''}</div><div class="mut">${ds ? `${escapeHtml(ds.by || 'Someone')}, ${formatDate(ds.at)}` : 'No contact logged'}${l.next ? `<div class="${isFollowUpDue(l) ? 'warn' : ''}">Follow up ${formatDate(l.next)}</div>` : ''}</div><div class="act">${l.dnc ? '<span class="mut">Do not contact</span>' : !l.phone ? '<span class="mut">No WhatsApp</span>' : `<button class="b wa" data-a="chat" data-id="${escapeHtml(l.id)}"${x ? ` data-p="${escapeHtml(x)}"` : ''}>${x ? 'Offer' : 'Chat'}</button>`}</div></div>`;
}
