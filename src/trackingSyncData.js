// Flat, independently versioned fields keep one device's note or checkbox
// edit from replacing unrelated changes saved on another device.
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const keyFor = path => JSON.stringify(path);
const membershipArrays = new Set(['days', 'pinnedIds', 'dismissed', 'deleted']);
const membershipKinds = new Set(['favouriteQuotes', 'removedFavouriteQuotes']);

export function flattenTracking(value, kind) {
  const entries = {};
  const walk = (item, path) => {
    const key = keyFor(path);
    if (Array.isArray(item)) {
      const records = item.length > 0 && item.every(entry => entry && typeof entry === 'object' && typeof entry.id === 'string') && new Set(item.map(entry => entry.id)).size === item.length;
      const membership = item.every(entry => typeof entry === 'string') && (membershipArrays.has(path.at(-1)) || (!path.length && membershipKinds.has(kind)));
      if (records || membership) {
        const order = records ? item.map(entry => entry.id) : [...new Set(item)];
        entries[key] = { type: records ? 'records' : 'set', value: order };
        for (const entry of item) walk(records ? entry : true, [...path, records ? entry.id : entry]);
      } else entries[key] = { type: 'value', value: item };
    } else if (item && typeof item === 'object') {
      entries[key] = { type: 'object', value: null };
      for (const [name, child] of Object.entries(item)) walk(child, [...path, name]);
    } else entries[key] = { type: 'value', value: item };
  };
  walk(value, []);
  return entries;
}

export function trackingValue(entries) {
  const read = path => {
    const entry = entries?.[keyFor(path)];
    if (!entry || entry.deleted) return undefined;
    if (entry.type === 'value') return entry.value;
    const children = Object.keys(entries).flatMap(key => {
      const candidate = JSON.parse(key);
      return candidate.length === path.length + 1 && path.every((part, i) => candidate[i] === part) && !entries[key].deleted ? [candidate.at(-1)] : [];
    });
    if (entry.type === 'object') return Object.fromEntries(children.flatMap(name => {
      const value = read([...path, name]);
      return value === undefined ? [] : [[name, value]];
    }));
    const order = [...new Set([...(entry.value ?? []), ...children])].filter(name => children.includes(name));
    if (entry.type === 'set') return order.filter(name => read([...path, name]) === true);
    return order.flatMap(name => { const value = read([...path, name]); return value === undefined ? [] : [value]; });
  };
  return read([]);
}

export function trackingChanges(before, after, kind, clock, revision) {
  const oldEntries = flattenTracking(before, kind), nextEntries = flattenTracking(after, kind);
  return Object.fromEntries([...new Set([...Object.keys(oldEntries), ...Object.keys(nextEntries)])].flatMap(key => {
    if (same(oldEntries[key], nextEntries[key])) return [];
    return [[key, { ...(nextEntries[key] ?? { type: 'value', value: null }), deleted: !nextEntries[key], clock, revision }]];
  }));
}

export function snapshotTracking(value, kind, clock, revision, previousEntries = {}) {
  const next = flattenTracking(value, kind);
  return Object.fromEntries([...new Set([...Object.keys(previousEntries), ...Object.keys(next)])].map(key =>
    [key, { ...(next[key] ?? { type: 'value', value: null }), deleted: !next[key], clock, revision }]));
}

export function mergeTrackingEntries(current, incoming) {
  const merged = { ...current };
  for (const [path, entry] of Object.entries(incoming)) {
    const previous = merged[path];
    if (!previous || entry.clock > previous.clock || (entry.clock === previous.clock && entry.revision > previous.revision)) merged[path] = entry;
  }
  return merged;
}
