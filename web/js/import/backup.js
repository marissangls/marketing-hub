import { errorMessage, saveRecord } from '../core/database.js';
import { today } from '../core/dates.js';
import { $ } from '../core/dom.js';
import { isValidPhone, wait } from '../core/format.js';
import { state } from '../core/state.js';
import { findDuplicate, signedUpOn } from '../leads/model.js';
import { statusLabel } from '../products/model.js';

export function downloadFile(name, data) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([data]));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  $('bk').textContent = 'File created.';
}

export function downloadLeadsCsv() {
  const c = v => {
    v = String(v ?? '');
    if (/^[=+\-@\t]/.test(v)) v = "'" + v;
    return '"' + v.replaceAll('"', '""') + '"';
  };
  downloadFile(
    `leads-${today()}.csv`,
    '\ufeff' +
      [
        [
          'Name',
          'WhatsApp',
          'Email',
          'University',
          'Major',
          'Batch',
          'Source',
          'Sign-up date',
          'Interest',
          'Concern',
          'Other concern',
          'Nurture',
          'Next follow-up',
          'Do not contact',
          'EXPA',
          'Notes',
          ...state.products.flatMap(p => [p.name, p.name + ' contacted by']),
        ],
        ...[...state.leads.values()].map(l => [
          l.name,
          l.phone,
          l.email,
          l.campus,
          l.major,
          l.batch,
          l.src,
          signedUpOn(l),
          l.interest,
          l.concern,
          l.concern2,
          l.nurture,
          l.next,
          l.dnc ? 'yes' : '',
          l.link,
          l.note,
          ...state.products.flatMap(p =>
            l.deals?.[p.id] ? [statusLabel(p.id, l.deals[p.id].s), l.deals[p.id].by || ''] : ['', ''],
          ),
        ]),
      ]
        .map(r => r.map(c).join(','))
        .join('\r\n'),
  );
}

export const downloadBackup = () =>
  downloadFile(
    `backup-marketing-hub-${today()}.json`,
    JSON.stringify({
      app: 'crm-aiesec-binus',
      v: 2,
      at: new Date().toISOString(),
      products: state.products,
      members: state.members,
      templates: state.templates,
      targets: [...state.targets.values()],
      content: [...state.content.values()],
      activities: [...state.activities.values()],
      config: [
        ...(state.followers ? [{ id: 'main', followers: state.followers }] : []),
        ...state.socialByTerm.values(),
      ],
      leads: [...state.leads.values()],
    }),
  );

export async function restoreBackup(f) {
  if (!state.leadsReady || state.busy || state.level < 4) return;
  let j;
  try {
    j = JSON.parse(await f.text());
    if (j.app !== 'crm-aiesec-binus' || !Array.isArray(j.leads)) throw 0;
  } catch {
    $('bk').textContent = 'This is not a backup from this hub.';
    return;
  }
  const H = {
    products: i => state.products.some(p => p.id === i),
    templates: i => state.templates.some(t => t.id === i),
    targets: i => state.targets.has(i),
    content: i => state.content.has(i),
    activities: i => state.activities.has(i),
    config: i => (i === 'main' ? !!state.followers : state.socialByTerm.has(i.slice(7))),
    leads: (i, x) => state.leads.has(i) || !!findDuplicate(x.phone, null, x),
  };
  state.busy = true;
  let n = 0;
  let s = 0;
  try {
    for (const c in H) {
      for (const x of j[c] || []) {
        const { id, ...b } = x;
        if (
          !/^[\w-]{1,80}$/.test(id) ||
          H[c](id, x) ||
          (c === 'leads' && ((b.phone && !isValidPhone(String(b.phone))) || typeof b.name !== 'string'))
        ) {
          s++;
          continue;
        }
        await saveRecord(c + '/' + id, b);
        n++;
        $('bk').textContent = `Restoring, ${n} records so far`;
        await wait(110);
      }
    }
    $('bk').textContent =
      `Done. ${n} records restored, ${s} skipped because they already exist or are invalid.`;
  } catch (e) {
    $('bk').textContent = `Stopped after ${n} records. ` + errorMessage(e);
  } finally {
    state.busy = false;
  }
}
