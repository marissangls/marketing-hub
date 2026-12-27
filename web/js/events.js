import { showPasswordForm, signOut } from './api/session.js';
import { callAccounts } from './api/supabase.js';
import { reloadTable } from './api/tables.js';
import { draw, route, scheduleDraw } from './app-shell.js';
import { ACTION_LEVELS } from './core/constants.js';
import { deleteRecord, errorMessage, saveRecord, withoutId } from './core/database.js';
import { closeDialog, dialogHeader, showDialog } from './core/dialog.js';
import { $, escapeHtml } from './core/dom.js';
import { normalizePhone } from './core/format.js';
import { state } from './core/state.js';
import { remember } from './core/storage.js';
import { toast } from './core/toast.js';
import { downloadBackup, downloadLeadsCsv, restoreBackup } from './import/backup.js';
import { openExcelImport, readExcelFile, runExcelImport } from './import/excel.js';
import { openPasteImport, previewPaste, runPasteImport } from './import/paste.js';
import { fillMessage, markAsContacted, openChat, suggestTemplate, updateChatLink } from './leads/chat.js';
import {
  changeStatus,
  openAddLead,
  openLead,
  refreshLeadDialog,
  submitLeadEdit,
  submitNewLead,
} from './leads/dialogs.js';
import { addDeals, addHistory, findDuplicate, makeDeals } from './leads/model.js';
import { drawContent } from './pages/content.js';
import { drawCrossSell } from './pages/cross-sell.js';
import { drawLeadList } from './pages/leads.js';
import { openTemplate, submitTemplate } from './pages/messages.js';
import { openExpaDialog, submitExpa } from './pages/expa.js';
import { recordAnswer } from './pages/ogx-undecided.js';
import { changeStage, drawExchange, openParticipant, submitParticipant } from './pages/ogx.js';
import { openRecord, submitRecord } from './pages/record-dialog.js';
import {
  openInstagramDialog,
  openSocialMonth,
  submitInstagramToken,
  submitSocialMonth,
  syncInstagram,
} from './pages/social.js';
import { openMonth, submitMonth } from './pages/targets.js';
import {
  drawTeam,
  openNewAccount,
  openPerson,
  showTemporaryPassword,
  submitNewAccount,
  submitPerson,
  teamNames,
  updateAccount,
} from './pages/team.js';
import { openProductDialog, submitProduct } from './products/dialog.js';
import { getProduct } from './products/model.js';

export const confirmTwice = (b, t = 'delete') => {
  if (b.dataset.ok) return true;
  b.dataset.ok = 1;
  b.textContent = 'Press again to ' + t;
  return false;
};

