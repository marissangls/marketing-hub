// Starts the hub: sign in, then keep a live copy of every table in `state`.
import { signedIn, startSession } from './api/session.js';
import { watchTable } from './api/tables.js';
import { route, scheduleDraw, showConnectionNotice } from './app-shell.js';
import { state } from './core/state.js';
import './events.js';

const byId = records => new Map(records.map(record => [record.id, record]));
const byOrder = (a, b) => (a.order || 0) - (b.order || 0);
const withTitle = record => ({ ...record, title: String(record.title ?? '') });

let connectionLost = false;
let slowTimer;

function watch(name, update) {
  watchTable(
    name,
    (records, isLoaded) => {
      update(records, isLoaded);
      if (connectionLost && isLoaded) {
        connectionLost = false;
        showConnectionNotice('');
      }
      scheduleDraw();
    },
    () => {
      clearTimeout(slowTimer);
      connectionLost = true;
      showConnectionNotice('The connection to the database was lost. Trying again.');
    },
  );
}

async function start() {
  startSession();
  await signedIn;
  setMode();
  route();
  slowTimer = setTimeout(
    () => showConnectionNotice('The data has not loaded yet. Check your connection.'),
    10000,
  );

  watch('leads', (records, isLoaded) => {
    state.leads = byId(
      records.map(lead => ({
        ...lead,
        name: String(lead.name ?? ''),
        phone: String(lead.phone ?? ''),
        deals: lead.deals || {},
      })),
    );
    if (!isLoaded) return;
    state.leadsReady = true;
    clearTimeout(slowTimer);
    if (!connectionLost) showConnectionNotice('');
  });
  watch('products', (records, isLoaded) => {
    state.products = records.sort(byOrder);
    if (isLoaded) state.productsReady = true;
  });
  watch('members', (records, isLoaded) => {
    state.members = records.sort((a, b) => a.name.localeCompare(b.name));
    if (isLoaded) state.membersReady = true;
  });
  watch('templates', records => (state.templates = records.sort(byOrder)));
  watch('targets', records => (state.targets = byId(records)));
  watch('content', records => (state.content = byId(records.map(withTitle))));
  watch('activities', records => (state.activities = byId(records.map(withTitle))));
  watch('config', records => {
    state.instagramStatus = records.find(record => record.id === 'ig-status') || null;
    state.expaStatus = records.find(record => record.id === 'expa-status') || null;
    state.followers = +records.find(record => record.id === 'main')?.followers || 0;
    state.socialByTerm = new Map(
      records.filter(record => record.id.startsWith('social-')).map(record => [record.id.slice(7), record]),
    );
  });
}

start();
