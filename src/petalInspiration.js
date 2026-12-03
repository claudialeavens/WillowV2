const ENCOURAGEMENT = {
  'Feeling connected': 'Make a little room for connection',
  'Energy & vitality': 'Give your energy a little care',
  'Joy & enjoyment': 'Make space for a spark of joy',
  'Peace of mind': 'Give yourself a moment of peace',
  'Meaning & purpose': 'Take one small step toward what matters',
  'Managing everyday life': 'Lighten your day, one small step at a time',
};
export function nextPetalAction(items, previousId) {
  if (!items.length) return null;
  const previous = items.findIndex(item => item.id === previousId);
  return items[(previous + 1) % items.length];
}
export function inspirePetalAction(item) {
  if (!item) return 'Your saved action items will appear here.';
  return `${ENCOURAGEMENT[item.petal] ?? 'Take one small step for yourself'}: ${item.text}`;
}
export function pinnedPetalIds(rotation) {
  if (Array.isArray(rotation?.pinnedIds)) return [...new Set(rotation.pinnedIds.filter(id => typeof id === 'string' && id))];
  return rotation?.paused && rotation.itemId ? [rotation.itemId] : [];
}
export function primaryPetalPin(rotation) {
  const ids = pinnedPetalIds(rotation);
  return ids.includes(rotation?.itemId) ? rotation.itemId : ids[0] ?? null;
}
const pinRecord = (ids, primary) => ({ paused: ids.length > 0, itemId: ids.includes(primary) ? primary : ids[0] ?? null, pinnedIds: ids });
export function selectMenuPetalAction(items, previousId, rotation) {
  const ids = pinnedPetalIds(rotation);
  const pinned = items.find(item => item.id === primaryPetalPin(rotation)) ?? items.find(item => ids.includes(item.id));
  return pinned ?? nextPetalAction(items, previousId);
}
export function togglePetalPin(rotation, itemId) {
  const ids = pinnedPetalIds(rotation);
  return ids.includes(itemId)
    ? pinRecord(ids.filter(id => id !== itemId), primaryPetalPin(rotation))
    : pinRecord([...ids, itemId], itemId);
}
export function makePrimaryPetalPin(rotation, itemId) {
  const ids = pinnedPetalIds(rotation);
  return ids.includes(itemId) ? pinRecord(ids, itemId) : rotation;
}

export function previousPetalAction(items, currentId) {
  if (!items.length) return null;
  const current = items.findIndex(item => item.id === currentId);
  return items[(current - 1 + items.length) % items.length];
}
