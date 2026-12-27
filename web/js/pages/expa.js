// Update leads and exchange stages from EXPA. The token is used once and never stored.
import { callFunction } from '../api/supabase.js';
import { reloadTable } from '../api/tables.js';
import { dialogHeader, showDialog } from '../core/dialog.js';
import { $, escapeHtml } from '../core/dom.js';
import { formatNumber } from '../core/format.js';
import { state } from '../core/state.js';

let token = '';

export const mayUpdateFromExpa = () =>
  state.level === 4 || (state.level >= 2 && ['Marketing', 'OGX'].includes(state.myFunction));

export function drawExpaStatus() {
  const status = state.expaStatus;
  $('gexpa').hidden = !mayUpdateFromExpa();
  $('gexpat').textContent = status?.at
    ? `Last updated from EXPA ${new Date(status.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} by ${status.by}`
    : 'Not updated from EXPA yet';
}

export function openExpaDialog() {
  token = '';
  state.dialog = { k: 'expa' };
  showDialog(
    `${dialogHeader('Update from EXPA')}<ol style="margin:0;padding-left:20px;display:grid;gap:6px">
      <li>Open <a href="https://xtract.aiesec.net" target="_blank" rel="noopener" style="color:var(--link)">Xtract</a> and sign in with AIESEC.</li>
      <li>Paste <b>https://expa.aiesec.org/people</b> as the EXPA URL and choose <b>Generate JavaScript Code</b>.</li>
      <li>Choose <b>Copy Code</b> and paste all of it here. The hub finds the token in it.</li></ol>
    <p class="mut">The token is your EXPA access and lasts 2 hours. The hub uses it for this update only and does not keep it. Do not send it in chat.</p>
    <form id="exform" class="d" style="padding:0"><label class="f">Code or token from Xtract<input id="ex-token" type="password" autocomplete="off" spellcheck="false" required></label><p id="ex-note" class="mut" role="status"></p><button class="b p">Check EXPA</button></form>`,
  );
}

const count = (number, word) => `<b>${formatNumber(number)}</b> ${word}`;

function setWaiting(button, isWaiting, label) {
  button.disabled = isWaiting;
  button.textContent = label;
}

export async function submitExpa(event) {
  event.preventDefault();
  const button = $('exform').querySelector('.p');
  const note = $('ex-note');
  const isPreview = !token;
  if (isPreview) token = $('ex-token').value.trim();
  setWaiting(button, true, isPreview ? 'Reading EXPA, up to 2 minutes' : 'Saving, up to 2 minutes');
  try {
    const result = await callFunction('expa', { token, preview: isPreview });
    if (!note.isConnected) return;
    if (isPreview) {
      $('ex-token').closest('label').hidden = true;
      $('ex-token').required = false;
      $('ex-token').value = '';
      note.innerHTML = `EXPA has ${count(result.people, 'sign-ups')} and ${count(result.applications, 'applications')} this term. Saving adds ${count(result.added, 'new leads')} and updates ${count(result.updated, 'existing ones')}. Names, notes and anything else typed in the hub stay as they are.`;
      if (result.added + result.updated) setWaiting(button, false, 'Save to the hub');
      else setWaiting(button, true, 'Everything is up to date');
      return;
    }
    token = '';
    await Promise.all([reloadTable('leads'), reloadTable('config')]);
    note.innerHTML = `Done. ${count(result.added, 'leads added')}, ${count(result.updated, 'updated')}${result.skipped ? `. ${count(result.skipped, 'were being edited and will follow next time')}` : ''}.`;
    setWaiting(button, true, 'Saved');
  } catch (error) {
    token = '';
    if (!note.isConnected) return;
    $('ex-token').closest('label').hidden = false;
    $('ex-token').required = true;
    $('ex-token').value = '';
    note.innerHTML = `<span class="warn">${escapeHtml(error.message)}</span>`;
    setWaiting(button, false, 'Check EXPA');
  }
}
