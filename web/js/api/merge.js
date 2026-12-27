// Two people can edit the same record. These helpers put only this person's
// changes on top of the newest version, so nobody overwrites anyone else.
const isObject = x => x && typeof x === 'object' && !Array.isArray(x);

const sortKeys = (_, value) =>
  isObject(value)
    ? Object.fromEntries(
        Object.keys(value)
          .sort()
          .map(key => [key, value[key]]),
      )
    : value;

const toText = value => JSON.stringify(value, sortKeys);

/** Adds a patch to a record, going into nested objects. */
export function applyPatch(record, patch) {
  const result = { ...record };
  for (const key in patch) {
    result[key] = isObject(patch[key])
      ? applyPatch(isObject(result[key]) ? result[key] : {}, patch[key])
      : patch[key];
  }
  return result;
}

/** History is a list: keep everyone's new entries, and drop only what I removed. */
export function mergeHistory(before = [], mine = [], newest = []) {
  const beforeSet = new Set(before.map(toText));
  const mineSet = new Set(mine.map(toText));
  const newestSet = new Set(newest.map(toText));
  const added = mine.filter(x => !beforeSet.has(toText(x)) && !newestSet.has(toText(x)));
  const kept = newest.filter(x => !beforeSet.has(toText(x)) || mineSet.has(toText(x)));
  return [...added, ...kept].slice(0, 60);
}

/** Three-way merge: what changed from `before` to `mine`, applied to `newest`. */
export function mergeRecord(before, mine, newest) {
  const result = { ...newest };
  for (const key of new Set([...Object.keys(before), ...Object.keys(mine)])) {
    if (toText(before[key]) === toText(mine[key])) continue;
    if (!(key in mine)) delete result[key];
    else if (key === 'hist') result[key] = mergeHistory(before[key], mine[key], newest[key]);
    else if (isObject(mine[key]) && isObject(newest[key])) {
      result[key] = mergeRecord(isObject(before[key]) ? before[key] : {}, mine[key], newest[key]);
    } else result[key] = mine[key];
  }
  return result;
}