export const actions = {
  igopen: openInstagramDialog,
  igsync: async b => {
    b.disabled = true;
    b.textContent = 'Updating';
    await syncInstagram(![...state.content.values()].some(c => c.ig));
    scheduleDraw();
  },
  starter: async b => {
    b.disabled = true;
    $('stm').textContent = 'Loading, about 10 seconds.';
    try {
      if (!window.HUB_STARTER) {
        await new Promise((y, n) => {
          const s = document.createElement('script');
          s.src = 'starter.js';
          s.onload = y;
          s.onerror = n;
          document.head.append(s);
        });
      }
      await restoreBackup(new Blob([JSON.stringify(window.HUB_STARTER)]));
      state.hasAnimated = false;
      scheduleDraw();
      toast($('bk').textContent);
    } catch {
      b.disabled = false;
      toast('Could not load the starter data. Reload and try again.');
    }
  },
  viewas: () => {
    state.viewAs = { pos: $('va-p').value, fn: $('va-f').value };
    location.hash = '#overview';
    draw();
    scrollTo(0, 0);
  },
  simoff: () => {
    state.viewAs = null;
    location.hash = '#team';
    draw();
  },
  add: openAddLead,
  import: openPasteImport,
  xls: openExcelImport,
  close: closeDialog,
  open: b => openLead(b.dataset.id),
  chat: b => openChat(b.dataset.id, b.dataset.p),
  prod: b => openProductDialog(b.dataset.id),
  tpl: b => openTemplate(b.dataset.id),
  rec: b => openRecord(b.dataset.c, b.dataset.id),
  month: b => openMonth(+b.dataset.m),
  smonth: b => openSocialMonth(+b.dataset.m),
  sent: markAsContacted,
  doimp: runPasteImport,
  doxls: runExcelImport,
  csv: downloadLeadsCsv,
  json: downloadBackup,
  pgo: b => {
    $('tp').value = b.dataset.id;
    location.hash = '#targets';
  },
  theme: b => setMode(b.dataset.t),
  menu: () => {
    state.dialog = { k: 'menu' };
    showDialog(dialogHeader('More') + $('mtp').innerHTML);
    setMode();
  },
  due: () => {
    state.productFilter = '';
    for (const i of ['q', 'fp', 'fy']) $(i).value = '';
    $('fs').value = 'due';
  },
  fresh: () => {
    state.productFilter = '';
    for (const i of ['q', 'fp', 'fy']) $(i).value = '';
    $('fs').value = 'baru';
  },
  tile: b => {
    state.productFilter = b.dataset.id;
    state.leadLimit = 60;
    draw();
  },
  more: () => {
    state.leadLimit += 60;
    drawLeadList();
  },
  xmore: () => {
    state.crossSellLimit += 60;
    drawCrossSell();
  },
  cmore: () => {
    state.contentLimit += 60;
    drawContent();
  },
  expa: openExpaDialog,
  gmore: () => {
    state.exchangeLimit += 60;
    drawExchange();
  },
  gstage: b => {
    state.exchangeStage = state.exchangeStage === b.dataset.stage ? '' : b.dataset.stage;
    state.exchangeLimit = 60;
    drawExchange();
  },
  gview: b => {
    state.exchangeView = b.dataset.view;
    state.exchangeLimit = 60;
    drawExchange();
  },
  gstep: b => {
    state.undecidedStep = state.undecidedStep === b.dataset.step ? '' : b.dataset.step;
    state.exchangeLimit = 60;
    drawExchange();
  },
  participant: b => openParticipant(b.dataset.id, b.dataset.p),
  reset: () => {
    state.productFilter = '';
    for (const i of ['q', 'fs', 'fp', 'fy']) $(i).value = '';
    draw();
  },
  copy: async () => {
    try {
      await navigator.clipboard.writeText($('c-m').value);
      toast('Message copied');
      $('c-2').hidden = !$('c-b').value;
    } catch {
      $('c-m').select();
      toast('Press Ctrl+C to copy');
    }
  },
  newacc: openNewAccount,
  person: b => openPerson(b.dataset.id),
  tfn: b => {
    state.teamFunction = b.dataset.f;
    drawTeam();
  },
  signout: signOut,
  chpw: () => {
    if ($('dlg').open) closeDialog();
    showPasswordForm();
  },
  copypw: async () => {
    try {
      await navigator.clipboard.writeText(state.dialog.txt);
      toast('Copied');
    } catch {
      toast('Select the text and copy it');
    }
  },
  resetpw: async b => {
    if (!b.dataset.ok) {
      b.dataset.ok = 1;
      b.textContent = 'Press again to reset';
      return;
    }
    const m = state.members.find(x => x.id === b.dataset.id);
    b.disabled = true;
    try {
      const r = await callAccounts('reset', { id: m.id });
      reloadTable('members');
      showTemporaryPassword(m.name, m.email, r.password);
    } catch (x) {
      b.disabled = false;
      toast(x.message);
    }
  },
  mem: async b => {
    const m = state.members.find(x => x.id === b.dataset.id);
    if (m.active !== false && !confirmTwice(b, 'archive')) return;
    if ($('dlg').open) closeDialog();
    return updateAccount(
      m.id,
      { active: m.active === false },
      m.name + (m.active === false ? ' can sign in again' : ' can no longer sign in'),
    );
  },
  delrec: async b => {
    if (!confirmTwice(b)) return;
    const c = state.dialog.k === 'tpl' ? 'templates' : state.dialog.c;
    const id = state.dialog.id;
    const o =
      c === 'templates'
        ? state.templates.find(t => t.id === id)
        : (c === 'content' ? state.content : state.activities).get(id);
    const p = withoutId(o);
    try {
      await deleteRecord(c + '/' + id);
      closeDialog();
      toast('Deleted', () => saveRecord(c + '/' + id, p).catch(e => toast(errorMessage(e))));
    } catch (e) {
      toast(errorMessage(e));
    }
  },
  undeal: async b => {
    const l = state.leads.get(state.dialog.id);
    const x = withoutId(l);
    const p = withoutId(l);
    delete x.deals[b.dataset.p];
    if (!Object.keys(x.deals).length) x.deals = makeDeals([], 'baru', '');
    x.hist = addHistory(l, 'Product removed: ' + getProduct(b.dataset.p).name);
    try {
      await saveRecord('leads/' + l.id, x);
      refreshLeadDialog();
      toast('Product removed from this lead', () =>
        saveRecord('leads/' + l.id, p, 'set', x)
          .then(refreshLeadDialog)
          .catch(e => toast(errorMessage(e))),
      );
    } catch (e) {
      toast(errorMessage(e));
    }
  },
  del: async b => {
    if (!confirmTwice(b)) return;
    const l = state.leads.get(state.dialog.id);
    const p = withoutId(l);
    try {
      await deleteRecord('leads/' + l.id);
      closeDialog();
      toast(l.name + ' deleted', () => saveRecord('leads/' + l.id, p).catch(e => toast(errorMessage(e))));
    } catch (e) {
      toast(errorMessage(e));
    }
  },
};

