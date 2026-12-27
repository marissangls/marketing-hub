import { showMoreButton, tableHtml } from '../components/ui.js';
import { formatDate, termName } from '../core/dates.js';
import { $, escapeHtml } from '../core/dom.js';
import { formatNumber, safeLink } from '../core/format.js';
import { state } from '../core/state.js';
import { productTag } from '../products/model.js';

export const engagementRate = c =>
  state.followers ? ((+c.likes || 0) + (+c.comments || 0) + (+c.shares || 0)) / state.followers : 0;

export function drawContent() {
  const f = $('cp').value;
  const s = $('cs').value;
  const a = [...state.content.values()]
    .filter(c => c.term === state.term && (!f || (c.p || c.tag) === f))
    .sort((x, y) =>
      s === 'er'
        ? engagementRate(y) - engagementRate(x)
        : s === 'views'
          ? (y.views || 0) - (x.views || 0)
          : (y.date || '').localeCompare(x.date || ''),
    );
  const sm = k => a.reduce((t, c) => t + (+c[k] || 0), 0);
  const n = a.filter(c => c.views || c.likes);
  $('ck').innerHTML = a.length
    ? `<div class="kp"><div><b>${formatNumber(a.length)}</b>Posts</div><div><b>${formatNumber(sm('views'))}</b>Views</div><div><b>${formatNumber(sm('likes'))}</b>Likes</div><div><b>${state.followers && n.length ? ((n.reduce((t, c) => t + engagementRate(c), 0) / n.length) * 100).toFixed(1) + '%' : '-'}</b>Average engagement</div></div>`
    : '';
  $('con').innerHTML = a.length
    ? `${tableHtml(
        [
          ['Title'],
          ['Product'],
          ['Date'],
          ['Views', 1],
          ['Likes', 1],
          ['Comments', 1],
          ['Shares', 1],
          ['Engagement', 1],
        ],
        a
          .slice(0, state.contentLimit)
          .map(c => [
            `<button class="lk" data-a="rec" data-c="content" data-id="${escapeHtml(c.id)}">${escapeHtml(c.title)}</button>`,
            c.p ? productTag(c.p) : `<span class="tag">${escapeHtml(c.tag || 'Other')}</span>`,
            formatDate(c.date) +
              (safeLink(c.link)
                ? `<br><a href="${escapeHtml(c.link)}" target="_blank" rel="noopener" style="color:var(--link)">Open post</a>`
                : ''),
            formatNumber(c.views),
            formatNumber(c.likes),
            formatNumber(c.comments),
            formatNumber(c.shares),
            state.followers && (c.views || c.likes) ? (engagementRate(c) * 100).toFixed(1) + '%' : '-',
          ]),
      )}${showMoreButton(a.length, state.contentLimit, 'cmore')}`
    : `<div class="empty"><h3>No content for term ${termName(state.term)}</h3><p>Add a post, or import the workbook with your content sheet.</p></div>`;
}
