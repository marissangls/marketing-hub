import { openRecordRef } from '../api/tables.js';
import { clone, wait } from './format.js';
import { state } from './state.js';
import { toast } from './toast.js';

export const pendingWrites = {};

export const queueWrite = (path, fn) =>
  (pendingWrites[path] = (pendingWrites[path] || Promise.resolve()).catch(() => {}).then(fn));

export const errorMessage = e =>
  e?.code === 'quota_exceeded'
    ? 'The database is full. Download a backup, then delete old leads.'
    : e?.code === 'invalid_argument'
      ? 'Your position does not have access to save this.'
      : 'Could not save. Check your connection and try again.';

export async function saveRecord(path, data, mode = 'set', from) {
  if (state.viewAs) toast('Saving as superadmin while previewing.');
  const ref = openRecordRef(path);
  return queueWrite(path, async () => {
    for (let i = 0; ; i++) {
      try {
        return await (from ? ref.set(data, from) : ref[mode](data));
      } catch (e) {
        if (i > 6 || !['unavailable', 'resource_exhausted'].includes(e?.code)) throw e;
        await wait(900 * (i + 1) + Math.random() * 500);
      }
    }
  });
}

export const deleteRecord = path => queueWrite(path, () => openRecordRef(path).delete());

export const withoutId = l => {
  const copy = clone(l);
  delete copy.id;
  return copy;
};

export const newId = () => 'l' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