document.addEventListener('click', e => {
  if (
    (e.target === $('dlg') && ['menu', 'open'].includes(state.dialog?.k)) ||
    e.target.closest('#dlg a[href^="#"]')
  ) {
    closeDialog();
  }
  const b = e.target.closest('[data-a]');
  if (b && !b.disabled) {
    if (state.level < (ACTION_LEVELS[b.dataset.a] || 0)) toast('Your position does not have access to this.');
    else actions[b.dataset.a]?.(b);
  }
  const g = e.target.closest('#c-go');
  if (g && g.href) $('c-2').hidden = false;
});

document.addEventListener('submit', e => {
  const f = {
    igf: submitInstagramToken,
    nf: submitNewAccount,
    uf: submitPerson,
    af: submitNewLead,
    of: submitLeadEdit,
    pf: submitProduct,
    tf: submitTemplate,
    rf: submitRecord,
    gform: submitParticipant,
    exform: submitExpa,
    gf: submitMonth,
    sf: submitSocialMonth,
    ff: async v => {
      v.preventDefault();
      try {
        await saveRecord('config/main', { followers: Math.max(1, Math.round(+$('fo').value)) });
        toast('Followers saved');
      } catch (x) {
        toast(errorMessage(x));
      }
    },
  }[e.target.id];
  f?.(e);
});

document.addEventListener('input', e => {
  const i = e.target.id;
  if (i === 'tq') {
    state.teamQuery = e.target.value;
    drawTeam();
  } else if (i === 'q') {
    state.leadLimit = 60;
    drawLeadList();
  } else if (i === 'gq') {
    state.exchangeLimit = 60;
    drawExchange();
  } else if (i === 'c-m') {
    state.dialog.edited = true;
    updateChatLink();
  } else if (i === 'i-t') previewPaste();
  else if (i === 'a-p') {
    const o = findDuplicate(normalizePhone(e.target.value));
    const w = $('a-w');
    w.hidden = !o;
    if (o) w.textContent = `Already saved as ${o.name}. Saving adds the product to that lead.`;
  }
});

document.addEventListener('change', e => {
  const t = e.target;
  const i = t.id;
  if (['fs', 'fp', 'fy', 'so'].includes(i)) {
    state.leadLimit = 60;
    draw();
  } else if (['gy', 'gm'].includes(i)) {
    state.exchangeLimit = 60;
    draw();
  } else if (t.dataset.preference) recordAnswer(t.dataset.preference, t.value);
  else if (t.dataset.stageLead) changeStage(t.dataset.stageLead, t.dataset.p, t.value);
  else if (['xt', 'xf', 'xs'].includes(i)) {
    state.crossSellLimit = 60;
    draw();
  } else if (['tp', 'cp', 'cs', 'ap', 'as', 'ip'].includes(i)) {
    state.contentLimit = 60;
    draw();
  } else if (i === 'term') {
    state.term = t.value;
    draw();
  } else if (i === 'n-p') $('n-tl').hidden = !['staff', 'tl'].includes(t.value);
  else if (i === 'n-f') {
    $('n-ts').innerHTML = teamNames(t.value)
      .map(x => `<option value="${escapeHtml(x)}">`)
      .join('');
  } else if (i === 'c-l') {
    state.messageLanguage = t.value;
    remember('crm-lang', state.messageLanguage);
    state.dialog.edited = false;
    fillMessage();
  } else if (i === 'c-t') {
    state.dialog.edited = false;
    fillMessage();
  } else if (i === 'c-p') {
    const l = state.leads.get(state.dialog.id);
    if (!state.dialog.edited) $('c-t').value = suggestTemplate(l, t.value);
    fillMessage();
  } else if (i === 'c-b') fillMessage();
  else if (i === 'x-f') readExcelFile(t.files[0]);
  else if (t.dataset.deal) changeStatus(t.dataset.deal, t.value);
  else if (t.dataset.addp && t.value) {
    const l = state.leads.get(state.dialog.id);
    addDeals(l, makeDeals([t.value], 'baru', ''))
      .then(() => {
        refreshLeadDialog();
        toast('Product added');
      })
      .catch(x => toast(errorMessage(x)));
  } else if (i === 'rs' && t.files[0]) {
    restoreBackup(t.files[0]);
    t.value = '';
  }
});

addEventListener('hashchange', route);
