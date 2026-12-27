import { applyPatch } from '../api/merge.js';
import { errorMessage, saveRecord, withoutId } from '../core/database.js';
import { termOf, toYmd, today } from '../core/dates.js';
import { state } from '../core/state.js';
import { toast } from '../core/toast.js';
import { refreshLeadDialog } from './dialogs.js';
import { generalProduct, getProduct } from '../products/model.js';

export const signedUpOn = l => l.reg || (l.at ? toYmd(new Date(l.at)) : '');

export const leadTerm = l => termOf(signedUpOn(l));

export const dealsOf = l => Object.entries(l.deals || {});

export const memberOptions = x => {
  const a = state.members.filter(m => m.active !== false).map(m => m.name);
  if (x && !a.includes(x)) a.push(x);
  return a.map(n => [n, n]);
};

export const addHistory = (l, t, by) =>
  [{ t, by: by || state.myName || '', at: new Date().toISOString() }, ...(l.hist || [])].slice(0, 60);

export async function updateLead(l, patch, msg) {
  const prev = withoutId(l);
  try {
    await saveRecord('leads/' + l.id, patch, 'update');
    if (msg) {
      toast(msg, () =>
        saveRecord('leads/' + l.id, prev, 'set', applyPatch(prev, patch))
          .then(refreshLeadDialog)
          .catch(e => toast(errorMessage(e))),
      );
    }
    return true;
  } catch (e) {
    toast(errorMessage(e));
    return false;
  }
}

export const sourceGroup = s =>
  /instagram|social media/i.test(s)
    ? 'Instagram and social media'
    : /tiktok/i.test(s)
      ? 'TikTok'
      : /friend|member/i.test(s)
        ? 'Friends and members'
        : /booth|class/i.test(s)
          ? 'Booth and class visits'
          : /partner/i.test(s)
            ? 'University or partner'
            : s;

export const isInTerm = (l, y) => !y || leadTerm(l) === y;

export const isFollowUpDue = l => l.next && l.next <= today();

export const findDuplicate = (d, no, o) =>
  [...state.leads.values()].find(
    l =>
      l.id !== no &&
      ((d && l.phone === d) || (o?.link && l.link === o.link) || (!d && o?.email && l.email === o.email)),
  );

export const makeDeals = (ids, s, by) => {
  const g = generalProduct();
  const k = ids.length ? ids : g ? [g.id] : [];
  return Object.fromEntries(
    k.map(i => [i, { s, by: by || '', at: s === 'baru' ? '' : new Date().toISOString() }]),
  );
};

export async function addDeals(l, nd, note) {
  const fr = Object.fromEntries(Object.entries(nd).filter(([k]) => !l.deals?.[k] && !getProduct(k).general));
  if (!Object.keys(fr).length) return false;
  const g = generalProduct();
  const b = withoutId(l);
  b.deals = { ...b.deals, ...fr };
  if (g) delete b.deals[g.id];
  b.hist = addHistory(
    l,
    note ||
      'Product added: ' +
        Object.keys(fr)
          .map(k => getProduct(k).name)
          .join(', '),
  );
  await saveRecord('leads/' + l.id, b);
  return true;
}

export const blankLead = () => ({
  campus: '',
  major: '',
  batch: '',
  src: '',
  email: '',
  link: '',
  note: '',
  reg: '',
  next: '',
  concern: '',
  concern2: '',
  interest: '',
  nurture: '',
  dnc: false,
});
