import { errorMessage } from '../core/database.js';
import { closeDialog, dialogHeader, showDialog } from '../core/dialog.js';
import { $, escapeHtml } from '../core/dom.js';
import { formatPhone, isUnusualPhone, niceName, wait } from '../core/format.js';
import { state } from '../core/state.js';
import { toast } from '../core/toast.js';
import { knownLeads, parsePaste, upsertLead } from './people.js';
import { checkedValues, productCheckboxes } from '../leads/dialogs.js';

export function openPasteImport() {
  state.dialog = { k: 'import' };
  showDialog(
    dialogHeader('Paste from Sheets') +
      `<p>Select the rows in Google Sheets or Excel, copy, and paste below. With the header row included, major, batch, source, status and concerns are recognised too.</p><label class="f">Data<textarea id="i-t" rows="6"></textarea></label><div><b style="font-size:14px">Interested in (leave empty if undecided)</b>${productCheckboxes('i-d', [])}</div><label class="f">Source (optional)<input id="i-r" maxlength="120"></label><div id="i-v"></div><button class="b p" data-a="doimp" id="i-go" disabled>Import</button>`,
  );
}

export let pastedPeople = [];

export function previewPaste() {
  pastedPeople = parsePaste($('i-t').value);
  const n = s => pastedPeople.filter(o => o.st === s).length;
  const S = { baru: 'New', ada: 'Already here', dobel: 'Duplicate', skip: 'Skipped' };
  $('i-v').innerHTML = pastedPeople.length
    ? `<p style="margin-bottom:8px"><b>${n('baru')} new leads</b>, ${n('ada')} already here, ${n('dobel')} duplicates, ${n('skip')} rows skipped</p><div class="pv" tabindex="0"><table><tr><th>Name<th>Number<th>Status</tr>${pastedPeople
        .slice(0, 300)
        .map(
          o =>
            `<tr><td>${escapeHtml(niceName(o.name))}<td>${o.phone ? escapeHtml(formatPhone(o.phone)) : '-'}<td>${S[o.st]}${isUnusualPhone(o.phone) ? ' <span class="warn">check number</span>' : ''}</tr>`,
        )
        .join('')}</table></div>`
    : '';
  const k = n('baru') + n('ada');
  const b = $('i-go');
  b.disabled = !k;
  b.textContent = k ? `Import ${k} rows` : 'Import';
}

export async function runPasteImport() {
  if (state.busy) return;
  if (!state.leadsReady) return toast('Still loading, please wait a moment.');
  previewPaste();
  const ids = checkedValues('i-d');
  const sr = $('i-r').value.trim();
  const todo = pastedPeople.filter(o => o.st === 'baru' || o.st === 'ada');
  const b = $('i-go');
  let i = 0;
  let a = 0;
  let m = 0;
  state.busy = true;
  b.disabled = true;
  knownLeads.clear();
  try {
    for (const o of todo) {
      const r = await upsertLead(
        { ...o, ps: [...new Set([...ids, ...o.ps])], src: o.src || sr },
        'Imported from Sheets',
      );
      if (r === 'new') a++;
      else if (r === 'merged') m++;
      if ($('i-go')) $('i-go').textContent = `Saving ${++i} of ${todo.length}`;
      await wait(120);
    }
    closeDialog();
    toast(`${a} new leads added${m ? `, ${m} existing leads updated` : ''}`);
  } catch (e) {
    toast(`${a} leads saved before it stopped. ` + errorMessage(e));
    if ($('i-t')) previewPaste();
  } finally {
    state.busy = false;
  }
}
