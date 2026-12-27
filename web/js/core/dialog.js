import { $, escapeHtml } from './dom.js';
import { state } from './state.js';

export const dialogHeader = t =>
  `<div class="dh"><h2 id="dt">${escapeHtml(t)}</h2><button class="b" data-a="close" type="button">Close</button></div>`;

export const showDialog = h => {
  if (!state.level) return;
  $('dbody').innerHTML = h;
  $('dlg').className = ['open', 'chat'].includes(state.dialog?.k) ? 'dr' : '';
  if (!$('dlg').open) $('dlg').showModal();
  $('dlg').scrollTop = 0;
};

export const closeDialog = () => {
  $('dlg').close();
};

$('dlg').addEventListener('close', () => {
  state.dialog = null;
  $('dbody').innerHTML = '';
});
