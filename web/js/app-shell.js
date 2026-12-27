import { animatePage } from './components/motion.js';
import {
  ACTION_LEVELS,
  ACTIVITY_STATUSES,
  PAGE_ACTIONS,
  PAGE_TITLES,
  POSITIONS,
  STATUS,
  VIEWS,
} from './core/constants.js';
import { termName, termOf, today } from './core/dates.js';
import { $, fillSelect } from './core/dom.js';
import { greeting } from './core/format.js';
import { positionLabel } from './core/permissions.js';
import { state } from './core/state.js';
import { dealsOf, leadTerm } from './leads/model.js';
import { drawActivities } from './pages/activities.js';
import { drawContent } from './pages/content.js';
import { drawCrossSell } from './pages/cross-sell.js';
import { drawLeadList, drawProductTiles } from './pages/leads.js';
import { drawExchange } from './pages/ogx.js';
import { drawMessages } from './pages/messages.js';
import { drawInsights, drawOverview } from './pages/overview.js';
import { drawSocial } from './pages/social.js';
import { drawTargets } from './pages/targets.js';
import { drawAccounts } from './pages/team.js';
import { sellableProducts, statusLabel } from './products/model.js';

export function drawFilters() {
  const now = +termOf(today());
  const ts = new Set([String(now + 1), String(now), state.term]);
  for (const m of [state.targets, state.content, state.activities]) {
    for (const v of m.values()) if (/^\d{4}$/.test(v.term)) ts.add(v.term);
  }
  const ys = [...new Set([...state.leads.values()].map(leadTerm).filter(Boolean))]
    .sort()
    .reverse()
    .map(y => [y, 'Term ' + termName(y)]);
  fillSelect(
    'term',
    [...ts]
      .sort()
      .reverse()
      .map(t => [t, 'Term ' + termName(t)]),
    state.term,
  );
  fillSelect('fy', [['', 'All terms'], ...ys]);
  fillSelect('fs', [
    ['', 'All statuses'],
    ['due', 'Follow-up due'],
    ...Object.keys(STATUS).map(k => [
      k,
      state.productFilter ? statusLabel(state.productFilter, k) : STATUS[k],
    ]),
    ['dnc', 'Do not contact'],
  ]);
  fillSelect('fp', [
    ['', 'Contacted by anyone'],
    ...[
      ...new Set([
        ...state.members.map(m => m.name),
        ...[...state.leads.values()].flatMap(l => dealsOf(l).map(e => e[1].by)).filter(Boolean),
      ]),
    ].map(n => [n, n]),
  ]);
  const pr = sellableProducts().map(p => [p.id, p.name]);
  fillSelect('xt', pr);
  fillSelect('tp', pr);
  fillSelect('ip', [['', 'All products'], ...pr]);
  fillSelect('xf', [['', 'Any product'], ...state.products.map(p => [p.id, p.name])]);
  fillSelect('xs', [
    ['', 'Any status'],
    ...Object.keys(STATUS).map(k => [k, $('xf').value ? statusLabel($('xf').value, k) : STATUS[k]]),
  ]);
  const exchange = sellableProducts().filter(p => p.kind === 'exchange');
  fillSelect('gp', [['', 'All exchange products'], ...exchange.map(p => [p.id, p.name])]);
  fillSelect('gy', [['', 'All terms'], ...ys]);
  const managers = [...state.leads.values()].flatMap(l => dealsOf(l).map(e => e[1].manager)).filter(Boolean);
  fillSelect('gm', [
    ['', 'Any EP manager'],
    ['-', 'Not assigned'],
    ...[...new Set(managers)].sort().map(n => [n, n]),
  ]);
  const ex = m => [...new Set([...m.values()].filter(c => !c.p && c.tag).map(c => c.tag))].map(t => [t, t]);
  fillSelect('cp', [['', 'All products'], ...pr, ...ex(state.content)]);
  fillSelect('ap', [['', 'All products'], ...pr, ...ex(state.activities)]);
  fillSelect('as', [['', 'All statuses'], ...ACTIVITY_STATUSES.map(s => [s, s])]);
}

