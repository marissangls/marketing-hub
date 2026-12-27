import { callAccounts } from '../api/supabase.js';
import { reloadTable } from '../api/tables.js';
import { avatar } from '../components/ui.js';
import { FUNCTION_NAMES, FUNCTIONS, POSITIONS } from '../core/constants.js';
import { closeDialog, dialogHeader, showDialog } from '../core/dialog.js';
import { $, escapeHtml, optionsHtml } from '../core/dom.js';
import { canManage, positionTitle } from '../core/permissions.js';
import { state } from '../core/state.js';
import { toast } from '../core/toast.js';
import { drawProductList } from './setup.js';

export const openGroups = new Map();

export const POSITION_CHOICES = [
  ['staff', 'Staff'],
  ['tl', 'Team leader (TL)'],
  ['mb', 'Functional'],
  ['vp', 'VP'],
  ['admin', 'Superadmin'],
];

export const positionKey = m => (m.pos === 'mb' && m.lead ? 'tl' : m.pos);

export const fromPositionKey = k => (k === 'tl' ? { pos: 'mb', lead: true } : { pos: k, lead: false });

export const allowedPositions = () =>
  POSITION_CHOICES.filter(x => state.level === 4 || POSITIONS[fromPositionKey(x[0]).pos][1] < 3);

export const byName = (a, b) => a.name.localeCompare(b.name);

export const personRow = m =>
  `<div class="tm"><div class="who">${avatar(m.name)}<div><b>${escapeHtml(m.name)}</b><div class="mut">${escapeHtml(positionTitle(m))}${m.active !== false && m.fresh ? ', <span class="wt">waiting for first sign-in</span>' : ''}</div></div></div>${m.uid !== state.userId && canManage(m.pos, m.fn) ? `<button class="b" data-a="person" data-id="${escapeHtml(m.id)}" aria-label="Edit ${escapeHtml(m.name)}">Edit</button>` : ''}</div>`;

export function drawAccounts() {
  $('vas').hidden = state.level !== 4;
  $('newacc').hidden = state.level < 3;
  $('ff').hidden = state.level < 2;
  if (document.activeElement !== $('fo')) $('fo').value = state.followers || '';
  drawProductList();
  drawTeam();
}

export function drawTeam() {
  const on = state.members.filter(m => m.active !== false);
  const q = state.teamQuery.trim().toLowerCase();
  const hit = m => !q || [m.name, m.email, m.team, positionTitle(m)].join(' ').toLowerCase().includes(q);
  const off =
    state.level > 2
      ? state.members.filter(
          m =>
            m.active === false &&
            canManage(m.pos, m.fn) &&
            (!state.teamFunction || m.fn === state.teamFunction) &&
            hit(m),
        )
      : [];
  $('tfs').innerHTML = [['', 'All'], ...FUNCTIONS.map(f => [f, FUNCTION_NAMES[f]])]
    .map(
      ([k, t]) =>
        `<button type="button" data-a="tfn" data-f="${k}" aria-pressed="${state.teamFunction === k}">${t} <span>${on.filter(m => !k || m.fn === k).length}</span></button>`,
    )
    .join('');
  const grp = (k, open, h, n, b) =>
    `<details class="tg" data-g="${escapeHtml(k)}"${q || (openGroups.get(k) ?? open) ? ' open' : ''}><summary>${h}<span class="mut">${n} ${n === 1 ? 'person' : 'people'}</span></summary><div>${b}</div></details>`;
  const out = FUNCTIONS.filter(f => !state.teamFunction || f === state.teamFunction)
    .map(f => {
      const a = on.filter(m => m.fn === f && hit(m)).sort(byName);
      if (!a.length) return '';
      const top = [
        ...a.filter(m => m.pos === 'admin'),
        ...a.filter(m => m.pos === 'vp'),
        ...a.filter(m => m.pos === 'mb' && !m.lead),
      ];
      const rest = a.filter(m => !top.includes(m));
      const tm = new Map();
      for (const m of rest) {
        const t = m.team || '';
        tm.has(t) ? tm.get(t).push(m) : tm.set(t, [m]);
      }
      return grp(
        f,
        !!state.teamFunction || on.length <= 15 || f === state.myFunction,
        FUNCTION_NAMES[f],
        a.length,
        (top.length ? `<div class="tl">${top.map(personRow).join('')}</div>` : '') +
          (tm.size
            ? `<div class="ts">${[...tm]
                .sort((x, y) => !x[0] - !y[0] || x[0].localeCompare(y[0]))
                .map(
                  ([t, l]) =>
                    `<section><h3>${escapeHtml(t || 'No team yet')}</h3>${[...l.filter(m => m.lead), ...l.filter(m => !m.lead)].map(personRow).join('')}</section>`,
                )
                .join('')}</div>`
            : ''),
      );
    })
    .join('');
  $('mems').innerHTML =
    (out ||
      `<div class="empty"><h3>No one found</h3><p>${q ? 'Try another name or team.' : 'No accounts in this function yet.'}</p></div>`) +
    (off.length
      ? grp(
          'off',
          false,
          'Archived',
          off.length,
          `<div class="tl">${off.sort(byName).map(personRow).join('')}</div>`,
        )
      : '');
}

