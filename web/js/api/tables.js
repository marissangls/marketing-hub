// Live copies of the database tables, and safe writes to them.
import { applyPatch, mergeHistory, mergeRecord } from './merge.js';
import { supabase } from './supabase.js';

const tables = {};

const toMember = row => ({
  name: row.name,
  fn: row.fn,
  pos: row.pos,
  lead: !!row.lead,
  team: row.team || '',
  active: row.active,
  email: row.email,
  fresh: row.must_change,
  uid: row.id,
});

const toRecord = (name, row) => (name === 'members' ? toMember(row) : row.data);

function toError(error) {
  const refused = ['42501', 'PGRST301', '23514'].includes(error?.code);
  return { code: refused ? 'invalid_argument' : 'unavailable', message: error?.message || '' };
}

function openTable(name) {
  if (tables[name]) return tables[name];
  const table = { records: new Map(), listeners: [], isLoaded: false, onProblem: null };
  tables[name] = table;

  let frame;
  table.notify = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const records = [...table.records].map(([id, record]) => ({ ...record, id }));
      table.listeners.forEach(listener => listener(records, table.isLoaded));
    });
  };

  // Supabase returns at most 1,000 rows at a time
  table.load = async () => {
    const records = new Map();
    let lastId = '';
    for (;;) {
      let request = supabase.from(name).select('*').order('id').limit(1000);
      if (lastId) request = request.gt('id', lastId);
      const { data, error } = await request;
      if (error) throw error;
      data.forEach(row => records.set(row.id, toRecord(name, row)));
      if (data.length < 1000) break;
      lastId = data.at(-1).id;
    }
    table.records = records;
    table.isLoaded = true;
    table.notify();
  };

  let retryTimer;
  const loadWithRetry = (attempt = 0) => {
    clearTimeout(retryTimer);
    return table.load().catch(error => {
      console.warn('hub', name, error?.code, error?.message);
      if (attempt === 4) table.onProblem?.(toError(error));
      retryTimer = setTimeout(loadWithRetry, attempt < 4 ? 1500 * (attempt + 1) : 15000, attempt + 1);
    });
  };

  supabase
    .channel('t-' + name)
    .on('postgres_changes', { event: '*', schema: 'public', table: name }, change => {
      if (change.eventType === 'DELETE') table.records.delete(change.old.id);
      else table.records.set(change.new.id, toRecord(name, change.new));
      table.notify();
    })
    .subscribe(status => status === 'SUBSCRIBED' && loadWithRetry());
  loadWithRetry();

  // live updates can be missed while the tab sleeps, so reload after a minute away
  let hiddenSince = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) hiddenSince = Date.now();
    else if (Date.now() - hiddenSince > 60000) loadWithRetry();
  });
  return table;
}

export function watchTable(name, listener, onProblem) {
  const table = openTable(name);
  table.listeners.push(listener);
  table.onProblem = onProblem;
  if (table.isLoaded) table.notify();
}

export const reloadTable = name => tables[name]?.load();

/** A handle to one record. It remembers how the record looked now, to merge changes later. */
export function openRecordRef(path) {
  const [name, id] = path.split('/');
  const table = openTable(name);
  const before = table.records.get(id);

  // reads the newest version, applies `change`, and only writes if nobody was faster
  async function write(change, isNew) {
    let lastSeen = null;
    for (let attempt = 0; attempt < 8; attempt++) {
      let row = null;
      if (!isNew || attempt) {
        const result = await supabase.from(name).select('data,updated_at').eq('id', id).maybeSingle();
        if (result.error) throw toError(result.error);
        row = result.data;
      }
      // unchanged since the last try, so it was refused rather than overtaken
      if (row && row.updated_at === lastSeen) throw { code: 'invalid_argument' };
      const data = change(row?.data);
      const request = row
        ? supabase.from(name).update({ data }).eq('id', id).eq('updated_at', row.updated_at)
        : supabase.from(name).insert({ id, data });
      const { data: written, error } = await request.select('id');
      if (error && error.code !== '23505') throw toError(error);
      if (!error && written.length) {
        table.records.set(id, data);
        table.notify();
        return;
      }
      lastSeen = row?.updated_at;
    }
    throw { code: 'unavailable' };
  }

  return {
    set: (data, from = before) =>
      write(newest => (newest && from ? mergeRecord(from, data, newest) : data), !from),
    update: patch =>
      write(newest => {
        if (!newest) throw { code: 'invalid_argument' };
        const data = applyPatch(newest, patch);
        if (patch.hist) data.hist = mergeHistory(before?.hist, patch.hist, newest.hist);
        return data;
      }),
    delete: async () => {
      const { data, error } = await supabase.from(name).delete().eq('id', id).select('id');
      if (error) throw toError(error);
      if (!data.length && table.records.has(id)) throw { code: 'invalid_argument' };
      table.records.delete(id);
      table.notify();
    },
  };
}
