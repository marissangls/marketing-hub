import { GLOBE, avatar, lineChart, progressRing } from '../components/ui.js';
import { CONVERSION_LABEL, MONTHS } from '../core/constants.js';
import { formatDate, termName, termOf, today } from '../core/dates.js';
import { $, escapeHtml } from '../core/dom.js';
import { formatNumber, percent } from '../core/format.js';
import { state } from '../core/state.js';
import { dealsOf, isFollowUpDue, leadTerm, sourceGroup } from '../leads/model.js';
import { isPhysicalActivity } from './activities.js';
import { sumWeeks, weeksOf } from './targets.js';
import { getProduct, productColor, sellableProducts } from '../products/model.js';

export function drawOverview() {
  if (state.productsReady && !state.products.length) {
    $('ov').innerHTML =
      state.level === 4
        ? '<div class="pn empty"><h2>Set up the hub</h2><p>This adds the 8 products, all message templates, the 26.27 weekly numbers and the Instagram numbers. It contains no personal data.</p><button class="b p" data-a="starter">Load starter data</button><p id="stm"></p></div>'
        : '<div class="pn empty"><h2>Not set up yet</h2><p>The superadmin still needs to load the products.</p></div>';
    return;
  }
  const R = sellableProducts()
    .map(p => {
      const w = weeksOf(state.term, p.id);
      return { p, t: sumWeeks(w, 0), a: sumWeeks(w, 1), c: sumWeeks(w, 2) };
    })
    .filter(r => r.t || r.a || r.c);
  const A = R.reduce((s, r) => s + r.a, 0);
  const wt = R.filter(r => r.t);
  const ta = wt.reduce((s, r) => s + r.a, 0);
  const tg = wt.reduce((s, r) => s + r.t, 0);
  const all = [...state.leads.values()];
  const due = all.filter(l => l.next && l.next <= today() && !l.dnc).length;
  const nw = all.filter(l => !l.dnc && dealsOf(l).some(e => e[1].s === 'baru')).length;
  const con = [...state.content.values()].filter(c => c.term === state.term);
  const ac = [...state.activities.values()].filter(c => isPhysicalActivity(c) && c.term === state.term);
  const dl5 = all
    .filter(l => isFollowUpDue(l) && !l.dnc)
    .sort((a, b) => a.next.localeCompare(b.next))
    .slice(0, 6);
  const cm =
    state.term === termOf(today())
      ? (new Date().getMonth() + 11) % 12
      : state.term < termOf(today())
        ? 11
        : -1;
  const ma = MONTHS.map((_, i) => R.reduce((q, r) => q + sumWeeks(weeksOf(state.term, r.p.id), 1, i + 1), 0));
  const mtg = MONTHS.map((_, i) =>
    R.reduce((q, r) => q + sumWeeks(weeksOf(state.term, r.p.id), 0, i + 1), 0),
  );
  const gap = wt.filter(r => r.a < r.t).sort((a, b) => b.t - b.a - (a.t - a.a))[0];
  const best = cm >= 0 ? ma.indexOf(Math.max(...ma)) : -1;
  const pct = tg ? Math.round((ta / tg) * 100) : 0;
  const fin = ac.filter(a => a.status === 'Finished').length;
  const by = {};
  all.forEach(l =>
    dealsOf(l).forEach(([, d]) => {
      if (d.at && d.by && termOf(d.at) === state.term) (by[d.by] ??= new Set()).add(l.id);
    }),
  );
  const tp = Object.entries(by)
    .map(([k, v]) => [k, v.size])
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4);
  $('ov').innerHTML =
    `<div class="top"><div class="hero">${GLOBE}<span>Sign-ups, term ${termName(state.term)}</span><div class="big" data-n="${A}">${formatNumber(A)}</div><div class="ms"><div><b>${cm >= 0 ? formatNumber(ma[cm]) : '-'}</b><span>this month</span></div><div><b>${best >= 0 && ma[best] ? MONTHS[best] : '-'}</b><span>best month</span></div></div>${R.length || state.level < 2 ? '<a class="b" href="#targets">View targets</a>' : '<button class="b" data-a="xls">Import Excel</button>'}</div>
 <div class="gau"><b>Target reached</b><svg viewBox="0 0 220 122" aria-hidden="true"><path d="M20 110a90 90 0 0 1 180 0" stroke="#f85a4030"/><path class="ga" d="M20 110a90 90 0 0 1 180 0" stroke="#f85a40" style="--len:283;stroke-dasharray:283;stroke-dashoffset:${283 - 2.83 * Math.min(100, pct)}"/></svg><div class="num" data-n="${pct}" data-s="%">${pct}%</div><p>${!tg ? 'No targets set for this term yet.' : gap ? `<b>${escapeHtml(gap.p.name)}</b> has the biggest gap, ${formatNumber(gap.t - gap.a)} sign-ups short of its target.` : 'Every product with a target has reached it.'}</p></div>
 <div class="sm"><a href="#leads" data-a="due"><b data-n="${due}">${formatNumber(due)}</b>Follow-ups due</a><a href="#leads" data-a="fresh"><b data-n="${nw}">${formatNumber(nw)}</b>Leads not contacted</a></div></div>` +
    (R.length
      ? `<div class="pn"><div class="row sp"><h2>Sign-ups per product</h2><span class="mut">Select one to see its weeks</span></div><div class="pcs">${R.map(({ p, t, a, c }, i) => `<button class="pc" data-a="pgo" data-id="${escapeHtml(p.id)}" style="--c:${productColor(p)};--i:${i}"><span class="nm">${escapeHtml(p.name)}<span>${t ? percent(a, t) : ''}</span></span><big>${formatNumber(a)}</big><span class="bar" style="display:block"><i style="width:${t ? Math.min(100, (a / t) * 100) : 0}%"></i></span><small>${t ? 'Target ' + formatNumber(t) : 'No target set'}${c ? `<br>${percent(c, a)} ${CONVERSION_LABEL[p.id] || CONVERSION_LABEL[p.kind] || 'converted'}` : ''}</small></button>`).join('')}</div></div>
 <div class="half"><div class="pn"><div class="row sp"><h2>Sign-ups per month</h2><div class="lg"><span><i style="--c:var(--brand)"></i>Achieved</span><span><i style="--c:#f48924"></i>Target</span></div></div>${lineChart(ma, mtg, cm, R)}</div>`
      : '<div class="half"><div class="pn empty"><h2>No numbers for this term yet</h2><p>Import the Marketing Coordination Tools workbook, or type the weekly targets yourself.</p><a class="b" href="#targets">Open targets</a></div>') +
    `<div class="pn"><h2>To follow up</h2>${
      dl5.length
        ? dl5
            .slice(0, 5)
            .map(
              l =>
                `<div class="item"><div class="who">${avatar(l.name)}<div><button class="lk" data-a="open" data-id="${escapeHtml(l.id)}">${escapeHtml(l.name)}</button><div class="mut">Due ${formatDate(l.next)}</div></div></div>${l.phone ? `<button class="b wa" data-a="chat" data-id="${escapeHtml(l.id)}">Chat</button>` : ''}</div>`,
            )
            .join('')
        : `<p class="mut" style="margin-top:8px">${state.leads.size ? 'Nobody is due today.' : 'Follow-ups appear here once you have leads.'}</p>`
    }</div></div>
 <div class="half" style="grid-template-columns:repeat(auto-fit,minmax(min(300px,100%),1fr))"><div class="pn"><h2>Most active on chat</h2>${tp.length ? tp.map(([k, v]) => `<div class="item"><div class="who">${avatar(k)}<b>${escapeHtml(k)}</b></div><span class="mut">${formatNumber(v)} people contacted</span></div>`).join('') : '<p class="mut" style="margin-top:8px">Contacts logged this term appear here.</p>'}</div><div class="pn"><h2>Campaign work</h2><div class="item"><div class="who">${progressRing(fin, ac.length)}<div><a class="lk" href="#activities">Physical activities finished</a><div class="mut">${fin} of ${ac.length}</div></div></div></div><div class="item"><div><a class="lk" href="#content">Content posted</a><div class="mut">Term ${termName(state.term)}</div></div><b style="font-size:26px" data-n="${con.length}">${formatNumber(con.length)}</b></div></div></div>`;
}

