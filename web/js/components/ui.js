import { MONTHS } from '../core/constants.js';
import { escapeHtml } from '../core/dom.js';
import { formatNumber } from '../core/format.js';
import { state } from '../core/state.js';
import { sumWeeks, weeksOf } from '../pages/targets.js';

export const avatar = n => {
  const w = String(n || '?')
    .trim()
    .split(/\s+/);
  let h = 0;
  for (const c of String(n)) h = (h * 31 + c.codePointAt(0)) % 360;
  return `<i class="av" style="--h:${h}" aria-hidden="true">${escapeHtml(((w[0]?.[0] || '') + (w.length > 1 ? w.at(-1)[0] : '')).toUpperCase())}</i>`;
};

export const progressRing = (a, b) => {
  const l = 207;
  const p = b ? a / b : 0;
  return `<svg class="ring" viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="33" stroke="var(--soft)"/><circle class="ga" cx="40" cy="40" r="33" stroke="#0cb9c1" style="--len:${l};stroke-dasharray:${l};stroke-dashoffset:${l * (1 - p)}"/></svg>`;
};

export const GLOBE =
  '<svg viewBox="0 0 360 360" aria-hidden="true"><circle cx="180" cy="200" r="138" fill="#ffffff14" stroke="none"/><circle cx="180" cy="200" r="112" fill="#1b97ff" stroke="#ffffff80"/><g stroke="#ffffff66"><ellipse cx="180" cy="200" rx="48" ry="112"/><ellipse cx="180" cy="200" rx="88" ry="112"/><path d="M68 200h224M82 145h196M82 255h196"/></g><path d="M120 128c22-16 46-8 54 8s-14 22-10 40-26 20-38 4-26-36-6-52zM206 176c20-10 46 0 48 22s-14 26-16 46-26 18-30-4-26-52-2-64z" fill="#ffc602" stroke="none"/><path d="M24 214C60 90 200 30 330 96" stroke="#fff" stroke-dasharray="3 9"/><g fill="#fff" stroke="none"><circle cx="142" cy="156" r="5"/><circle cx="232" cy="206" r="5"/><circle cx="170" cy="262" r="5"/><circle class="pin" cx="142" cy="156" r="9"/><circle class="pin b2" cx="232" cy="206" r="9"/><circle class="pin b3" cx="170" cy="262" r="9"/></g><g class="fly"><path d="M-20-13 20 0-20 13-12 0z" fill="#fff" stroke="none"/><path d="M-20 13-12 0H20z" fill="#cfe6ff" stroke="none"/></g></svg>';

export function lineChart(a, t, cm, R, la = 'Sign-ups') {
  const m = Math.max(1, ...a, ...(t || [])) * 1.12;
  const X = i => ((i + 0.5) / 12) * 1000;
  const Y = v => 300 - (v / m) * 300;
  const path = (v, n) =>
    v
      .slice(0, n)
      .map((y, i) =>
        i
          ? `C${(X(i - 1) + X(i)) / 2} ${Y(v[i - 1])} ${(X(i - 1) + X(i)) / 2} ${Y(y)} ${X(i)} ${Y(y)}`
          : `M${X(0)} ${Y(y)}`,
      )
      .join('');
  const n = cm + 1;
  const st = 10 ** Math.floor(Math.log10(m));
  const gs = [2, 1, 0.5].map(k => k * st).find(k => m / k >= 2) || st / 2;
  return `<div class="ln2">${[...Array(Math.floor(m / gs) + 1)].map((_, i) => `<div class="gy" style="bottom:${((i * gs) / m) * 100}%">${i ? `<span>${formatNumber(i * gs)}</span>` : ''}</div>`).join('')}<svg viewBox="0 0 1000 300" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="lg1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#037ef3" stop-opacity=".34"/><stop offset="1" stop-color="#037ef3" stop-opacity="0"/></linearGradient></defs>${n > 1 ? `<path class="fa" d="${path(a, n)}L${X(n - 1)} 300L${X(0)} 300Z" fill="url(#lg1)" stroke="none"/>` : ''}${t ? `<path class="fa" d="${path(t, 12)}" stroke="#f48924" stroke-width="2.5" stroke-dasharray="2 7"/>` : ''}${n > 1 ? `<path class="dr1" pathLength="1" d="${path(a, n)}" stroke="#037ef3" stroke-width="3.5" style="--len:1;stroke-dasharray:1"/>` : ''}</svg>${MONTHS.map(
    (k, i) =>
      `<button type="button" class="hv${i < 2 ? ' l' : i > 9 ? ' r' : ''}" style="left:${(i / 12) * 100}%;width:${100 / 12}%" aria-label="${k}: ${la} ${a[i]}${t ? ', target ' + t[i] : ''}"><em>${k}</em>${i < n ? `<i style="top:${Y(a[i]) / 3}%"></i>` : ''}<span class="tip"><b>${k}</b><div><span>${la}</span><span>${i < n ? formatNumber(a[i]) : 'No data'}</span></div>${t ? `<div><span>Target</span><span>${formatNumber(t[i])}</span></div>` : ''}${R.map(
        r => [r.p.name, sumWeeks(weeksOf(state.term, r.p.id), 1, i + 1)],
      )
        .filter(x => x[1])
        .sort((x, y) => y[1] - x[1])
        .slice(0, 3)
        .map(
          x =>
            `<div style="opacity:.8"><span>${escapeHtml(x[0])}</span><span>${formatNumber(x[1])}</span></div>`,
        )
        .join('')}</span></button>`,
  ).join('')}</div>`;
}

export const showMoreButton = (n, m, a) =>
  n > m
    ? `<div style="padding:16px 0;text-align:center"><button class="b" data-a="${a}">Show ${Math.min(60, n - m)} more</button></div>`
    : '';

export function tableHtml(h, rows) {
  return `<table class="stk"><thead><tr>${h.map(([t, n]) => `<th${n ? ' class="num"' : ''}>${t}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((c, i) => `<td data-l="${h[i][0]}"${h[i][1] ? ' class="num"' : ''}><span>${c}</span></td>`).join('')}</tr>`).join('')}</tbody></table>`;
}
