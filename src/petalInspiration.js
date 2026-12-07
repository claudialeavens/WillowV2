import { petalCompletionDate } from './customPetalActions.js';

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
const pinRecord = (rotation, ids, primary) => ({ ...rotation, paused: ids.length > 0, itemId: ids.includes(primary) ? primary : ids[0] ?? null, pinnedIds: ids });
export function selectMenuPetalAction(items, previousId, rotation) {
  const ids = pinnedPetalIds(rotation);
  const pinned = items.find(item => item.id === primaryPetalPin(rotation)) ?? items.find(item => ids.includes(item.id));
  return pinned ?? nextPetalAction(items, previousId);
}
export function togglePetalPin(rotation, itemId) {
  const current = activateScheduledPins(rotation);
  const ids = pinnedPetalIds(current);
  const updated = cancelScheduledPetalPin(current,itemId);
  return ids.includes(itemId)
    ? pinRecord(updated,ids.filter(id => id !== itemId),primaryPetalPin(current))
    : pinRecord(updated,[...ids,itemId],itemId);
}
export function makePrimaryPetalPin(rotation, itemId) {
  const current=activateScheduledPins(rotation);
  const ids = pinnedPetalIds(current);
  return ids.includes(itemId) ? pinRecord(current,ids,itemId) : current;
}

export function previousPetalAction(items, currentId) {
  if (!items.length) return null;
  const current = items.findIndex(item => item.id === currentId);
  return items[(current - 1 + items.length) % items.length];
}


export function validPinDate(value) {
  if(typeof value!=='string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date=new Date(value+'T12:00:00');
  return !Number.isNaN(date.getTime()) && petalCompletionDate(date)===value;
}

export function cancelScheduledPetalPin(rotation,id) {
  if(!Object.hasOwn(rotation?.scheduledPins ?? {},id)) return rotation;
  const scheduledPins={...rotation.scheduledPins};
  delete scheduledPins[id];
  return {...rotation,scheduledPins};
}

export function setScheduledPetalPin(rotation,id,date,today=petalCompletionDate()) {
  if(typeof id!=='string' || !id || !validPinDate(date) || date<=today) return rotation;
  const ids=pinnedPetalIds(rotation).filter(value=>value!==id);
  return {...pinRecord(rotation,ids,primaryPetalPin(rotation)),
    scheduledPins:{...(rotation?.scheduledPins ?? {}),[id]:date}};
}

export function activateScheduledPins(rotation,today=petalCompletionDate()) {
  const due=Object.entries(rotation?.scheduledPins ?? {}).filter(([id,date])=>id && validPinDate(date) && date<=today)
    .sort((a,b)=>a[1].localeCompare(b[1]));
  if(!due.length) return rotation;
  const scheduledPins={...rotation.scheduledPins};
  for(const [id] of due) delete scheduledPins[id];
  return {...pinRecord(rotation,[...new Set([...pinnedPetalIds(rotation),...due.map(([id])=>id)])],due.at(-1)[0]),scheduledPins};
}