export function drawInsights() {
  const p = $('ip').value;
  const a = [...state.leads.values()].filter(l => leadTerm(l) === state.term && (!p || l.deals?.[p]));
  const c = p ? productColor(getProduct(p)) : 'var(--brand)';
  const top = (t, f) => {
    const m = {};
    for (const l of a) {
      for (const v of [f(l)].flat()) {
        if (v && !/^(-|others?|no concern)$/i.test(v)) {
          const k = v.trim();
          const q = k.toLowerCase();
          m[q] ??= [k, 0];
          m[q][1]++;
        }
      }
    }
    const r = Object.values(m)
      .sort((x, y) => y[1] - x[1])
      .slice(0, 5);
    return `<div style="--c:${c}"><h3>${t}</h3>${r.map(([k, v]) => `<div class="ln"><div><span>${escapeHtml(k)}</span><b>${v}</b></div><i style="width:${(v / r[0][1]) * 100}%"></i></div>`).join('') || '<p class="mut">No data yet.</p>'}</div>`;
  };
  $('ins').innerHTML = a.length
    ? `<p class="mut" style="margin:4px 0 16px">Based on ${formatNumber(a.length)} leads in this database for term ${termName(state.term)}.</p><div class="ins">${top('Where they heard about us', l => (l.src ? sourceGroup(l.src) : ''))}${top('Biggest concerns', l => [l.concern, l.concern2])}${top('Majors', l => l.major)}${top('Batch', l => l.batch)}${top('Universities', l => l.campus)}${top('Interests', l => l.interest)}</div>`
    : '<p class="mut" style="margin-top:8px">Import or add leads to see top universities, majors, channels and concerns.</p>';
}