document.addEventListener(
  'toggle',
  e => {
    const g = e.target.dataset?.g;
    if (g && !state.teamQuery) openGroups.set(g, e.target.open);
  },
  true,
);

export const teamNames = f =>
  [
    ...new Set(
      state.members.filter(m => m.team && m.active !== false && (!f || m.fn === f)).map(m => m.team),
    ),
  ].sort();

export const matchTeamName = (t, f) => {
  t = t.trim().replace(/\s+/g, ' ');
  return teamNames(f).find(x => x.toLowerCase() === t.toLowerCase()) || t;
};

export const accountFields = m =>
  `<div class="two"><label class="f">Function<select id="n-f">${optionsHtml(
    (state.level === 4 ? FUNCTIONS : [state.myFunction]).map(f => [f, FUNCTION_NAMES[f]]),
    m.fn,
  )}</select></label><label class="f">Position<select id="n-p">${optionsHtml(allowedPositions(), positionKey(m))}</select></label></div><label class="f" id="n-tl"${['staff', 'tl'].includes(positionKey(m)) ? '' : ' hidden'}>Team<input id="n-t" list="n-ts" maxlength="40" value="${escapeHtml(m.team || '')}" placeholder="For example Content or Branding"><datalist id="n-ts">${teamNames(
    m.fn,
  )
    .map(t => `<option value="${escapeHtml(t)}">`)
    .join('')}</datalist></label>`;

export const readAccountFields = () => {
  const k = $('n-p').value;
  const f = $('n-f').value;
  return {
    fn: f,
    ...fromPositionKey(k),
    team: ['staff', 'tl'].includes(k) ? matchTeamName($('n-t').value, f) : '',
  };
};

export function openPerson(id) {
  const m = state.members.find(x => x.id === id);
  if (!m || !canManage(m.pos, m.fn)) return;
  state.dialog = { k: 'person', id };
  const off = m.active === false;
  showDialog(
    dialogHeader(m.name) +
      `<p class="mut">${escapeHtml(m.email)}${off ? ', archived' : m.fresh ? ', waiting for first sign-in' : ''}</p>${off ? '' : `<form id="uf" class="d" style="padding:0">${accountFields(m)}<button class="b p">Save</button></form>`}<div class="row sp"><button class="b" data-a="resetpw" data-id="${escapeHtml(id)}"${off ? ' hidden' : ''}>Reset password</button><button class="b${off ? '' : ' x'}" data-a="mem" data-id="${escapeHtml(id)}">${off ? 'Activate' : 'Archive'}</button></div>`,
  );
}

export async function submitPerson(e) {
  e.preventDefault();
  const m = state.members.find(x => x.id === state.dialog.id);
  const b = $('uf').querySelector('.p');
  b.disabled = true;
  try {
    await callAccounts('update', { id: m.id, ...readAccountFields() });
    closeDialog();
    toast(m.name + ' updated');
  } catch (x) {
    b.disabled = false;
    toast(x.message);
  }
  reloadTable('members');
}

export const showTemporaryPassword = (n, e, p) => {
  state.dialog = { k: 'pw' };
  showDialog(
    dialogHeader('Account ready') +
      `<p>Send these to ${escapeHtml(n)} privately. The password is shown only once, and they choose their own when they first sign in.</p><div class="fx" style="grid-template-columns:1fr"><div><span>Email</span>${escapeHtml(e)}</div><div><span>Temporary password</span><b style="font-size:20px" id="tpw">${escapeHtml(p)}</b></div></div><div class="row"><button class="b p" data-a="copypw">Copy both</button></div>`,
  );
  state.dialog.txt = `Marketing hub AIESEC in BINUS\nEmail: ${e}\nTemporary password: ${p}`;
};

export function openNewAccount() {
  state.dialog = { k: 'acc' };
  showDialog(
    dialogHeader('New account') +
      `<form id="nf" class="d" style="padding:0"><label class="f">Full name<input id="n-n" required maxlength="60"></label><label class="f">Email<input id="n-e" type="email" required maxlength="160"></label>${accountFields({ fn: state.teamFunction && state.level === 4 ? state.teamFunction : state.myFunction, pos: 'staff' })}<button class="b p">Create account</button></form>`,
  );
}

export async function submitNewAccount(e) {
  e.preventDefault();
  const b = $('nf').querySelector('button');
  const n = $('n-n').value.trim();
  const m = $('n-e').value.trim();
  b.disabled = true;
  try {
    const r = await callAccounts('create', { name: n, email: m, ...readAccountFields() });
    reloadTable('members');
    showTemporaryPassword(n, m, r.password);
  } catch (x) {
    b.disabled = false;
    toast(x.message);
  }
}

export const updateAccount = async (id, o, t) => {
  try {
    await callAccounts('update', { id, ...o });
    toast(t);
  } catch (x) {
    toast(x.message);
  }
  reloadTable('members');
};