export function resolveAccess() {
  if (!state.membersReady) return false;
  const m = state.userId && state.members.find(x => x.uid === state.userId);
  state.level = !m || m.active === false ? 0 : POSITIONS[m.pos]?.[1] || 1;
  state.myFunction = m?.fn || 'Marketing';
  if (m) state.myName = m.name;
  state.ownLevel = state.level;
  const own = state.ownLevel === 4 && state.viewAs;
  if (own) {
    state.level = state.viewAs.pos === 'new' ? 0 : POSITIONS[state.viewAs.pos][1];
    state.myFunction = state.viewAs.fn;
  }
  $('sim').hidden = !own;
  if (own) {
    $('simt').textContent =
      state.viewAs.pos === 'new'
        ? 'You are viewing what a new person sees when they open the hub.'
        : 'You are viewing the hub as ' + positionLabel(state.viewAs) + '. Changes you make here are real.';
  }
  $('wh').textContent = m ? m.name + ', ' + positionLabel(m) : '';
  document.body.dataset.lv = state.level;
  return state.level > 0;
}

export function drawGate() {
  $('gate').innerHTML = !state.membersReady
    ? '<div class="sk"></div><div class="sk"></div>'
    : '<div class="pn empty"><h2>Your access has ended</h2><p>Ask the superadmin if you still need this hub.</p></div>';
}

export function draw() {
  const ok = resolveAccess();
  $('gate').hidden = ok;
  $('nav').hidden = $('bot').hidden = !ok;
  $('app').className = ok ? '' : 'solo';
  $('ht').textContent = ok
    ? state.view === 'overview'
      ? greeting()
      : PAGE_TITLES[state.view][0]
    : 'Marketing hub, AIESEC in BINUS';
  $('hs').textContent = ok ? PAGE_TITLES[state.view][1] : '';
  const h = (ok && PAGE_ACTIONS[state.view]) || '';
  if ($('ha')._h !== h) {
    $('ha')._h = h;
    $('ha').innerHTML = h;
  }
  $('term').hidden = !ok || !['overview', 'targets', 'social', 'content', 'activities'].includes(state.view);
  for (const v of VIEWS) $('v-' + v).hidden = !ok || v !== state.view;
  if (!ok) return drawGate();
  $('gate').innerHTML = '';
  drawFilters();
  ({
    overview: () => {
      drawOverview();
      drawInsights();
    },
    leads: () => {
      drawProductTiles();
      drawLeadList();
    },
    'cross-sell': drawCrossSell,
    ogx: drawExchange,
    targets: drawTargets,
    social: drawSocial,
    content: drawContent,
    activities: drawActivities,
    messages: drawMessages,
    team: drawAccounts,
    setup: drawAccounts,
  })[state.view]();
  if (!state.hasAnimated && state.leadsReady && state.productsReady && state.targets.size) {
    state.hasAnimated = true;
    animatePage();
  }
}

export let frame;

export const scheduleDraw = () => {
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(draw);
};

export function route() {
  const h = location.hash.slice(1);
  state.view = VIEWS.includes(h) ? h : 'overview';
  document
    .querySelectorAll('#nav a,#bot a')
    .forEach(a =>
      a.hash === '#' + state.view
        ? a.setAttribute('aria-current', 'page')
        : a.removeAttribute('aria-current'),
    );
  scrollTo(0, 0);
  draw();
  animatePage();
}

{
  const c = document.createElement('style');
  c.textContent =
    [1, 2, 3]
      .map(
        l =>
          Object.entries(ACTION_LEVELS)
            .filter(e => e[1] > l)
            .map(e => `body[data-lv="${l}"] [data-a=${e[0]}]`)
            .join(',') + '{display:none!important}',
      )
      .join('') + 'body:not([data-lv="4"]) label[for=rs]{display:none!important}';
  document.head.append(c);
}

export const showConnectionNotice = t => {
  $('net').hidden = !t;
  $('nett').textContent = t || '';
};
